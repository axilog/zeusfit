import uuid
from datetime import date, datetime

from app.core.tz import MSK, msk_day_range

from sqlalchemy import select, func, and_
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.enums import BookingStatus, ClassStatus, UserRole, UserStatus
from app.core.exceptions import AppException, ErrorCode
from app.models.booking import Booking
from app.models.class_ import Class
from app.models.class_type import ClassType
from app.models.user import User
from app.services.audit import log_action


async def create_class(db: AsyncSession, data: dict, actor: User) -> Class:
    ct_result = await db.execute(select(ClassType).where(ClassType.id == data["class_type_id"]))
    if not ct_result.scalar_one_or_none():
        raise AppException(404, ErrorCode.NOT_FOUND, "Class type not found")

    trainer_result = await db.execute(
        select(User).where(
            User.id == data["trainer_id"],
            User.role == UserRole.TRAINER,
            User.status == UserStatus.ACTIVE,
            User.deleted_at.is_(None),
        )
    )
    if not trainer_result.scalar_one_or_none():
        raise AppException(404, ErrorCode.NOT_FOUND, "Trainer not found or inactive")

    conflict_result = await db.execute(
        select(func.count()).select_from(Class).where(
            Class.trainer_id == data["trainer_id"],
            Class.deleted_at.is_(None),
            Class.status.in_([ClassStatus.SCHEDULED, ClassStatus.IN_PROGRESS]),
            Class.start_time < data["end_time"],
            Class.end_time > data["start_time"],
        )
    )
    if conflict_result.scalar() > 0:
        raise AppException(409, ErrorCode.TRAINER_CONFLICT, "Trainer has a schedule conflict")

    cls = Class(**data)
    db.add(cls)
    await db.flush()
    await log_action(db, actor.id, "create_class", "class", cls.id)
    return cls


async def list_classes(
    db: AsyncSession,
    page: int, per_page: int,
    date_from: date | None = None,
    date_to: date | None = None,
    time_from: str | None = None,
    time_to: str | None = None,
    class_type_id: uuid.UUID | None = None,
    trainer_id: uuid.UUID | None = None,
    status: ClassStatus | None = None,
    has_available_spots: bool | None = None,
) -> tuple[list[dict], int]:
    booked_sub = (
        select(func.count())
        .select_from(Booking)
        .where(Booking.class_id == Class.id, Booking.status == BookingStatus.CONFIRMED)
        .correlate(Class)
        .scalar_subquery()
    )

    query = (
        select(Class, ClassType, User, booked_sub.label("booked_count"))
        .join(ClassType, Class.class_type_id == ClassType.id)
        .join(User, Class.trainer_id == User.id)
        .where(Class.deleted_at.is_(None))
    )
    count_query = select(func.count()).select_from(Class).where(Class.deleted_at.is_(None))

    range_start, range_end = msk_day_range(date_from, date_to)
    if range_start is not None:
        query = query.where(Class.start_time >= range_start)
        count_query = count_query.where(Class.start_time >= range_start)
    if range_end is not None:
        query = query.where(Class.start_time < range_end)
        count_query = count_query.where(Class.start_time < range_end)
    if time_from:
        from datetime import time as dt_time
        parts = time_from.split(":")
        tf = dt_time(int(parts[0]), int(parts[1]))
        query = query.where(func.cast(func.extract('hour', Class.start_time) * 60 + func.extract('minute', Class.start_time), func.Integer) >= tf.hour * 60 + tf.minute)
    if time_to:
        from datetime import time as dt_time
        parts = time_to.split(":")
        tt = dt_time(int(parts[0]), int(parts[1]))
        query = query.where(func.cast(func.extract('hour', Class.start_time) * 60 + func.extract('minute', Class.start_time), func.Integer) <= tt.hour * 60 + tt.minute)
    if class_type_id:
        query = query.where(Class.class_type_id == class_type_id)
        count_query = count_query.where(Class.class_type_id == class_type_id)
    if trainer_id:
        query = query.where(Class.trainer_id == trainer_id)
        count_query = count_query.where(Class.trainer_id == trainer_id)
    if status:
        query = query.where(Class.status == status)
        count_query = count_query.where(Class.status == status)

    total_r = await db.execute(count_query)
    total = total_r.scalar()

    query = query.order_by(Class.start_time.asc()).offset((page - 1) * per_page).limit(per_page)
    result = await db.execute(query)
    rows = result.all()

    classes = []
    for cls, ct, trainer, booked in rows:
        if has_available_spots is True and booked >= cls.capacity:
            continue
        classes.append({
            "class": cls,
            "class_type": ct,
            "trainer": trainer,
            "booked_count": booked,
        })

    return classes, total


async def get_class_detail(db: AsyncSession, class_id: uuid.UUID) -> dict:
    booked_sub = (
        select(func.count())
        .select_from(Booking)
        .where(Booking.class_id == Class.id, Booking.status == BookingStatus.CONFIRMED)
        .correlate(Class)
        .scalar_subquery()
    )

    result = await db.execute(
        select(Class, ClassType, User, booked_sub.label("booked_count"))
        .join(ClassType, Class.class_type_id == ClassType.id)
        .join(User, Class.trainer_id == User.id)
        .where(Class.id == class_id, Class.deleted_at.is_(None))
    )
    row = result.one_or_none()
    if not row:
        raise AppException(404, ErrorCode.NOT_FOUND, "Class not found")
    cls, ct, trainer, booked = row
    return {"class": cls, "class_type": ct, "trainer": trainer, "booked_count": booked}


async def update_class(db: AsyncSession, class_id: uuid.UUID, data: dict, actor: User) -> Class:
    result = await db.execute(
        select(Class).where(Class.id == class_id, Class.deleted_at.is_(None))
    )
    cls = result.scalar_one_or_none()
    if not cls:
        raise AppException(404, ErrorCode.NOT_FOUND, "Class not found")

    if "trainer_id" in data and data["trainer_id"]:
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

    for k, v in data.items():
        if v is not None and hasattr(cls, k):
            setattr(cls, k, v)
    await db.flush()
    await log_action(db, actor.id, "update_class", "class", class_id, data)
    return cls


async def delete_class(db: AsyncSession, class_id: uuid.UUID, actor: User) -> None:
    result = await db.execute(
        select(Class).where(Class.id == class_id, Class.deleted_at.is_(None))
    )
    cls = result.scalar_one_or_none()
    if not cls:
        raise AppException(404, ErrorCode.NOT_FOUND, "Class not found")
    cls.deleted_at = datetime.now(MSK)
    cls.status = ClassStatus.CANCELLED
    await db.flush()
    await log_action(db, actor.id, "delete_class", "class", class_id)


async def get_participants(db: AsyncSession, class_id: uuid.UUID) -> list[dict]:
    from app.models.attendance import Attendance

    result = await db.execute(
        select(Booking, User)
        .join(User, Booking.user_id == User.id)
        .where(Booking.class_id == class_id)
        .order_by(Booking.created_at)
    )
    rows = result.all()

    attendance_result = await db.execute(
        select(Attendance.user_id).where(Attendance.class_id == class_id)
    )
    attended_ids = {r[0] for r in attendance_result.all()}

    participants = []
    for booking, user in rows:
        participants.append({
            "booking_id": booking.id,
            "user_id": user.id,
            "first_name": user.first_name,
            "last_name": user.last_name if user.show_last_name else None,
            "status": booking.status.value if hasattr(booking.status, 'value') else booking.status,
            "scanned": user.id in attended_ids,
        })
    return participants
