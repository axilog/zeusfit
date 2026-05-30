from fastapi import APIRouter, Depends
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

import uuid

from app.core.database import get_db
from app.core.dependencies import PaginationParams, get_current_user, require_role
from app.core.enums import UserRole
from app.core.exceptions import AppException, ErrorCode
from app.models.bonus_transaction import BonusTransaction
from app.models.user import User
from app.schemas.bonus import BonusSummaryOut, BonusTransactionOut, StreakOut
from app.schemas.common import PaginatedResponse
from app.services.bonus import get_streak_multiplier
from app.services.settings import get_club_settings

router = APIRouter()


@router.get("/my", response_model=BonusSummaryOut)
async def my_bonuses(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    multiplier = await get_streak_multiplier(db, current_user)
    return BonusSummaryOut(
        user_id=current_user.id,
        bonus_balance=current_user.bonus_balance,
        streak_days=current_user.streak_days,
        streak_multiplier=multiplier,
    )


@router.get("/{user_id}", response_model=BonusSummaryOut)
async def user_bonuses(
    user_id: uuid.UUID,
    current_user: User = Depends(require_role(UserRole.ADMIN, UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    from sqlalchemy import select as sel
    result = await db.execute(sel(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise AppException(404, ErrorCode.NOT_FOUND, "User not found")
    multiplier = await get_streak_multiplier(db, user)
    return BonusSummaryOut(
        user_id=user.id,
        bonus_balance=user.bonus_balance,
        streak_days=user.streak_days,
        streak_multiplier=multiplier,
    )


@router.get("/history/my", response_model=PaginatedResponse[BonusTransactionOut])
async def my_bonus_history(
    pagination: PaginationParams = Depends(),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    count_r = await db.execute(
        select(func.count()).select_from(BonusTransaction)
        .where(BonusTransaction.user_id == current_user.id)
    )
    total = count_r.scalar()

    result = await db.execute(
        select(BonusTransaction)
        .where(BonusTransaction.user_id == current_user.id)
        .order_by(BonusTransaction.created_at.desc())
        .offset(pagination.offset)
        .limit(pagination.per_page)
    )
    txs = result.scalars().all()
    items = [BonusTransactionOut.model_validate(t) for t in txs]
    return PaginatedResponse.create(items, total, pagination.page, pagination.per_page)


@router.get("/streak/my", response_model=StreakOut)
async def my_streak(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    settings = await get_club_settings(db)
    multiplier = await get_streak_multiplier(db, current_user)
    next_tier = None
    if current_user.streak_days < settings.streak_tier1_days:
        next_tier = settings.streak_tier1_days

    return StreakOut(
        streak_days=current_user.streak_days,
        multiplier=multiplier,
        next_tier_at=next_tier,
        streak_last_date=str(current_user.streak_last_date) if current_user.streak_last_date else None,
    )
