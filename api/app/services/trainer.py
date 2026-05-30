import uuid
from datetime import date, datetime, timezone

from sqlalchemy import select, func, and_, extract
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.enums import (
    BookingStatus, ClassStatus, NotificationType, PTSessionStatus, SalaryStatus, UserRole,
)
from app.core.tz import msk_day_range
from app.core.exceptions import AppException, ErrorCode
from app.models.booking import Booking
from app.models.class_ import Class
from app.models.class_type import ClassType
from app.models.personal_training_session import PersonalTrainingSession
from app.models.trainer_salary import TrainerSalary
from app.models.user import User
from app.services.audit import log_action
from app.services.notification import create_notification
from app.services.settings import get_club_settings


async def get_trainer_schedule(
    db: AsyncSession, trainer_id: uuid.UUID,
    date_from: date | None = None, date_to: date | None = None,
) -> list[dict]:
    # Count confirmed bookings per class
    booked_sub = (
        select(Booking.class_id, func.count().label("booked"))
        .where(Booking.status == BookingStatus.CONFIRMED)
        .group_by(Booking.class_id)
        .subquery()
    )

    query = (
        select(Class, ClassType.name.label("ct_name"), func.coalesce(booked_sub.c.booked, 0).label("booked_count"))
        .join(ClassType, Class.class_type_id == ClassType.id)
        .outerjoin(booked_sub, Class.id == booked_sub.c.class_id)
        .where(Class.trainer_id == trainer_id, Class.deleted_at.is_(None))
    )
    range_start, range_end = msk_day_range(date_from, date_to)
    if range_start is not None:
        query = query.where(Class.start_time >= range_start)
    if range_end is not None:
        query = query.where(Class.start_time < range_end)
    query = query.order_by(Class.start_time)

    classes_r = await db.execute(query)
    class_rows = classes_r.all()

    pt_query = select(PersonalTrainingSession).where(
        PersonalTrainingSession.trainer_id == trainer_id,
        PersonalTrainingSession.status.in_([PTSessionStatus.SCHEDULED, PTSessionStatus.COMPLETED]),
    )
    if range_start is not None:
        pt_query = pt_query.where(PersonalTrainingSession.start_time >= range_start)
    if range_end is not None:
        pt_query = pt_query.where(PersonalTrainingSession.start_time < range_end)
    pt_query = pt_query.order_by(PersonalTrainingSession.start_time)

    pts_r = await db.execute(pt_query)
    pt_sessions = pts_r.scalars().all()

    schedule = []
    for c, ct_name, booked in class_rows:
        schedule.append({
            "type": "group_class",
            "id": c.id,
            "class_type_name": ct_name,
            "start_time": c.start_time,
            "end_time": c.end_time,
            "capacity": c.capacity,
            "booked_count": booked,
            "available_spots": max(0, c.capacity - booked),
            "status": c.status.value,
            "location": c.location,
        })
    for s in pt_sessions:
        schedule.append({
            "type": "personal_training",
            "id": s.id,
            "start_time": s.start_time,
            "end_time": s.end_time,
            "status": s.status.value,
            "client_id": s.user_id,
        })
    schedule.sort(key=lambda x: x["start_time"])
    return schedule


async def get_trainer_clients(db: AsyncSession, trainer_id: uuid.UUID) -> list[dict]:
    result = await db.execute(
        select(
            PersonalTrainingSession.user_id,
            User.first_name,
            User.last_name,
            User.show_last_name,
            func.count(PersonalTrainingSession.id).label("total_sessions"),
        )
        .join(User, PersonalTrainingSession.user_id == User.id)
        .where(PersonalTrainingSession.trainer_id == trainer_id)
        .group_by(
            PersonalTrainingSession.user_id,
            User.first_name,
            User.last_name,
            User.show_last_name,
        )
        .order_by(func.count(PersonalTrainingSession.id).desc())
    )
    rows = result.all()

    clients = []
    for user_id, first_name, last_name, show_last_name, total in rows:
        clients.append({
            "user_id": user_id,
            "first_name": first_name,
            "last_name": last_name if show_last_name else None,
            "total_sessions": total,
        })
    return clients


async def get_trainer_stats(db: AsyncSession, trainer_id: uuid.UUID) -> dict:
    group_count_r = await db.execute(
        select(func.count()).select_from(Class).where(
            Class.trainer_id == trainer_id,
            Class.status == ClassStatus.COMPLETED,
            Class.deleted_at.is_(None),
        )
    )
    total_group = group_count_r.scalar()

    pt_count_r = await db.execute(
        select(func.count()).select_from(PersonalTrainingSession).where(
            PersonalTrainingSession.trainer_id == trainer_id,
            PersonalTrainingSession.status == PTSessionStatus.COMPLETED,
        )
    )
    total_pt = pt_count_r.scalar()

    attended_r = await db.execute(
        select(func.count()).select_from(Booking)
        .join(Class, Booking.class_id == Class.id)
        .where(
            Class.trainer_id == trainer_id,
            Booking.status == BookingStatus.ATTENDED,
        )
    )
    total_attended = attended_r.scalar()

    total_booked_r = await db.execute(
        select(func.count()).select_from(Booking)
        .join(Class, Booking.class_id == Class.id)
        .where(
            Class.trainer_id == trainer_id,
            Booking.status.in_([BookingStatus.ATTENDED, BookingStatus.NO_SHOW]),
        )
    )
    total_booked = total_booked_r.scalar()

    avg_attendance = (total_attended / total_booked * 100) if total_booked > 0 else 0

    return {
        "total_group_classes": total_group,
        "total_pt_sessions": total_pt,
        "average_attendance": round(avg_attendance, 1),
    }


async def calculate_salary(db: AsyncSession, trainer_id: uuid.UUID, year: int, month: int, actor: User) -> TrainerSalary:
    trainer_r = await db.execute(
        select(User).where(
            User.id == trainer_id,
            User.role == UserRole.TRAINER,
            User.deleted_at.is_(None),
        )
    )
    if not trainer_r.scalar_one_or_none():
        raise AppException(404, ErrorCode.NOT_FOUND, "Trainer not found")

    existing = await db.execute(
        select(TrainerSalary).where(
            TrainerSalary.trainer_id == trainer_id,
            TrainerSalary.year == year,
            TrainerSalary.month == month,
        )
    )
    if existing.scalar_one_or_none():
        raise AppException(409, ErrorCode.SALARY_ALREADY_CALCULATED, "Salary already calculated for this period")

    settings = await get_club_settings(db)

    group_count_r = await db.execute(
        select(func.count()).select_from(Class).where(
            Class.trainer_id == trainer_id,
            Class.status == ClassStatus.COMPLETED,
            Class.deleted_at.is_(None),
            extract('year', Class.start_time) == year,
            extract('month', Class.start_time) == month,
        )
    )
    group_count = group_count_r.scalar()

    pt_count_r = await db.execute(
        select(func.count()).select_from(PersonalTrainingSession).where(
            PersonalTrainingSession.trainer_id == trainer_id,
            PersonalTrainingSession.status.in_([PTSessionStatus.COMPLETED, PTSessionStatus.NO_SHOW]),
            extract('year', PersonalTrainingSession.start_time) == year,
            extract('month', PersonalTrainingSession.start_time) == month,
        )
    )
    pt_count = pt_count_r.scalar()

    base_amount = settings.trainer_base_salary
    group_bonus = settings.trainer_group_bonus * group_count
    pt_bonus = settings.trainer_pt_bonus * pt_count
    total = base_amount + group_bonus + pt_bonus

    salary = TrainerSalary(
        trainer_id=trainer_id,
        year=year,
        month=month,
        group_classes_count=group_count,
        pt_sessions_count=pt_count,
        base_amount=base_amount,
        group_bonus_amount=group_bonus,
        pt_bonus_amount=pt_bonus,
        total_amount=total,
        status=SalaryStatus.CALCULATED,
    )
    db.add(salary)
    await db.flush()

    await log_action(db, actor.id, "calculate_salary", "trainer_salary", salary.id, {
        "trainer_id": str(trainer_id), "year": year, "month": month, "total": total,
    })

    month_name = f"{month:02d}.{year}"
    await create_notification(
        db, trainer_id, NotificationType.SALARY_CALCULATED,
        "Зарплата рассчитана",
        f"Зарплата за {month_name}: {total} руб.",
        entity_type="salary", entity_id=salary.id,
    )

    return salary


async def mark_salary_paid(db: AsyncSession, salary_id: uuid.UUID, actor: User) -> TrainerSalary:
    from datetime import date as date_type
    result = await db.execute(select(TrainerSalary).where(TrainerSalary.id == salary_id))
    salary = result.scalar_one_or_none()
    if not salary:
        raise AppException(404, ErrorCode.NOT_FOUND, "Salary record not found")
    if salary.status == SalaryStatus.PAID:
        raise AppException(400, ErrorCode.SALARY_ALREADY_PAID, "Salary already paid")
    salary.status = SalaryStatus.PAID
    salary.paid_date = date_type.today()
    await db.flush()
    await log_action(db, actor.id, "mark_salary_paid", "trainer_salary", salary_id)

    month_name = f"{salary.month:02d}.{salary.year}"
    await create_notification(
        db, salary.trainer_id, NotificationType.SALARY_PAID,
        "Зарплата выплачена",
        f"Зарплата за {month_name} выплачена",
        entity_type="salary", entity_id=salary.id,
    )

    return salary


async def get_trainer_salary(db: AsyncSession, trainer_id: uuid.UUID) -> list[TrainerSalary]:
    result = await db.execute(
        select(TrainerSalary)
        .where(TrainerSalary.trainer_id == trainer_id)
        .order_by(TrainerSalary.year.desc(), TrainerSalary.month.desc())
    )
    return list(result.scalars().all())


async def list_all_salaries(db: AsyncSession, page: int, per_page: int) -> tuple[list[TrainerSalary], int]:
    count_r = await db.execute(select(func.count()).select_from(TrainerSalary))
    total = count_r.scalar()
    result = await db.execute(
        select(TrainerSalary)
        .order_by(TrainerSalary.year.desc(), TrainerSalary.month.desc())
        .offset((page - 1) * per_page).limit(per_page)
    )
    return list(result.scalars().all()), total
