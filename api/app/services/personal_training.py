import uuid
from datetime import date, datetime, timedelta

from app.core.tz import MSK

from sqlalchemy import select, func, and_
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.enums import (
    BonusReason, ClassStatus, PTSessionStatus, PaymentType, UserRole, UserStatus,
)
from app.core.exceptions import AppException, ErrorCode
from app.models.class_ import Class
from app.models.personal_training_package import PersonalTrainingPackage
from app.models.personal_training_session import PersonalTrainingSession
from app.models.user import User
from app.services.balance import charge_balance
from app.services.bonus import credit_bonus
from app.services.settings import get_club_settings
from app.services.audit import log_action


async def purchase_package(db: AsyncSession, user_id: uuid.UUID, size: int, bonus_amount: int, actor: User) -> PersonalTrainingPackage:
    settings = await get_club_settings(db)

    if size not in settings.pt_package_sizes:
        raise AppException(400, ErrorCode.VALIDATION_ERROR, f"Invalid package size. Available: {settings.pt_package_sizes}")

    total_cost = settings.pt_session_price * size

    await charge_balance(
        db, user_id, total_cost, bonus_amount,
        PaymentType.PT_PACKAGE_PURCHASE,
        f"PT package: {size} sessions",
        admin_id=actor.id if actor.id != user_id else None,
    )

    today = date.today()
    pkg = PersonalTrainingPackage(
        user_id=user_id,
        total_sessions=size,
        remaining_sessions=size,
        price_paid=total_cost - bonus_amount,
        bonus_paid=bonus_amount,
        purchased_at=today,
        expires_at=today + timedelta(days=settings.pt_package_validity_days),
        is_active=True,
    )
    db.add(pkg)
    await db.flush()

    await log_action(db, actor.id, "purchase_pt_package", "pt_package", pkg.id, {"size": size, "cost": total_cost})
    return pkg


async def list_user_packages(db: AsyncSession, user_id: uuid.UUID) -> list[PersonalTrainingPackage]:
    result = await db.execute(
        select(PersonalTrainingPackage)
        .where(PersonalTrainingPackage.user_id == user_id)
        .order_by(PersonalTrainingPackage.created_at.desc())
    )
    return list(result.scalars().all())


async def list_all_packages(db: AsyncSession, page: int, per_page: int) -> tuple[list[PersonalTrainingPackage], int]:
    count_r = await db.execute(select(func.count()).select_from(PersonalTrainingPackage))
    total = count_r.scalar()
    result = await db.execute(
        select(PersonalTrainingPackage)
        .order_by(PersonalTrainingPackage.created_at.desc())
        .offset((page - 1) * per_page).limit(per_page)
    )
    return list(result.scalars().all()), total


async def get_package(db: AsyncSession, package_id: uuid.UUID) -> PersonalTrainingPackage | None:
    result = await db.execute(
        select(PersonalTrainingPackage).where(PersonalTrainingPackage.id == package_id)
    )
    return result.scalar_one_or_none()


async def create_session(db: AsyncSession, data: dict, actor: User) -> PersonalTrainingSession:
    pkg_result = await db.execute(
        select(PersonalTrainingPackage)
        .where(PersonalTrainingPackage.id == data["package_id"])
        .with_for_update()
    )
    pkg = pkg_result.scalar_one_or_none()
    if not pkg:
        raise AppException(404, ErrorCode.NOT_FOUND, "Package not found")
    if not pkg.is_active:
        raise AppException(400, ErrorCode.PACKAGE_EXPIRED, "Package is no longer active")
    if pkg.remaining_sessions <= 0:
        raise AppException(400, ErrorCode.PACKAGE_EXHAUSTED, "No remaining sessions in package")
    if date.today() > pkg.expires_at:
        raise AppException(400, ErrorCode.PACKAGE_EXPIRED, "Package has expired")

    trainer_r = await db.execute(
        select(User).where(
            User.id == data["trainer_id"],
            User.role == UserRole.TRAINER,
            User.status == UserStatus.ACTIVE,
            User.deleted_at.is_(None),
        )
    )
    if not trainer_r.scalar_one_or_none():
        raise AppException(404, ErrorCode.NOT_FOUND, "Trainer not found or inactive")

    conflict_r = await db.execute(
        select(func.count()).select_from(PersonalTrainingSession).where(
            PersonalTrainingSession.trainer_id == data["trainer_id"],
            PersonalTrainingSession.status == PTSessionStatus.SCHEDULED,
            PersonalTrainingSession.start_time < data["end_time"],
            PersonalTrainingSession.end_time > data["start_time"],
        )
    )
    if conflict_r.scalar() > 0:
        raise AppException(409, ErrorCode.TRAINER_CONFLICT, "Trainer has a schedule conflict")

    class_conflict = await db.execute(
        select(func.count()).select_from(Class).where(
            Class.trainer_id == data["trainer_id"],
            Class.status.in_([ClassStatus.SCHEDULED, ClassStatus.IN_PROGRESS]),
            Class.deleted_at.is_(None),
            Class.start_time < data["end_time"],
            Class.end_time > data["start_time"],
        )
    )
    if class_conflict.scalar() > 0:
        raise AppException(409, ErrorCode.TRAINER_CONFLICT, "Trainer has a group class at this time")

    client_conflict = await db.execute(
        select(func.count()).select_from(PersonalTrainingSession).where(
            PersonalTrainingSession.user_id == pkg.user_id,
            PersonalTrainingSession.status == PTSessionStatus.SCHEDULED,
            PersonalTrainingSession.start_time < data["end_time"],
            PersonalTrainingSession.end_time > data["start_time"],
        )
    )
    if client_conflict.scalar() > 0:
        raise AppException(409, ErrorCode.CLIENT_CONFLICT, "You have a schedule conflict")

    session = PersonalTrainingSession(
        package_id=pkg.id,
        trainer_id=data["trainer_id"],
        user_id=pkg.user_id,
        start_time=data["start_time"],
        end_time=data["end_time"],
        status=PTSessionStatus.SCHEDULED,
    )
    db.add(session)
    await db.flush()
    return session


async def cancel_session(db: AsyncSession, session_id: uuid.UUID, actor_id: uuid.UUID) -> PersonalTrainingSession:
    result = await db.execute(
        select(PersonalTrainingSession)
        .where(PersonalTrainingSession.id == session_id)
    )
    session = result.scalar_one_or_none()
    if not session:
        raise AppException(404, ErrorCode.NOT_FOUND, "Session not found")
    if session.user_id != actor_id:
        r2 = await db.execute(select(User).where(User.id == actor_id))
        actor = r2.scalar_one_or_none()
        if not actor or actor.role not in (UserRole.ADMIN, UserRole.SUPERADMIN):
            raise AppException(404, ErrorCode.NOT_FOUND, "Session not found")

    if session.status != PTSessionStatus.SCHEDULED:
        raise AppException(400, ErrorCode.CANCELLATION_NOT_ALLOWED, "Session cannot be cancelled")

    settings = await get_club_settings(db)
    now = datetime.now(MSK)
    hours_before = (session.start_time - now).total_seconds() / 3600

    pkg_result = await db.execute(
        select(PersonalTrainingPackage)
        .where(PersonalTrainingPackage.id == session.package_id)
        .with_for_update()
    )
    pkg = pkg_result.scalar_one()

    if hours_before < settings.pt_late_cancel_hours:
        session.status = PTSessionStatus.LATE_CANCEL
        pkg.remaining_sessions = max(0, pkg.remaining_sessions - 1)
    else:
        session.status = PTSessionStatus.CANCELLED

    await db.flush()
    return session


async def excuse_session(db: AsyncSession, session_id: uuid.UUID, reason: str, actor: User) -> PersonalTrainingSession:
    result = await db.execute(
        select(PersonalTrainingSession)
        .where(PersonalTrainingSession.id == session_id)
    )
    session = result.scalar_one_or_none()
    if not session:
        raise AppException(404, ErrorCode.NOT_FOUND, "Session not found")

    if session.status not in (PTSessionStatus.NO_SHOW, PTSessionStatus.SCHEDULED):
        raise AppException(400, ErrorCode.SESSION_NOT_SCHEDULED, "Session is not in a state that can be excused")

    if session.status == PTSessionStatus.NO_SHOW:
        pkg_result = await db.execute(
            select(PersonalTrainingPackage)
            .where(PersonalTrainingPackage.id == session.package_id)
            .with_for_update()
        )
        pkg = pkg_result.scalar_one()
        pkg.remaining_sessions += 1

    session.status = PTSessionStatus.EXCUSED
    session.excuse_reason = reason
    await db.flush()

    await log_action(db, actor.id, "excuse_pt_session", "pt_session", session_id, {"reason": reason})
    return session


async def list_user_sessions(db: AsyncSession, user_id: uuid.UUID, page: int, per_page: int) -> tuple[list[dict], int]:
    count_r = await db.execute(
        select(func.count()).select_from(PersonalTrainingSession)
        .where(PersonalTrainingSession.user_id == user_id)
    )
    total = count_r.scalar()

    result = await db.execute(
        select(PersonalTrainingSession, User)
        .join(User, PersonalTrainingSession.trainer_id == User.id)
        .where(PersonalTrainingSession.user_id == user_id)
        .order_by(PersonalTrainingSession.start_time.desc())
        .offset((page - 1) * per_page).limit(per_page)
    )
    rows = result.all()

    sessions = []
    for s, trainer in rows:
        sessions.append({
            "id": s.id,
            "package_id": s.package_id,
            "trainer_id": s.trainer_id,
            "user_id": s.user_id,
            "trainer_name": f"{trainer.first_name} {trainer.last_name}",
            "start_time": s.start_time,
            "end_time": s.end_time,
            "status": s.status.value if hasattr(s.status, 'value') else s.status,
            "notes": s.notes,
            "excuse_reason": s.excuse_reason,
            "created_at": s.created_at,
        })
    return sessions, total


async def list_all_sessions(db: AsyncSession, page: int, per_page: int) -> tuple[list[PersonalTrainingSession], int]:
    count_r = await db.execute(select(func.count()).select_from(PersonalTrainingSession))
    total = count_r.scalar()
    result = await db.execute(
        select(PersonalTrainingSession)
        .order_by(PersonalTrainingSession.start_time.desc())
        .offset((page - 1) * per_page).limit(per_page)
    )
    return list(result.scalars().all()), total


async def finalize_pt_sessions(db: AsyncSession) -> int:
    now = datetime.now(MSK)
    settings = await get_club_settings(db)

    result = await db.execute(
        select(PersonalTrainingSession)
        .where(
            PersonalTrainingSession.status == PTSessionStatus.SCHEDULED,
            PersonalTrainingSession.end_time <= now,
        ).with_for_update()
    )
    sessions = result.scalars().all()

    from app.models.attendance import Attendance

    count = 0
    for session in sessions:
        att_result = await db.execute(
            select(func.count()).select_from(Attendance).where(
                Attendance.user_id == session.user_id,
                Attendance.class_id == session.id,
            )
        )
        was_scanned = att_result.scalar() > 0

        pkg_result = await db.execute(
            select(PersonalTrainingPackage)
            .where(PersonalTrainingPackage.id == session.package_id)
            .with_for_update()
        )
        pkg = pkg_result.scalar_one()

        if was_scanned:
            session.status = PTSessionStatus.COMPLETED
            pkg.remaining_sessions = max(0, pkg.remaining_sessions - 1)
            if settings.pt_session_bonus > 0:
                await credit_bonus(
                    db, session.user_id, settings.pt_session_bonus,
                    BonusReason.PERSONAL_TRAINING,
                    "PT session completed",
                    reference_id=session.id, reference_type="pt_session",
                )
        else:
            session.status = PTSessionStatus.NO_SHOW
            pkg.remaining_sessions = max(0, pkg.remaining_sessions - 1)

        if pkg.remaining_sessions <= 0:
            pkg.is_active = False

        count += 1

    await db.flush()
    return count
