import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.enums import NotificationType, PaymentType
from app.core.exceptions import AppException, ErrorCode
from app.models.payment import Payment
from app.models.user import User
from app.services.audit import log_action
from app.services.notification import create_notification


async def get_balance(db: AsyncSession, user_id: uuid.UUID) -> dict:
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise AppException(404, ErrorCode.NOT_FOUND, "User not found")
    return {"user_id": user.id, "balance": user.balance, "bonus_balance": user.bonus_balance}


async def top_up(
    db: AsyncSession,
    user_id: uuid.UUID,
    amount: int,
    admin_id: uuid.UUID | None = None,
) -> Payment:
    result = await db.execute(
        select(User).where(User.id == user_id, User.deleted_at.is_(None)).with_for_update()
    )
    user = result.scalar_one_or_none()
    if not user:
        raise AppException(404, ErrorCode.NOT_FOUND, "User not found")

    user.balance += amount

    payment = Payment(
        user_id=user_id,
        type=PaymentType.TOP_UP,
        amount=amount,
        bonus_amount=0,
        description=f"Balance top-up: {amount}₽",
        admin_id=admin_id,
    )
    db.add(payment)
    await db.flush()

    if admin_id:
        await log_action(db, admin_id, "top_up", "payment", payment.id, {"amount": amount, "user_id": str(user_id)})

    await create_notification(
        db, user_id, NotificationType.BALANCE_TOPUP,
        "Баланс пополнен",
        f"Баланс пополнен на {amount} руб.",
        entity_type="payment", entity_id=payment.id,
    )

    return payment


async def charge_balance(
    db: AsyncSession,
    user_id: uuid.UUID,
    amount: int,
    bonus_amount: int,
    payment_type: PaymentType,
    description: str,
    reference_id: uuid.UUID | None = None,
    reference_type: str | None = None,
    admin_id: uuid.UUID | None = None,
) -> Payment:
    result = await db.execute(
        select(User).where(User.id == user_id).with_for_update()
    )
    user = result.scalar_one_or_none()
    if not user:
        raise AppException(404, ErrorCode.NOT_FOUND, "User not found")

    if bonus_amount > 0:
        if user.bonus_balance < bonus_amount:
            raise AppException(400, ErrorCode.INSUFFICIENT_BONUSES, "Not enough bonus balance")

    money_needed = amount - bonus_amount
    if money_needed > user.balance:
        raise AppException(400, ErrorCode.INSUFFICIENT_BALANCE, "Not enough balance")

    user.balance -= money_needed

    if bonus_amount > 0:
        from app.services.bonus import spend_bonuses
        await spend_bonuses(
            db, user_id, bonus_amount, description,
            reference_id, reference_type,
        )

    payment = Payment(
        user_id=user_id,
        type=payment_type,
        amount=money_needed,
        bonus_amount=bonus_amount,
        description=description,
        reference_id=reference_id,
        reference_type=reference_type,
        admin_id=admin_id,
    )
    db.add(payment)
    await db.flush()
    return payment


async def refund_balance(
    db: AsyncSession,
    user_id: uuid.UUID,
    amount: int,
    description: str,
    reference_id: uuid.UUID | None = None,
    reference_type: str | None = None,
) -> Payment:
    result = await db.execute(
        select(User).where(User.id == user_id).with_for_update()
    )
    user = result.scalar_one_or_none()
    if not user:
        raise AppException(404, ErrorCode.NOT_FOUND, "User not found")

    user.balance += amount

    payment = Payment(
        user_id=user_id,
        type=PaymentType.MEMBERSHIP_REFUND,
        amount=amount,
        bonus_amount=0,
        description=description,
        reference_id=reference_id,
        reference_type=reference_type,
    )
    db.add(payment)
    await db.flush()
    return payment


async def get_payment_history(
    db: AsyncSession,
    user_id: uuid.UUID,
    page: int,
    per_page: int,
) -> tuple[list[Payment], int]:
    from sqlalchemy import func
    count_result = await db.execute(
        select(func.count()).select_from(Payment).where(Payment.user_id == user_id)
    )
    total = count_result.scalar()

    result = await db.execute(
        select(Payment)
        .where(Payment.user_id == user_id)
        .order_by(Payment.created_at.desc())
        .offset((page - 1) * per_page)
        .limit(per_page)
    )
    payments = list(result.scalars().all())
    return payments, total
