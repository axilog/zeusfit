import asyncio
import logging
from datetime import date, timedelta, datetime

from app.core.tz import MSK

from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger
from apscheduler.triggers.interval import IntervalTrigger

from app.core.database import async_session_factory

logger = logging.getLogger(__name__)

scheduler = AsyncIOScheduler()


async def _run_in_session(coro_factory):
    async with async_session_factory() as session:
        try:
            result = await coro_factory(session)
            await session.commit()
            return result
        except Exception as e:
            await session.rollback()
            logger.error(f"Scheduled task error: {e}", exc_info=True)


async def task_period_tick():
    from app.services.membership import process_period_tick
    await _run_in_session(lambda db: process_period_tick(db))
    logger.info("Period tick completed")


async def task_expire_memberships():
    from sqlalchemy import select
    from app.core.enums import MembershipStatus, NotificationType
    from app.models.membership import Membership
    from app.services.membership import expire_memberships
    from app.services.notification import create_notification

    async def _expire_and_notify(db):
        today = date.today()
        result = await db.execute(
            select(Membership).where(
                Membership.status == MembershipStatus.ACTIVE,
                Membership.end_date <= today,
            ).with_for_update()
        )
        memberships = result.scalars().all()
        for m in memberships:
            m.status = MembershipStatus.EXPIRED
            m.reserve = 0
            m.discount_debt = 0
            await create_notification(
                db, m.user_id, NotificationType.MEMBERSHIP_EXPIRED,
                "Абонемент истёк",
                "Ваш абонемент истёк. Оформите новый для посещения клуба",
                entity_type="membership", entity_id=m.id,
            )
        return len(memberships)

    await _run_in_session(_expire_and_notify)
    logger.info("Membership expiration check completed")


async def task_auto_unfreeze():
    from app.services.membership import auto_unfreeze
    await _run_in_session(lambda db: auto_unfreeze(db))
    logger.info("Auto unfreeze completed")


async def task_finalize_classes():
    from app.services.booking import finalize_completed_classes
    await _run_in_session(lambda db: finalize_completed_classes(db))
    logger.info("Class finalization completed")


async def task_finalize_pt_sessions():
    from app.services.personal_training import finalize_pt_sessions
    await _run_in_session(lambda db: finalize_pt_sessions(db))
    logger.info("PT session finalization completed")


async def task_expire_bonuses():
    from app.services.bonus import expire_old_bonuses
    await _run_in_session(lambda db: expire_old_bonuses(db))
    logger.info("Bonus expiration completed")


async def task_reset_streaks():
    from sqlalchemy import select
    from app.core.enums import MembershipStatus, NotificationType
    from app.models.user import User
    from app.models.membership import Membership
    from app.services.notification import create_notification

    async def _reset(db):
        yesterday = date.today() - timedelta(days=1)

        frozen_user_ids_q = select(Membership.user_id).where(
            Membership.status == MembershipStatus.FROZEN
        )
        frozen_result = await db.execute(frozen_user_ids_q)
        frozen_user_ids = set(frozen_result.scalars().all())

        result = await db.execute(
            select(User).where(
                User.deleted_at.is_(None),
                User.streak_days > 0,
                (User.streak_last_date < yesterday) | (User.streak_last_date.is_(None)),
            )
        )
        users = result.scalars().all()
        count = 0
        for u in users:
            if u.id not in frozen_user_ids:
                old_streak = u.streak_days
                u.streak_days = 0
                count += 1
                if old_streak > 0:
                    await create_notification(
                        db, u.id, NotificationType.STREAK_RESET,
                        "Серия прервана",
                        "Серия посещений сброшена. Начните заново!",
                    )
        return count

    await _run_in_session(_reset)
    logger.info("Streak reset completed")


async def task_notify_expiring_memberships():
    from sqlalchemy import select
    from app.core.enums import MembershipStatus, NotificationType
    from app.models.membership import Membership
    from app.services.notification import create_notification

    async def _notify(db):
        target_date = date.today() + timedelta(days=7)
        result = await db.execute(
            select(Membership).where(
                Membership.status == MembershipStatus.ACTIVE,
                Membership.end_date == target_date,
            )
        )
        memberships = result.scalars().all()
        for m in memberships:
            await create_notification(
                db, m.user_id, NotificationType.MEMBERSHIP_EXPIRING,
                "Абонемент истекает",
                f"Ваш абонемент истекает {m.end_date.strftime('%d.%m.%Y')}. Продлите сейчас",
                entity_type="membership", entity_id=m.id,
            )
        return len(memberships)

    await _run_in_session(_notify)
    logger.info("Expiring memberships notification completed")


async def task_notify_expiring_pt_packages():
    from sqlalchemy import select
    from app.core.enums import NotificationType
    from app.models.personal_training_package import PersonalTrainingPackage
    from app.services.notification import create_notification

    async def _notify(db):
        target_date = date.today() + timedelta(days=7)
        result = await db.execute(
            select(PersonalTrainingPackage).where(
                PersonalTrainingPackage.is_active == True,  # noqa: E712
                PersonalTrainingPackage.remaining_sessions > 0,
                PersonalTrainingPackage.expires_at == target_date,
            )
        )
        packages = result.scalars().all()
        for pkg in packages:
            await create_notification(
                db, pkg.user_id, NotificationType.PT_EXPIRING,
                "Пакет ПТ истекает",
                f"Пакет ПТ истекает {pkg.expires_at.strftime('%d.%m.%Y')}. Осталось {pkg.remaining_sessions} сессий",
                entity_type="pt_package", entity_id=pkg.id,
            )
        return len(packages)

    await _run_in_session(_notify)
    logger.info("Expiring PT packages notification completed")


async def task_notify_pt_reminder():
    from sqlalchemy import select
    from app.core.enums import PTSessionStatus, NotificationType
    from app.models.personal_training_session import PersonalTrainingSession
    from app.models.user import User
    from app.services.notification import create_notification

    async def _notify(db):
        tomorrow = date.today() + timedelta(days=1)
        tomorrow_start = datetime(tomorrow.year, tomorrow.month, tomorrow.day, tzinfo=MSK)
        tomorrow_end = tomorrow_start + timedelta(days=1)

        result = await db.execute(
            select(PersonalTrainingSession).where(
                PersonalTrainingSession.status == PTSessionStatus.SCHEDULED,
                PersonalTrainingSession.start_time >= tomorrow_start,
                PersonalTrainingSession.start_time < tomorrow_end,
            )
        )
        sessions = result.scalars().all()
        for s in sessions:
            time_str = s.start_time.strftime("%H:%M")

            # Get trainer name for client notification
            trainer_r = await db.execute(select(User).where(User.id == s.trainer_id))
            trainer = trainer_r.scalar_one()

            # Get client name for trainer notification
            client_r = await db.execute(select(User).where(User.id == s.user_id))
            client = client_r.scalar_one()

            await create_notification(
                db, s.user_id, NotificationType.PT_REMINDER,
                "Напоминание о тренировке",
                f"Завтра ПТ-сессия в {time_str} с {trainer.first_name} {trainer.last_name}",
                entity_type="pt_session", entity_id=s.id,
            )
            await create_notification(
                db, s.trainer_id, NotificationType.PT_REMINDER,
                "Напоминание о тренировке",
                f"Завтра ПТ-сессия в {time_str} с {client.first_name} {client.last_name}",
                entity_type="pt_session", entity_id=s.id,
            )
        return len(sessions)

    await _run_in_session(_notify)
    logger.info("PT reminder notification completed")


async def task_cleanup_old_notifications():
    from app.services.notification import cleanup_old_notifications
    await _run_in_session(lambda db: cleanup_old_notifications(db))
    logger.info("Old notifications cleanup completed")


def start_scheduler():
    scheduler.add_job(task_period_tick, IntervalTrigger(hours=1), id="period_tick", replace_existing=True)
    scheduler.add_job(task_expire_memberships, IntervalTrigger(hours=1), id="expire_memberships", replace_existing=True)
    scheduler.add_job(task_auto_unfreeze, IntervalTrigger(hours=1), id="auto_unfreeze", replace_existing=True)
    scheduler.add_job(task_finalize_classes, IntervalTrigger(minutes=15), id="finalize_classes", replace_existing=True)
    scheduler.add_job(task_finalize_pt_sessions, IntervalTrigger(minutes=15), id="finalize_pt_sessions", replace_existing=True)
    scheduler.add_job(task_expire_bonuses, CronTrigger(hour=3, minute=0), id="expire_bonuses", replace_existing=True)
    scheduler.add_job(task_reset_streaks, CronTrigger(hour=1, minute=0), id="reset_streaks", replace_existing=True)
    # Notification tasks
    scheduler.add_job(task_notify_expiring_memberships, CronTrigger(hour=10, minute=0), id="notify_expiring_memberships", replace_existing=True)
    scheduler.add_job(task_notify_expiring_pt_packages, CronTrigger(hour=10, minute=0), id="notify_expiring_pt", replace_existing=True)
    scheduler.add_job(task_notify_pt_reminder, CronTrigger(hour=18, minute=0), id="notify_pt_reminder", replace_existing=True)
    scheduler.add_job(task_cleanup_old_notifications, CronTrigger(day_of_week="sun", hour=3, minute=0), id="cleanup_notifications", replace_existing=True)
    scheduler.start()
    logger.info("Scheduler started")


def stop_scheduler():
    scheduler.shutdown(wait=False)
    logger.info("Scheduler stopped")
