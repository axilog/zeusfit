import uuid
from datetime import datetime, timedelta

from app.core.tz import MSK

from sqlalchemy import select, update, and_
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.enums import BonusReason
from app.models.bonus_transaction import BonusTransaction
from app.models.user import User
from app.services.settings import get_club_settings


async def get_streak_multiplier(db: AsyncSession, user: User) -> int:
    settings = await get_club_settings(db)
    if user.streak_days >= settings.streak_tier1_days:
        return settings.streak_tier1_multiplier
    return 1


async def credit_bonus(
    db: AsyncSession,
    user_id: uuid.UUID,
    base_amount: int,
    reason: BonusReason,
    description: str | None = None,
    reference_id: uuid.UUID | None = None,
    reference_type: str | None = None,
    apply_multiplier: bool = True,
) -> BonusTransaction:
    result = await db.execute(
        select(User).where(User.id == user_id).with_for_update()
    )
    user = result.scalar_one_or_none()
    if not user:
        raise ValueError(f"User {user_id} not found")

    multiplier = 1
    if apply_multiplier and base_amount > 0:
        multiplier = await get_streak_multiplier(db, user)

    final_amount = base_amount * multiplier

    settings = await get_club_settings(db)
    expires_at = datetime.now(MSK) + timedelta(days=settings.bonus_expiry_months * 30)

    tx = BonusTransaction(
        user_id=user_id,
        amount=final_amount,
        remaining_amount=max(0, final_amount),
        reason=reason,
        multiplier=multiplier,
        description=description,
        expires_at=expires_at if final_amount > 0 else None,
        reference_id=reference_id,
        reference_type=reference_type,
    )
    db.add(tx)

    user.bonus_balance += final_amount
    await db.flush()
    return tx


async def debit_bonus(
    db: AsyncSession,
    user_id: uuid.UUID,
    amount: int,
    reason: BonusReason,
    description: str | None = None,
    reference_id: uuid.UUID | None = None,
    reference_type: str | None = None,
) -> BonusTransaction:
    result = await db.execute(
        select(User).where(User.id == user_id).with_for_update()
    )
    user = result.scalar_one_or_none()
    if not user:
        raise ValueError(f"User {user_id} not found")

    tx = BonusTransaction(
        user_id=user_id,
        amount=-amount,
        remaining_amount=0,
        reason=reason,
        multiplier=1,
        description=description,
        reference_id=reference_id,
        reference_type=reference_type,
    )
    db.add(tx)

    user.bonus_balance -= amount

    remaining_to_deduct = amount
    credit_txs_result = await db.execute(
        select(BonusTransaction)
        .where(
            BonusTransaction.user_id == user_id,
            BonusTransaction.remaining_amount > 0,
            BonusTransaction.amount > 0,
        )
        .order_by(BonusTransaction.created_at.asc())
        .with_for_update()
    )
    credit_txs = credit_txs_result.scalars().all()

    for ctx in credit_txs:
        if remaining_to_deduct <= 0:
            break
        deduct = min(ctx.remaining_amount, remaining_to_deduct)
        ctx.remaining_amount -= deduct
        remaining_to_deduct -= deduct

    await db.flush()
    return tx


async def spend_bonuses(
    db: AsyncSession,
    user_id: uuid.UUID,
    amount: int,
    description: str | None = None,
    reference_id: uuid.UUID | None = None,
    reference_type: str | None = None,
) -> BonusTransaction:
    result = await db.execute(
        select(User).where(User.id == user_id).with_for_update()
    )
    user = result.scalar_one_or_none()
    if not user:
        raise ValueError(f"User {user_id} not found")

    from app.core.exceptions import AppException, ErrorCode
    if user.bonus_balance < amount:
        raise AppException(400, ErrorCode.INSUFFICIENT_BONUSES, "Not enough bonus balance")

    return await debit_bonus(
        db, user_id, amount, BonusReason.SPEND,
        description, reference_id, reference_type,
    )


async def expire_old_bonuses(db: AsyncSession) -> int:
    now = datetime.now(MSK)
    result = await db.execute(
        select(BonusTransaction)
        .where(
            BonusTransaction.remaining_amount > 0,
            BonusTransaction.expires_at.isnot(None),
            BonusTransaction.expires_at <= now,
        )
        .with_for_update()
    )
    expired_txs = result.scalars().all()

    total_expired = 0
    user_ids = set()
    for tx in expired_txs:
        total_expired += tx.remaining_amount
        user_ids.add(tx.user_id)

        expire_record = BonusTransaction(
            user_id=tx.user_id,
            amount=-tx.remaining_amount,
            remaining_amount=0,
            reason=BonusReason.EXPIRATION,
            multiplier=1,
            description=f"Bonus expiration (original from {tx.created_at.date()})",
            reference_id=tx.id,
            reference_type="bonus_transaction",
        )
        db.add(expire_record)
        tx.remaining_amount = 0

    for uid in user_ids:
        user_result = await db.execute(
            select(User).where(User.id == uid).with_for_update()
        )
        user = user_result.scalar_one()
        bonus_sum_result = await db.execute(
            select(BonusTransaction.remaining_amount)
            .where(
                BonusTransaction.user_id == uid,
                BonusTransaction.remaining_amount > 0,
            )
        )
        positive_remaining = sum(r[0] for r in bonus_sum_result.all())

        penalty_result = await db.execute(
            select(BonusTransaction)
            .where(
                BonusTransaction.user_id == uid,
                BonusTransaction.amount < 0,
            )
        )
        total_debits = sum(abs(t.amount) for t in penalty_result.scalars().all())
        total_credits_result = await db.execute(
            select(BonusTransaction)
            .where(
                BonusTransaction.user_id == uid,
                BonusTransaction.amount > 0,
            )
        )
        total_credits = sum(t.amount for t in total_credits_result.scalars().all())
        user.bonus_balance = total_credits - total_debits

    await db.flush()
    return total_expired
