import uuid

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import PaginationParams, get_current_user, require_role
from app.core.enums import UserRole
from app.core.exceptions import AppException, ErrorCode
from app.models.user import User
from app.schemas.balance import BalanceOut, PaymentOut, TopUpIn, TopUpSelfIn
from app.schemas.common import PaginatedResponse
from app.services import balance as balance_service

router = APIRouter()


@router.get("/my", response_model=BalanceOut)
async def get_my_balance(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    data = await balance_service.get_balance(db, current_user.id)
    return BalanceOut(**data)


@router.post("/top-up", response_model=PaymentOut, status_code=201)
async def admin_top_up(
    data: TopUpIn,
    current_user: User = Depends(require_role(UserRole.ADMIN, UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    payment = await balance_service.top_up(db, data.user_id, data.amount, current_user.id)
    return PaymentOut.model_validate(payment)


@router.post("/top-up/self", response_model=PaymentOut, status_code=201)
async def self_top_up(
    data: TopUpSelfIn,
    current_user: User = Depends(require_role(UserRole.ADMIN, UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    payment = await balance_service.top_up(db, current_user.id, data.amount)
    return PaymentOut.model_validate(payment)


@router.get("/history/my", response_model=PaginatedResponse[PaymentOut])
async def my_payment_history(
    pagination: PaginationParams = Depends(),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    payments, total = await balance_service.get_payment_history(db, current_user.id, pagination.page, pagination.per_page)
    items = [PaymentOut.model_validate(p) for p in payments]
    return PaginatedResponse.create(items, total, pagination.page, pagination.per_page)


@router.get("/{user_id}", response_model=BalanceOut)
async def get_user_balance(
    user_id: uuid.UUID,
    current_user: User = Depends(require_role(UserRole.ADMIN, UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    data = await balance_service.get_balance(db, user_id)
    return BalanceOut(**data)


@router.get("/history/{user_id}", response_model=PaginatedResponse[PaymentOut])
async def user_payment_history(
    user_id: uuid.UUID,
    pagination: PaginationParams = Depends(),
    current_user: User = Depends(require_role(UserRole.ADMIN, UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    payments, total = await balance_service.get_payment_history(db, user_id, pagination.page, pagination.per_page)
    items = [PaymentOut.model_validate(p) for p in payments]
    return PaginatedResponse.create(items, total, pagination.page, pagination.per_page)
