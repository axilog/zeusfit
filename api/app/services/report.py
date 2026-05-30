from datetime import date, datetime

from app.core.tz import MSK

from sqlalchemy import select, func, and_, extract
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.enums import (
    BookingStatus, ClassStatus, MembershipStatus, PTSessionStatus, UserRole,
)
from app.models.booking import Booking
from app.models.check_in import CheckIn
from app.models.class_ import Class
from app.models.membership import Membership
from app.models.payment import Payment
from app.models.personal_training_session import PersonalTrainingSession
from app.models.user import User


async def get_attendance_report(db: AsyncSession, period_start: date, period_end: date) -> dict:
    start_dt = datetime.combine(period_start, datetime.min.time()).replace(tzinfo=MSK)
    end_dt = datetime.combine(period_end, datetime.max.time()).replace(tzinfo=MSK)

    checkin_count_r = await db.execute(
        select(func.count()).select_from(CheckIn).where(
            CheckIn.checked_in_at >= start_dt,
            CheckIn.checked_in_at <= end_dt,
        )
    )
    total_checkins = checkin_count_r.scalar()

    unique_r = await db.execute(
        select(func.count(func.distinct(CheckIn.user_id))).where(
            CheckIn.checked_in_at >= start_dt,
            CheckIn.checked_in_at <= end_dt,
        )
    )
    unique_visitors = unique_r.scalar()

    group_bookings_r = await db.execute(
        select(func.count()).select_from(Booking)
        .join(Class, Booking.class_id == Class.id)
        .where(Class.start_time >= start_dt, Class.start_time <= end_dt)
    )
    total_group_bookings = group_bookings_r.scalar()

    group_attended_r = await db.execute(
        select(func.count()).select_from(Booking)
        .join(Class, Booking.class_id == Class.id)
        .where(
            Class.start_time >= start_dt, Class.start_time <= end_dt,
            Booking.status == BookingStatus.ATTENDED,
        )
    )
    total_group_attended = group_attended_r.scalar()

    group_noshow_r = await db.execute(
        select(func.count()).select_from(Booking)
        .join(Class, Booking.class_id == Class.id)
        .where(
            Class.start_time >= start_dt, Class.start_time <= end_dt,
            Booking.status == BookingStatus.NO_SHOW,
        )
    )
    total_group_noshows = group_noshow_r.scalar()

    pt_total_r = await db.execute(
        select(func.count()).select_from(PersonalTrainingSession).where(
            PersonalTrainingSession.start_time >= start_dt,
            PersonalTrainingSession.start_time <= end_dt,
        )
    )
    total_pt = pt_total_r.scalar()

    pt_completed_r = await db.execute(
        select(func.count()).select_from(PersonalTrainingSession).where(
            PersonalTrainingSession.start_time >= start_dt,
            PersonalTrainingSession.start_time <= end_dt,
            PersonalTrainingSession.status == PTSessionStatus.COMPLETED,
        )
    )
    total_pt_completed = pt_completed_r.scalar()

    return {
        "period_start": period_start,
        "period_end": period_end,
        "total_check_ins": total_checkins,
        "unique_visitors": unique_visitors,
        "total_group_bookings": total_group_bookings,
        "total_group_attended": total_group_attended,
        "total_group_no_shows": total_group_noshows,
        "total_pt_sessions": total_pt,
        "total_pt_completed": total_pt_completed,
    }


async def get_summary_report(db: AsyncSession) -> dict:
    now = datetime.now(MSK)

    active_members_r = await db.execute(
        select(func.count(func.distinct(Membership.user_id))).where(
            Membership.status == MembershipStatus.ACTIVE
        )
    )
    active_members = active_members_r.scalar()

    active_m_r = await db.execute(
        select(func.count()).select_from(Membership).where(
            Membership.status == MembershipStatus.ACTIVE
        )
    )
    active_memberships = active_m_r.scalar()

    frozen_r = await db.execute(
        select(func.count()).select_from(Membership).where(
            Membership.status == MembershipStatus.FROZEN
        )
    )
    frozen_memberships = frozen_r.scalar()

    trainers_r = await db.execute(
        select(func.count()).select_from(User).where(
            User.role == UserRole.TRAINER,
            User.status != "blocked",
            User.deleted_at.is_(None),
        )
    )
    total_trainers = trainers_r.scalar()

    classes_r = await db.execute(
        select(func.count()).select_from(Class).where(
            extract('year', Class.start_time) == now.year,
            extract('month', Class.start_time) == now.month,
            Class.deleted_at.is_(None),
        )
    )
    classes_this_month = classes_r.scalar()

    from app.core.enums import PaymentType
    revenue_r = await db.execute(
        select(func.coalesce(func.sum(Payment.amount), 0)).where(
            extract('year', Payment.created_at) == now.year,
            extract('month', Payment.created_at) == now.month,
            Payment.amount > 0,
        )
    )
    revenue_this_month = revenue_r.scalar()

    return {
        "total_active_members": active_members,
        "total_active_memberships": active_memberships,
        "total_frozen_memberships": frozen_memberships,
        "total_trainers": total_trainers,
        "total_classes_this_month": classes_this_month,
        "revenue_this_month": revenue_this_month,
    }


async def get_revenue_trend(db: AsyncSession, months: int = 6) -> list[dict]:
    """Get revenue trend for the last N months"""
    from app.core.enums import PaymentType
    
    # Get revenue grouped by month for the last N months
    result = await db.execute(
        select(
            func.date_trunc('month', Payment.created_at).label('month'),
            func.coalesce(func.sum(Payment.amount), 0).label('revenue')
        )
        .where(Payment.amount > 0)
        .where(Payment.created_at >= func.date_trunc('month', func.now() - func.make_interval(0, months)))
        .group_by(func.date_trunc('month', Payment.created_at))
        .order_by(func.date_trunc('month', Payment.created_at))
    )
    
    rows = result.all()
    
    # Format as list of dicts with YYYY-MM format
    trend_data = []
    for row in rows:
        month_str = row.month.strftime('%Y-%m') if row.month else None
        if month_str:
            trend_data.append({
                "month": month_str,
                "revenue": int(row.revenue)
            })
    
    return trend_data
