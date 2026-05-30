import uuid
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal

from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.enums import (
    FreezeStatus, Gender, MembershipStatus, PaymentType,
)
from app.core.exceptions import AppException, ErrorCode
from app.models.base_price import BasePrice
from app.models.membership import Membership
from app.models.membership_duration import MembershipDuration
from app.models.membership_freeze import MembershipFreeze
from app.models.membership_level import MembershipLevel
from app.models.price_override import PriceOverride
from app.models.time_window import TimeWindow
from app.models.user import User
from app.core.enums import NotificationType
from app.services.audit import log_action
from app.services.balance import charge_balance, refund_balance
from app.services.notification import create_notification
from app.services.settings import get_club_settings


async def _resolve_purchase_params(db: AsyncSession, data: dict) -> tuple:
    level_id = data.get("level_id")
    window_id = data.get("window_id")
    duration_id = data.get("duration_id")

    if not (level_id and window_id and duration_id):
        raise AppException(400, ErrorCode.VALIDATION_ERROR, "Provide level_id, window_id, and duration_id")

    lr = await db.execute(select(MembershipLevel).where(MembershipLevel.id == level_id, MembershipLevel.is_active.is_(True)))
    level = lr.scalar_one_or_none()
    if not level:
        raise AppException(404, ErrorCode.NOT_FOUND, "Level not found or inactive")

    wr = await db.execute(select(TimeWindow).where(TimeWindow.id == window_id, TimeWindow.is_active.is_(True)))
    window = wr.scalar_one_or_none()
    if not window:
        raise AppException(404, ErrorCode.NOT_FOUND, "Window not found or inactive")

    dr = await db.execute(select(MembershipDuration).where(MembershipDuration.id == duration_id, MembershipDuration.is_active.is_(True)))
    duration = dr.scalar_one_or_none()
    if not duration:
        raise AppException(404, ErrorCode.NOT_FOUND, "Duration not found or inactive")

    bpr = await db.execute(
        select(BasePrice).where(BasePrice.level_id == level_id, BasePrice.window_id == window_id)
    )
    bp = bpr.scalar_one_or_none()
    if not bp:
        raise AppException(404, ErrorCode.NOT_FOUND, "No base price for this level+window combination")

    total_price = int(bp.price * duration.discount_multiplier * duration.period_count)

    # Check for custom price override
    por = await db.execute(
        select(PriceOverride).where(
            PriceOverride.level_id == level_id,
            PriceOverride.window_id == window_id,
            PriceOverride.duration_id == duration_id,
            PriceOverride.is_active.is_(True),
        )
    )
    po = por.scalar_one_or_none()
    if po and po.custom_price is not None:
        total_price = po.custom_price

    return level, window, duration, bp.price, total_price, duration.discount_multiplier


async def purchase_membership(db: AsyncSession, data: dict, buyer: User) -> Membership:
    target_user_id = data.get("user_id") or buyer.id
    bonus_amount = data.get("bonus_amount", 0)

    r = await db.execute(
        select(User).where(User.id == target_user_id, User.deleted_at.is_(None)).with_for_update()
    )
    user = r.scalar_one_or_none()
    if not user:
        raise AppException(404, ErrorCode.NOT_FOUND, "User not found")

    active_check = await db.execute(
        select(func.count()).select_from(Membership).where(
            Membership.user_id == target_user_id,
            Membership.status.in_([MembershipStatus.ACTIVE, MembershipStatus.FROZEN]),
        )
    )
    if active_check.scalar() > 0:
        raise AppException(409, ErrorCode.MEMBERSHIP_ALREADY_ACTIVE, "User already has an active membership")

    level, window, duration, base_per_period, total_price, multiplier = await _resolve_purchase_params(db, data)

    settings = await get_club_settings(db)
    period_days = settings.period_days_female if user.gender == Gender.FEMALE else settings.period_days_male

    await charge_balance(
        db, target_user_id, total_price, bonus_amount,
        PaymentType.MEMBERSHIP_PURCHASE,
        f"Membership purchase: {level.name} {window.name} {duration.name}",
        admin_id=buyer.id if buyer.id != target_user_id else None,
    )

    today = date.today()
    total_discount = (base_per_period * duration.period_count) - total_price

    membership = Membership(
        user_id=target_user_id,
        level_id=level.id,
        window_id=window.id,
        duration_id=duration.id,
        base_price_per_period=base_per_period,
        discount_multiplier=multiplier,
        total_price=total_price,
        money_paid=total_price - bonus_amount,
        bonus_paid=bonus_amount,
        period_count=duration.period_count,
        period_days=period_days,
        current_period=1,
        start_date=today,
        current_period_start=today,
        current_period_end=today + timedelta(days=period_days),
        end_date=today + timedelta(days=period_days * duration.period_count),
        reserve=total_price,
        discount_debt=total_discount,
        status=MembershipStatus.ACTIVE,
    )
    db.add(membership)
    await db.flush()

    price_with_discount = int(base_per_period * multiplier)
    membership.reserve -= price_with_discount

    discount_per_period = base_per_period - price_with_discount
    membership.discount_debt = max(0, membership.discount_debt - discount_per_period)
    await db.flush()

    await log_action(db, buyer.id, "purchase_membership", "membership", membership.id, {
        "level": level.name, "window": window.name, "duration": duration.name, "total": total_price,
    })

    return membership


async def get_user_membership(db: AsyncSession, user_id: uuid.UUID) -> Membership | None:
    result = await db.execute(
        select(Membership).where(
            Membership.user_id == user_id,
            Membership.status.in_([MembershipStatus.ACTIVE, MembershipStatus.FROZEN]),
        ).order_by(Membership.created_at.desc())
    )
    return result.scalar_one_or_none()


async def get_membership_by_id(db: AsyncSession, membership_id: uuid.UUID) -> Membership | None:
    result = await db.execute(select(Membership).where(Membership.id == membership_id))
    return result.scalar_one_or_none()


async def list_memberships(db: AsyncSession, page: int, per_page: int, status: MembershipStatus | None = None) -> tuple[list[Membership], int]:
    query = select(Membership)
    count_q = select(func.count()).select_from(Membership)
    if status:
        query = query.where(Membership.status == status)
        count_q = count_q.where(Membership.status == status)

    total_r = await db.execute(count_q)
    total = total_r.scalar()

    result = await db.execute(
        query.order_by(Membership.created_at.desc())
        .offset((page - 1) * per_page).limit(per_page)
    )
    return list(result.scalars().all()), total


async def freeze_membership(db: AsyncSession, membership_id: uuid.UUID, days: int, actor: User) -> MembershipFreeze:
    settings = await get_club_settings(db)

    result = await db.execute(
        select(Membership).where(Membership.id == membership_id).with_for_update()
    )
    m = result.scalar_one_or_none()
    if not m:
        raise AppException(404, ErrorCode.NOT_FOUND, "Membership not found")
    if m.status != MembershipStatus.ACTIVE:
        raise AppException(400, ErrorCode.MEMBERSHIP_NOT_ACTIVE, "Membership is not active")
    if days < settings.freeze_min_days or days > settings.freeze_max_days:
        raise AppException(400, ErrorCode.FREEZE_DURATION_INVALID,
                           f"Freeze must be {settings.freeze_min_days}-{settings.freeze_max_days} days")
    if m.freeze_count >= settings.max_freezes_per_year:
        raise AppException(400, ErrorCode.FREEZE_LIMIT_REACHED, "Maximum freezes reached for this year")

    today = date.today()
    freeze = MembershipFreeze(
        membership_id=m.id,
        start_date=today,
        end_date=today + timedelta(days=days),
        days=days,
        status=FreezeStatus.ACTIVE,
    )
    db.add(freeze)

    m.status = MembershipStatus.FROZEN
    m.freeze_count += 1
    m.current_period_end += timedelta(days=days)
    m.end_date += timedelta(days=days)
    await db.flush()

    await log_action(db, actor.id, "freeze_membership", "membership", m.id, {"days": days})

    await create_notification(
        db, m.user_id, NotificationType.MEMBERSHIP_FROZEN,
        "Абонемент заморожен",
        f"Абонемент заморожен до {freeze.end_date.strftime('%d.%m.%Y')}",
        entity_type="membership", entity_id=m.id,
    )

    return freeze


async def unfreeze_membership(db: AsyncSession, membership_id: uuid.UUID, actor: User) -> Membership:
    result = await db.execute(
        select(Membership).where(Membership.id == membership_id).with_for_update()
    )
    m = result.scalar_one_or_none()
    if not m:
        raise AppException(404, ErrorCode.NOT_FOUND, "Membership not found")
    if m.status != MembershipStatus.FROZEN:
        raise AppException(400, ErrorCode.MEMBERSHIP_NOT_FROZEN, "Membership is not frozen")

    freeze_result = await db.execute(
        select(MembershipFreeze).where(
            MembershipFreeze.membership_id == m.id,
            MembershipFreeze.status == FreezeStatus.ACTIVE,
        )
    )
    freeze = freeze_result.scalar_one_or_none()

    if freeze:
        today = date.today()
        actual_days = (today - freeze.start_date).days
        planned_days = freeze.days
        unused_days = max(0, planned_days - actual_days)

        freeze.status = FreezeStatus.COMPLETED
        freeze.end_date = today

        if unused_days > 0:
            m.current_period_end -= timedelta(days=unused_days)
            m.end_date -= timedelta(days=unused_days)

    m.status = MembershipStatus.ACTIVE
    await db.flush()

    await log_action(db, actor.id, "unfreeze_membership", "membership", m.id)

    await create_notification(
        db, m.user_id, NotificationType.MEMBERSHIP_UNFROZEN,
        "Абонемент разморожен",
        "Абонемент снова активен",
        entity_type="membership", entity_id=m.id,
    )

    return m


def _calculate_cancel_preview(m: Membership) -> dict:
    periods_used = m.current_period
    reserve_remaining = m.reserve
    debt_remaining = m.discount_debt

    already_charged = m.total_price - reserve_remaining
    max_charge = periods_used * m.base_price_per_period
    retention = min(debt_remaining, max(0, max_charge - already_charged))
    refund = max(0, reserve_remaining - retention)

    money_ratio = m.money_paid / m.total_price if m.total_price > 0 else 1
    refund_to_balance = int(refund * money_ratio)
    refund_to_bonuses = refund - refund_to_balance

    return {
        "membership_id": m.id,
        "total_paid": m.total_price,
        "periods_used": periods_used,
        "periods_total": m.period_count,
        "reserve_remaining": reserve_remaining,
        "discount_debt_remaining": debt_remaining,
        "retention_amount": retention,
        "refund_amount": refund,
        "refund_to_balance": refund_to_balance,
        "refund_to_bonuses": refund_to_bonuses,
    }


async def cancel_preview(db: AsyncSession, membership_id: uuid.UUID) -> dict:
    m = await get_membership_by_id(db, membership_id)
    if not m:
        raise AppException(404, ErrorCode.NOT_FOUND, "Membership not found")
    return _calculate_cancel_preview(m)


async def cancel_membership(db: AsyncSession, membership_id: uuid.UUID, actor: User) -> dict:
    result = await db.execute(
        select(Membership).where(Membership.id == membership_id).with_for_update()
    )
    m = result.scalar_one_or_none()
    if not m:
        raise AppException(404, ErrorCode.NOT_FOUND, "Membership not found")
    if m.status not in (MembershipStatus.ACTIVE, MembershipStatus.FROZEN):
        raise AppException(400, ErrorCode.MEMBERSHIP_NOT_ACTIVE, "Membership is not active or frozen")

    preview = _calculate_cancel_preview(m)
    refund_amount = preview["refund_to_balance"]

    if refund_amount > 0:
        await refund_balance(
            db, m.user_id, refund_amount,
            f"Membership cancellation refund",
            reference_id=m.id, reference_type="membership",
        )

    if preview["refund_to_bonuses"] > 0:
        from app.services.bonus import credit_bonus
        from app.core.enums import BonusReason
        await credit_bonus(
            db, m.user_id, preview["refund_to_bonuses"],
            BonusReason.SPEND,
            "Bonus refund from membership cancellation",
            reference_id=m.id, reference_type="membership",
            apply_multiplier=False,
        )

    m.status = MembershipStatus.CANCELLED
    m.reserve = 0
    m.discount_debt = 0
    await db.flush()

    await log_action(db, actor.id, "cancel_membership", "membership", m.id, preview)
    return preview


async def extend_membership(db: AsyncSession, membership_id: uuid.UUID, days: int, bonus_amount: int, actor: User) -> Membership:
    result = await db.execute(
        select(Membership).where(Membership.id == membership_id).with_for_update()
    )
    m = result.scalar_one_or_none()
    if not m:
        raise AppException(404, ErrorCode.NOT_FOUND, "Membership not found")
    if m.status != MembershipStatus.ACTIVE:
        raise AppException(400, ErrorCode.MEMBERSHIP_NOT_ACTIVE, "Membership is not active")

    price_per_day = m.base_price_per_period // m.period_days if m.period_days > 0 else 0
    extend_cost = price_per_day * days

    await charge_balance(
        db, m.user_id, extend_cost, bonus_amount,
        PaymentType.MEMBERSHIP_EXTEND,
        f"Membership extension: {days} days",
        reference_id=m.id, reference_type="membership",
        admin_id=actor.id if actor.id != m.user_id else None,
    )

    m.current_period_end += timedelta(days=days)
    m.end_date += timedelta(days=days)
    await db.flush()

    await log_action(db, actor.id, "extend_membership", "membership", m.id, {"days": days, "cost": extend_cost})
    return m


async def process_period_tick(db: AsyncSession) -> int:
    today = date.today()
    result = await db.execute(
        select(Membership).where(
            Membership.status == MembershipStatus.ACTIVE,
            Membership.current_period_end <= today,
            Membership.current_period < Membership.period_count,
        ).with_for_update()
    )
    memberships = result.scalars().all()
    count = 0

    for m in memberships:
        m.current_period += 1
        m.current_period_start = m.current_period_end
        m.current_period_end = m.current_period_start + timedelta(days=m.period_days)

        price_with_discount = int(m.base_price_per_period * m.discount_multiplier)
        m.reserve = max(0, m.reserve - price_with_discount)

        discount_per_period = m.base_price_per_period - price_with_discount
        m.discount_debt = max(0, m.discount_debt - discount_per_period)
        count += 1

    await db.flush()
    return count


async def expire_memberships(db: AsyncSession) -> int:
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
    await db.flush()
    return len(memberships)


async def auto_unfreeze(db: AsyncSession) -> int:
    today = date.today()
    result = await db.execute(
        select(MembershipFreeze).where(
            MembershipFreeze.status == FreezeStatus.ACTIVE,
            MembershipFreeze.end_date <= today,
        )
    )
    freezes = result.scalars().all()
    count = 0
    for freeze in freezes:
        freeze.status = FreezeStatus.COMPLETED
        m_result = await db.execute(
            select(Membership).where(Membership.id == freeze.membership_id).with_for_update()
        )
        m = m_result.scalar_one_or_none()
        if m and m.status == MembershipStatus.FROZEN:
            m.status = MembershipStatus.ACTIVE
            count += 1
    await db.flush()
    return count
