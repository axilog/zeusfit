import uuid
from datetime import date

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import PaginationParams, require_role
from app.core.enums import PaymentType, UserRole
from app.models.user import User
from app.schemas.balance import PaymentOut
from app.schemas.common import PaginatedResponse
from app.schemas.finance import RevenueOut, SalaryCalculateIn
from app.schemas.trainer import SalaryOut
from app.services import finance as finance_service
from app.services import trainer as trainer_service

router = APIRouter()


@router.get("/revenue", response_model=RevenueOut)
async def get_revenue(
    period_start: date = Query(...),
    period_end: date = Query(...),
    current_user: User = Depends(require_role(UserRole.ADMIN, UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    data = await finance_service.get_revenue(db, period_start, period_end)
    return RevenueOut(**data)


@router.get("/payments", response_model=PaginatedResponse[PaymentOut])
async def list_payments(
    pagination: PaginationParams = Depends(),
    payment_type: PaymentType | None = None,
    current_user: User = Depends(require_role(UserRole.ADMIN, UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    payments, total = await finance_service.list_payments(db, pagination.page, pagination.per_page, payment_type)
    items = [PaymentOut.model_validate(p) for p in payments]
    return PaginatedResponse.create(items, total, pagination.page, pagination.per_page)


@router.post("/salary/calculate", response_model=SalaryOut, status_code=201)
async def calculate_salary(
    data: SalaryCalculateIn,
    current_user: User = Depends(require_role(UserRole.ADMIN, UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    salary = await trainer_service.calculate_salary(
        db, uuid.UUID(data.trainer_id), data.year, data.month, current_user,
    )
    return SalaryOut.model_validate(salary)


@router.post("/salary/{salary_id}/mark-paid", response_model=SalaryOut)
async def mark_salary_paid(
    salary_id: uuid.UUID,
    current_user: User = Depends(require_role(UserRole.ADMIN, UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    salary = await trainer_service.mark_salary_paid(db, salary_id, current_user)
    return SalaryOut.model_validate(salary)


@router.get("/salaries", response_model=PaginatedResponse[SalaryOut])
async def list_salaries(
    pagination: PaginationParams = Depends(),
    current_user: User = Depends(require_role(UserRole.ADMIN, UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    salaries, total = await trainer_service.list_all_salaries(db, pagination.page, pagination.per_page)
    items = [SalaryOut.model_validate(s) for s in salaries]
    return PaginatedResponse.create(items, total, pagination.page, pagination.per_page)
