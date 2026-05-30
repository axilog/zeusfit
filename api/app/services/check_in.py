import uuid
from datetime import date, datetime

from app.core.tz import MSK

from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.enums import (
    BookingStatus, BonusReason, MembershipStatus, UserRole,
)
from app.core.exceptions import AppException, ErrorCode
from app.models.attendance import Attendance
from app.models.booking import Booking
from app.models.check_in import CheckIn
from app.models.class_ import Class
from app.models.membership import Membership
from app.models.membership_level import MembershipLevel
from app.models.time_window import TimeWindow
from app.models.user import User
from app.core.enums import NotificationType
from app.services.bonus import credit_bonus, get_streak_multiplier
from app.services.notification import create_notification
from app.services.settings import get_club_settings


async def perform_check_in(db: AsyncSession, user_id: uuid.UUID, admin_id: uuid.UUID) -> CheckIn:
    user_r = await db.execute(
        select(User).where(User.id == user_id, User.deleted_at.is_(None))
    )
    user = user_r.scalar_one_or_none()
    if not user:
        raise AppException(404, ErrorCode.NOT_FOUND, "User not found")

    if user.role in (UserRole.TRAINER, UserRole.ADMIN, UserRole.SUPERADMIN):
        now = datetime.now(MSK)
        ci = CheckIn(
            user_id=user_id,
            checked_in_at=now,
            admin_id=admin_id,
            bonus_awarded=False,
        )
        db.add(ci)
        await db.flush()
        return ci

    m_result = await db.execute(
        select(Membership).where(
            Membership.user_id == user_id,
            Membership.status == MembershipStatus.ACTIVE,
        )
    )
    membership = m_result.scalar_one_or_none()
    if not membership:
        raise AppException(400, ErrorCode.MEMBERSHIP_REQUIRED, "No active membership")

    window_r = await db.execute(select(TimeWindow).where(TimeWindow.id == membership.window_id))
    window = window_r.scalar_one()

    now = datetime.now(MSK)
    if not window.is_full_day:
        current_minutes = now.hour * 60 + now.minute
        start_minutes = window.start_time.hour * 60 + window.start_time.minute
        end_minutes = window.end_time.hour * 60 + window.end_time.minute
        if end_minutes == 0:
            end_minutes = 24 * 60
        if current_minutes < start_minutes or current_minutes >= end_minutes:
            raise AppException(400, ErrorCode.OUTSIDE_TIME_WINDOW,
                               f"Current time is outside your membership window ({window.name})")

    settings = await get_club_settings(db)

    today = date.today()
    existing_r = await db.execute(
        select(func.count()).select_from(CheckIn).where(
            CheckIn.user_id == user_id,
            func.date(CheckIn.checked_in_at) == today,
        )
    )
    already_checked_today = existing_r.scalar() > 0
    bonus_awarded = False

    if not already_checked_today:
        if settings.checkin_bonus > 0:
            await credit_bonus(
                db, user_id, settings.checkin_bonus,
                BonusReason.CHECK_IN, "Check-in bonus",
            )
            bonus_awarded = True

        user_lock = await db.execute(
            select(User).where(User.id == user_id).with_for_update()
        )
        u = user_lock.scalar_one()

        if u.streak_last_date == today - __import__('datetime').timedelta(days=1):
            u.streak_days += 1
        elif u.streak_last_date != today:
            u.streak_days = 1
        u.streak_last_date = today

    ci = CheckIn(
        user_id=user_id,
        checked_in_at=now,
        admin_id=admin_id,
        bonus_awarded=bonus_awarded,
    )
    db.add(ci)
    await db.flush()

    if not already_checked_today and bonus_awarded:
        u_ref = await db.execute(select(User).where(User.id == user_id))
        u_fresh = u_ref.scalar_one()
        await create_notification(
            db, user_id, NotificationType.CHECKIN_DONE,
            "Check-in выполнен",
            f"+{settings.checkin_bonus} бонусов. Streak: {u_fresh.streak_days} дн.",
            entity_type="check_in", entity_id=ci.id,
        )

        # Streak milestone check
        multiplier = await get_streak_multiplier(db, u_fresh)
        if multiplier > 1 and u_fresh.streak_days == settings.streak_tier1_days:
            await create_notification(
                db, user_id, NotificationType.STREAK_MILESTONE,
                "Достижение!",
                f"Серия {u_fresh.streak_days} дней! Бонусы теперь x{multiplier}",
            )

    return ci


async def trainer_scan(db: AsyncSession, trainer_id: uuid.UUID, user_id: uuid.UUID, class_id: uuid.UUID) -> dict:
    user_r = await db.execute(
        select(User).where(User.id == user_id, User.deleted_at.is_(None))
    )
    user = user_r.scalar_one_or_none()
    if not user:
        raise AppException(404, ErrorCode.NOT_FOUND, "User not found")

    cls_r = await db.execute(select(Class).where(Class.id == class_id, Class.deleted_at.is_(None)))
    cls = cls_r.scalar_one_or_none()
    if not cls:
        raise AppException(404, ErrorCode.NOT_FOUND, "Class not found")

    if cls.trainer_id != trainer_id:
        raise AppException(403, ErrorCode.FORBIDDEN, "You are not the trainer of this class")

    # Only allow scanning ±15 minutes from class time window
    now = datetime.now(MSK)
    from datetime import timedelta
    scan_window_start = cls.start_time - timedelta(minutes=15)
    scan_window_end = cls.end_time + timedelta(minutes=15)
    # Ensure both are timezone-aware for comparison
    if cls.start_time.tzinfo is None:
        from datetime import timezone as tz
        scan_window_start = cls.start_time.replace(tzinfo=tz.utc) - timedelta(minutes=15)
        scan_window_end = cls.end_time.replace(tzinfo=tz.utc) + timedelta(minutes=15)
    if now < scan_window_start or now > scan_window_end:
        raise AppException(400, ErrorCode.VALIDATION_ERROR, "Scan is only allowed within 15 minutes of the class time")

    m_result = await db.execute(
        select(Membership).where(
            Membership.user_id == user_id,
            Membership.status == MembershipStatus.ACTIVE,
        )
    )
    membership = m_result.scalar_one_or_none()

    level_name = None
    window_name = None
    membership_valid = False

    if membership:
        level_r = await db.execute(select(MembershipLevel).where(MembershipLevel.id == membership.level_id))
        level = level_r.scalar_one()
        window_r = await db.execute(select(TimeWindow).where(TimeWindow.id == membership.window_id))
        window = window_r.scalar_one()
        level_name = level.name
        window_name = window.name
        membership_valid = True

    booking_r = await db.execute(
        select(Booking).where(
            Booking.user_id == user_id,
            Booking.class_id == class_id,
            Booking.status == BookingStatus.CONFIRMED,
        )
    )
    is_booked = booking_r.scalar_one_or_none() is not None

    attendance_recorded = False
    message = ""

    if not membership_valid:
        message = "No active membership"
    elif not is_booked:
        message = "Not booked for this class. Please book first."
    else:
        existing_att = await db.execute(
            select(Attendance).where(
                Attendance.user_id == user_id,
                Attendance.class_id == class_id,
            )
        )
        if existing_att.scalar_one_or_none():
            message = "Already scanned"
            attendance_recorded = True
        else:
            att = Attendance(
                user_id=user_id,
                class_id=class_id,
                scanned_at=datetime.now(MSK),
                scanned_by=trainer_id,
            )
            db.add(att)
            await db.flush()
            attendance_recorded = True
            message = "Attendance recorded successfully"

    display_name = user.first_name
    if user.show_last_name:
        display_name += f" {user.last_name}"

    return {
        "user_id": user.id,
        "user_name": display_name,
        "membership_level": level_name,
        "membership_window": window_name,
        "membership_valid": membership_valid,
        "is_booked": is_booked,
        "attendance_recorded": attendance_recorded,
        "message": message,
    }


async def get_today_check_ins(db: AsyncSession) -> list[dict]:
    today = date.today()
    result = await db.execute(
        select(CheckIn, User)
        .join(User, CheckIn.user_id == User.id)
        .where(func.date(CheckIn.checked_in_at) == today)
        .order_by(CheckIn.checked_in_at.desc())
    )
    rows = result.all()
    items = []
    for ci, user in rows:
        items.append({
            "id": ci.id,
            "user_id": ci.user_id,
            "checked_in_at": ci.checked_in_at,
            "admin_id": ci.admin_id,
            "bonus_awarded": ci.bonus_awarded,
            "user_name": f"{user.first_name} {user.last_name}",
            "created_at": ci.created_at,
        })
    return items


async def get_check_in_history(
    db: AsyncSession, user_id: uuid.UUID, page: int, per_page: int,
) -> tuple[list[CheckIn], int]:
    count_r = await db.execute(
        select(func.count()).select_from(CheckIn).where(CheckIn.user_id == user_id)
    )
    total = count_r.scalar()
    result = await db.execute(
        select(CheckIn)
        .where(CheckIn.user_id == user_id)
        .order_by(CheckIn.checked_in_at.desc())
        .offset((page - 1) * per_page).limit(per_page)
    )
    return list(result.scalars().all()), total
