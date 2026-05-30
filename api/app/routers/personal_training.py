import uuid

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import PaginationParams, get_current_user, require_role
from app.core.enums import UserRole
from app.core.exceptions import AppException, ErrorCode
from app.models.user import User
from app.schemas.common import PaginatedResponse
from app.schemas.personal_training import (
    PTPackageOut, PTPackagePurchaseIn, PTSessionCreate, PTSessionOut,
)
from app.services import personal_training as pt_service

router = APIRouter()


@router.get("/packages/my", response_model=list[PTPackageOut])
async def my_packages(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    packages = await pt_service.list_user_packages(db, current_user.id)
    return [PTPackageOut.model_validate(p) for p in packages]


@router.get("/packages", response_model=PaginatedResponse[PTPackageOut])
async def list_packages(
    pagination: PaginationParams = Depends(),
    current_user: User = Depends(require_role(UserRole.ADMIN, UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    packages, total = await pt_service.list_all_packages(db, pagination.page, pagination.per_page)
    items = [PTPackageOut.model_validate(p) for p in packages]
    return PaginatedResponse.create(items, total, pagination.page, pagination.per_page)


@router.get("/packages/{package_id}", response_model=PTPackageOut)
async def get_package(
    package_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    pkg = await pt_service.get_package(db, package_id)
    if not pkg:
        raise AppException(404, ErrorCode.NOT_FOUND, "Package not found")
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPERADMIN) and pkg.user_id != current_user.id:
        raise AppException(404, ErrorCode.NOT_FOUND, "Package not found")
    return PTPackageOut.model_validate(pkg)


@router.post("/packages/purchase", response_model=PTPackageOut, status_code=201)
async def purchase_package(
    data: PTPackagePurchaseIn,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    target_user_id = data.user_id or current_user.id
    if data.user_id and current_user.role not in (UserRole.ADMIN, UserRole.SUPERADMIN):
        raise AppException(403, ErrorCode.FORBIDDEN, "Only admin can purchase for another user")
    pkg = await pt_service.purchase_package(db, target_user_id, data.size, data.bonus_amount, current_user)
    return PTPackageOut.model_validate(pkg)


@router.get("/sessions/my", response_model=PaginatedResponse[PTSessionOut])
async def my_sessions(
    pagination: PaginationParams = Depends(),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    sessions, total = await pt_service.list_user_sessions(db, current_user.id, pagination.page, pagination.per_page)
    items = [PTSessionOut(**s) for s in sessions]
    return PaginatedResponse.create(items, total, pagination.page, pagination.per_page)


@router.get("/sessions", response_model=PaginatedResponse[PTSessionOut])
async def list_sessions(
    pagination: PaginationParams = Depends(),
    current_user: User = Depends(require_role(UserRole.ADMIN, UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    sessions, total = await pt_service.list_all_sessions(db, pagination.page, pagination.per_page)
    items = [PTSessionOut.model_validate(s) for s in sessions]
    return PaginatedResponse.create(items, total, pagination.page, pagination.per_page)


@router.post("/sessions", response_model=PTSessionOut, status_code=201)
async def create_session(
    data: PTSessionCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    session = await pt_service.create_session(db, data.model_dump(), current_user)
    return PTSessionOut.model_validate(session)


@router.delete("/sessions/{session_id}", response_model=PTSessionOut)
async def cancel_session(
    session_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    session = await pt_service.cancel_session(db, session_id, current_user.id)
    return PTSessionOut.model_validate(session)


@router.post("/sessions/{session_id}/excuse", response_model=PTSessionOut)
async def excuse_session(
    session_id: uuid.UUID,
    reason: str = "Excused by admin",
    current_user: User = Depends(require_role(UserRole.ADMIN, UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    session = await pt_service.excuse_session(db, session_id, reason, current_user)
    return PTSessionOut.model_validate(session)
