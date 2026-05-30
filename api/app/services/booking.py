import uuid
from datetime import date, datetime

from app.core.tz import MSK, msk_day_range

from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.enums import (
    BookingStatus, BonusReason, ClassStatus, MembershipStatus,
)
from app.core.exceptions import AppException, ErrorCode
from app.models.attendance import Attendance
from app.models.booking import Booking
from app.models.class_ import Class
from app.models.class_type import ClassType
from app.models.membership import Membership
from app.models.membership_level import MembershipLevel
from app.models.time_window import TimeWindow
from app.models.user import User
from app.core.enums import NotificationType
from app.services.bonus import credit_bonus, debit_bonus
from app.services.notification import create_notification
from app.services.settings import get_club_settings


async def create_booking(db: AsyncSession, user_id: uuid.UUID, class_id: uuid.UUID) -> Booking:
    existing = await db.execute(
        select(Booking).where(
            Booking.user_id == user_id,
            Booking.class_id == class_id,
            Booking.status == BookingStatus.CONFIRMED,
        )
    )
    existing_booking = existing.scalar_one_or_none()
    if existing_booking:
        return existing_booking

    m_result = await db.execute(
        select(Membership).where(
            Membership.user_id == user_id,
            Membership.status == MembershipStatus.ACTIVE,
        )
    )
    membership = m_result.scalar_one_or_none()
    if not membership:
        raise AppException(400, ErrorCode.MEMBERSHIP_REQUIRED, "Active membership required")

    level_result = await db.execute(select(MembershipLevel).where(MembershipLevel.id == membership.level_id))
    level = level_result.scalar_one()
    if not level.group_access:
        raise AppException(400, ErrorCode.MEMBERSHIP_LEVEL_INSUFFICIENT, "Your membership level does not include group classes")

    cls_result = await db.execute(
        select(Class).where(
            Class.id == class_id,
            Class.deleted_at.is_(None),
            Class.status == ClassStatus.SCHEDULED,
        ).with_for_update()
    )
    cls = cls_result.scalar_one_or_none()
    if not cls:
        raise AppException(404, ErrorCode.NOT_FOUND, "Class not found or not scheduled")

    window_result = await db.execute(select(TimeWindow).where(TimeWindow.id == membership.window_id))
    window = window_result.scalar_one()

    if not window.is_full_day:
        class_hour = cls.start_time.hour
        class_minute = cls.start_time.minute
        class_minutes = class_hour * 60 + class_minute

        start_minutes = window.start_time.hour * 60 + window.start_time.minute
        end_minutes = window.end_time.hour * 60 + window.end_time.minute

        if end_minutes == 0:
            end_minutes = 24 * 60

        if class_minutes < start_minutes or class_minutes >= end_minutes:
            raise AppException(400, ErrorCode.OUTSIDE_TIME_WINDOW,
                               f"Class time is outside your membership window ({window.name}: {window.start_time}-{window.end_time})")

    booked_count_result = await db.execute(
        select(func.count()).select_from(Booking).where(
            Booking.class_id == class_id,
            Booking.status == BookingStatus.CONFIRMED,
        )
    )
    booked_count = booked_count_result.scalar()
    if booked_count >= cls.capacity:
        raise AppException(400, ErrorCode.CLASS_FULL, "No available spots")

    conflict_result = await db.execute(
        select(func.count()).select_from(Booking)
        .join(Class, Booking.class_id == Class.id)
        .where(
            Booking.user_id == user_id,
            Booking.status == BookingStatus.CONFIRMED,
            Class.start_time < cls.end_time,
            Class.end_time > cls.start_time,
        )
    )
    if conflict_result.scalar() > 0:
        raise AppException(409, ErrorCode.CLIENT_CONFLICT, "You have a schedule conflict")

    booking = Booking(
        user_id=user_id,
        class_id=class_id,
        status=BookingStatus.CONFIRMED,
    )
    db.add(booking)
    await db.flush()

    # Notifications
    ct_result = await db.execute(select(ClassType).where(ClassType.id == cls.class_type_id))
    ct = ct_result.scalar_one()
    date_str = cls.start_time.strftime("%d.%m.%Y")
    time_str = cls.start_time.strftime("%H:%M")

    await create_notification(
        db, user_id, NotificationType.BOOKING_CONFIRMED,
        "Запись подтверждена",
        f"Вы записаны на {ct.name} {date_str} в {time_str}",
        entity_type="booking", entity_id=booking.id,
    )

    # Notify trainer
    if cls.trainer_id:
        user_r = await db.execute(select(User).where(User.id == user_id))
        client = user_r.scalar_one()
        await create_notification(
            db, cls.trainer_id, NotificationType.NEW_BOOKING_TRAINER,
            "Новая запись",
            f"{client.first_name} {client.last_name} записался на {ct.name} {date_str}",
            entity_type="booking", entity_id=booking.id,
        )

    return booking


async def cancel_booking(db: AsyncSession, booking_id: uuid.UUID, user_id: uuid.UUID) -> Booking:
    result = await db.execute(
        select(Booking).where(Booking.id == booking_id)
    )
    booking = result.scalar_one_or_none()
    if not booking:
        raise AppException(404, ErrorCode.NOT_FOUND, "Booking not found")
    if booking.user_id != user_id:
        raise AppException(404, ErrorCode.NOT_FOUND, "Booking not found")
    if booking.status != BookingStatus.CONFIRMED:
        raise AppException(400, ErrorCode.CANCELLATION_NOT_ALLOWED, "Booking cannot be cancelled")

    cls_result = await db.execute(select(Class).where(Class.id == booking.class_id))
    cls = cls_result.scalar_one()

    settings = await get_club_settings(db)
    now = datetime.now(MSK)
    hours_before = (cls.start_time - now).total_seconds() / 3600

    ct_result = await db.execute(select(ClassType).where(ClassType.id == cls.class_type_id))
    ct = ct_result.scalar_one()
    date_str = cls.start_time.strftime("%d.%m.%Y")

    if hours_before < settings.group_late_cancel_hours:
        booking.status = BookingStatus.LATE_CANCEL
        if settings.group_late_cancel_penalty > 0:
            await debit_bonus(
                db, user_id, settings.group_late_cancel_penalty,
                BonusReason.LATE_CANCEL_PENALTY,
                f"Late cancellation penalty for class",
                reference_id=booking.class_id, reference_type="class",
            )
            await create_notification(
                db, user_id, NotificationType.BONUS_PENALTY,
                "Списание бонусов",
                f"-{settings.group_late_cancel_penalty} бонусов за позднюю отмену",
                entity_type="booking", entity_id=booking.id,
            )
    else:
        booking.status = BookingStatus.CANCELLED

    await create_notification(
        db, user_id, NotificationType.BOOKING_CANCELLED,
        "Запись отменена",
        f"Ваша запись на {ct.name} {date_str} отменена",
        entity_type="booking", entity_id=booking.id,
    )

    await db.flush()
    return booking


async def list_user_bookings(db: AsyncSession, user_id: uuid.UUID, page: int, per_page: int) -> tuple[list[dict], int]:
    count_result = await db.execute(
        select(func.count()).select_from(Booking).where(Booking.user_id == user_id)
    )
    total = count_result.scalar()

    result = await db.execute(
        select(Booking, Class, ClassType, User)
        .join(Class, Booking.class_id == Class.id)
        .join(ClassType, Class.class_type_id == ClassType.id)
        .join(User, Class.trainer_id == User.id)
        .where(Booking.user_id == user_id)
        .order_by(Class.start_time.desc())
        .offset((page - 1) * per_page)
        .limit(per_page)
    )
    rows = result.all()

    bookings = []
    for booking, cls, ct, trainer in rows:
        bookings.append({
            "id": booking.id,
            "user_id": booking.user_id,
            "class_id": booking.class_id,
            "status": booking.status.value if hasattr(booking.status, 'value') else booking.status,
            "class_name": ct.name,
            "class_start_time": cls.start_time,
            "class_end_time": cls.end_time,
            "trainer_name": f"{trainer.first_name} {trainer.last_name}",
            "created_at": booking.created_at,
            "updated_at": booking.updated_at,
        })
    return bookings, total


async def finalize_class(db: AsyncSession, class_id: uuid.UUID) -> dict:
    cls_result = await db.execute(
        select(Class).where(Class.id == class_id).with_for_update()
    )
    cls = cls_result.scalar_one_or_none()
    if not cls or cls.status != ClassStatus.SCHEDULED:
        return {"processed": 0}

    settings = await get_club_settings(db)

    ct_result = await db.execute(select(ClassType).where(ClassType.id == cls.class_type_id))
    ct = ct_result.scalar_one()

    attendance_result = await db.execute(
        select(Attendance.user_id).where(Attendance.class_id == class_id)
    )
    attended_user_ids = {r[0] for r in attendance_result.all()}

    bookings_result = await db.execute(
        select(Booking).where(Booking.class_id == class_id).with_for_update()
    )
    bookings = bookings_result.scalars().all()

    attended_count = 0
    no_show_count = 0

    for booking in bookings:
        if booking.status == BookingStatus.CONFIRMED:
            if booking.user_id in attended_user_ids:
                booking.status = BookingStatus.ATTENDED
                attended_count += 1
                if settings.group_class_bonus > 0:
                    await credit_bonus(
                        db, booking.user_id, settings.group_class_bonus,
                        BonusReason.GROUP_CLASS,
                        f"Attended group class",
                        reference_id=class_id, reference_type="class",
                    )
                    await create_notification(
                        db, booking.user_id, NotificationType.BONUS_EARNED,
                        "Начислены бонусы",
                        f"+{settings.group_class_bonus} бонусов за {ct.name}",
                        entity_type="class", entity_id=class_id,
                    )
            else:
                booking.status = BookingStatus.NO_SHOW
                no_show_count += 1
                if settings.group_no_show_penalty > 0:
                    await debit_bonus(
                        db, booking.user_id, settings.group_no_show_penalty,
                        BonusReason.NO_SHOW_PENALTY,
                        f"No-show penalty for group class",
                        reference_id=class_id, reference_type="class",
                    )
                    await create_notification(
                        db, booking.user_id, NotificationType.BONUS_PENALTY,
                        "Списание бонусов",
                        f"-{settings.group_no_show_penalty} бонусов за неявку на {ct.name}",
                        entity_type="class", entity_id=class_id,
                    )

    cls.status = ClassStatus.COMPLETED
    await db.flush()

    return {"processed": len(bookings), "attended": attended_count, "no_show": no_show_count}


async def finalize_completed_classes(db: AsyncSession) -> int:
    now = datetime.now(MSK)
    result = await db.execute(
        select(Class.id).where(
            Class.status == ClassStatus.SCHEDULED,
            Class.end_time <= now,
            Class.deleted_at.is_(None),
        )
    )
    class_ids = [r[0] for r in result.all()]
    count = 0
    for cid in class_ids:
        await finalize_class(db, cid)
        count += 1
    return count


async def get_available_classes_for_user(
    db: AsyncSession, user: User, page: int, per_page: int,
    date_from: date | None = None, date_to: date | None = None,
    class_type_id: uuid.UUID | None = None, trainer_id: uuid.UUID | None = None,
) -> tuple[list[dict], int]:
    m_result = await db.execute(
        select(Membership).where(
            Membership.user_id == user.id,
            Membership.status == MembershipStatus.ACTIVE,
        )
    )
    membership = m_result.scalar_one_or_none()
    if not membership:
        return [], 0

    level_r = await db.execute(select(MembershipLevel).where(MembershipLevel.id == membership.level_id))
    level = level_r.scalar_one()
    if not level.group_access:
        return [], 0

    window_r = await db.execute(select(TimeWindow).where(TimeWindow.id == membership.window_id))
    window = window_r.scalar_one()

    booked_sub = (
        select(func.count()).select_from(Booking)
        .where(Booking.class_id == Class.id, Booking.status == BookingStatus.CONFIRMED)
        .correlate(Class).scalar_subquery()
    )

    query = (
        select(Class, ClassType, User, booked_sub.label("booked_count"))
        .join(ClassType, Class.class_type_id == ClassType.id)
        .join(User, Class.trainer_id == User.id)
        .where(
            Class.deleted_at.is_(None),
            Class.status == ClassStatus.SCHEDULED,
            Class.start_time >= datetime.now(MSK),
        )
    )

    if not window.is_full_day:
        start_minutes = window.start_time.hour * 60 + window.start_time.minute
        end_minutes = window.end_time.hour * 60 + window.end_time.minute
        if end_minutes == 0:
            end_minutes = 24 * 60
        time_expr = func.extract('hour', Class.start_time) * 60 + func.extract('minute', Class.start_time)
        query = query.where(time_expr >= start_minutes, time_expr < end_minutes)

    range_start, range_end = msk_day_range(date_from, date_to)
    if range_start is not None:
        query = query.where(Class.start_time >= range_start)
    if range_end is not None:
        query = query.where(Class.start_time < range_end)
    if class_type_id:
        query = query.where(Class.class_type_id == class_type_id)
    if trainer_id:
        query = query.where(Class.trainer_id == trainer_id)

    count_query = select(func.count()).select_from(query.subquery())
    total_r = await db.execute(count_query)
    total = total_r.scalar()

    query = query.order_by(Class.start_time).offset((page - 1) * per_page).limit(per_page)
    result = await db.execute(query)
    rows = result.all()

    classes = []
    for cls, ct, trainer, booked in rows:
        if booked < cls.capacity:
            classes.append({
                "class": cls,
                "class_type": ct,
                "trainer": trainer,
                "booked_count": booked,
            })

    return classes, total
