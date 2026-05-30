import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import PaginationParams, get_current_user, require_role
from app.core.enums import UserRole
from app.models.user import User
from app.schemas.check_in import CheckInCreate, CheckInOut, ScanCreate, ScanResultOut
from app.schemas.common import PaginatedResponse
from app.services import check_in as checkin_service

router = APIRouter()


@router.post("", response_model=CheckInOut, status_code=201)
async def check_in(
    data: CheckInCreate,
    current_user: User = Depends(require_role(UserRole.ADMIN, UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    ci = await checkin_service.perform_check_in(db, data.user_id, current_user.id)
    return CheckInOut.model_validate(ci)


@router.post("/scan", response_model=ScanResultOut)
async def scan(
    data: ScanCreate,
    current_user: User = Depends(require_role(UserRole.TRAINER)),
    db: AsyncSession = Depends(get_db),
):
    result = await checkin_service.trainer_scan(db, current_user.id, data.user_id, data.class_id)
    return ScanResultOut(**result)


@router.get("/today", response_model=list[CheckInOut])
async def today_check_ins(
    current_user: User = Depends(require_role(UserRole.ADMIN, UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    items = await checkin_service.get_today_check_ins(db)
    return [CheckInOut(**item) for item in items]


@router.get("/history", response_model=PaginatedResponse[CheckInOut])
async def check_in_history(
    pagination: PaginationParams = Depends(),
    user_id: uuid.UUID | None = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    target_id = user_id if user_id and current_user.role in (UserRole.ADMIN, UserRole.SUPERADMIN) else current_user.id
    check_ins, total = await checkin_service.get_check_in_history(db, target_id, pagination.page, pagination.per_page)
    items = [CheckInOut.model_validate(ci) for ci in check_ins]
    return PaginatedResponse.create(items, total, pagination.page, pagination.per_page)
