from datetime import date, datetime

from app.core.tz import MSK

from sqlalchemy import select, func, extract, and_
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.enums import PaymentType
from app.models.payment import Payment


async def get_revenue(db: AsyncSession, period_start: date, period_end: date) -> dict:
    start_dt = datetime.combine(period_start, datetime.min.time()).replace(tzinfo=MSK)
    end_dt = datetime.combine(period_end, datetime.max.time()).replace(tzinfo=MSK)

    base_filter = and_(Payment.created_at >= start_dt, Payment.created_at <= end_dt)

    total_r = await db.execute(
        select(func.coalesce(func.sum(Payment.amount), 0)).where(base_filter, Payment.amount > 0)
    )
    total_revenue = total_r.scalar()

    membership_r = await db.execute(
        select(func.coalesce(func.sum(Payment.amount), 0)).where(
            base_filter, Payment.type == PaymentType.MEMBERSHIP_PURCHASE
        )
    )
    membership_rev = membership_r.scalar()

    pt_r = await db.execute(
        select(func.coalesce(func.sum(Payment.amount), 0)).where(
            base_filter, Payment.type == PaymentType.PT_PACKAGE_PURCHASE
        )
    )
    pt_rev = pt_r.scalar()

    service_r = await db.execute(
        select(func.coalesce(func.sum(Payment.amount), 0)).where(
            base_filter, Payment.type == PaymentType.SERVICE_PURCHASE
        )
    )
    service_rev = service_r.scalar()

    product_r = await db.execute(
        select(func.coalesce(func.sum(Payment.amount), 0)).where(
            base_filter, Payment.type == PaymentType.PRODUCT_PURCHASE
        )
    )
    product_rev = product_r.scalar()

    topup_r = await db.execute(
        select(func.coalesce(func.sum(Payment.amount), 0)).where(
            base_filter, Payment.type == PaymentType.TOP_UP
        )
    )
    topup_total = topup_r.scalar()

    return {
        "period_start": period_start,
        "period_end": period_end,
        "total_revenue": total_revenue,
        "membership_revenue": membership_rev,
        "pt_revenue": pt_rev,
        "service_revenue": service_rev,
        "product_revenue": product_rev,
        "top_ups": topup_total,
    }


async def list_payments(
    db: AsyncSession, page: int, per_page: int,
    payment_type: PaymentType | None = None,
) -> tuple[list[Payment], int]:
    query = select(Payment)
    count_q = select(func.count()).select_from(Payment)

    if payment_type:
        query = query.where(Payment.type == payment_type)
        count_q = count_q.where(Payment.type == payment_type)

    total_r = await db.execute(count_q)
    total = total_r.scalar()

    result = await db.execute(
        query.order_by(Payment.created_at.desc())
        .offset((page - 1) * per_page).limit(per_page)
    )
    return list(result.scalars().all()), total
