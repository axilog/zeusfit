import uuid

from fastapi import APIRouter, Depends, Query, UploadFile, File
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import PaginationParams, get_current_user, require_role
from app.core.enums import UserRole, UserStatus
from app.core.exceptions import AppException, ErrorCode
from app.models.user import User
from app.schemas.common import MessageResponse, PaginatedResponse
from app.schemas.user import (
    PrivacySettingsIn, ReferralOut, UserAdminCreate, UserAdminUpdate,
    UserOut, UserSelfUpdate,
)
from app.services import user as user_service
from app.services import avatar as avatar_service

router = APIRouter()


@router.get("/me", response_model=UserOut)
async def get_me(current_user: User = Depends(get_current_user)):
    return UserOut.model_validate(current_user)


@router.patch("/me", response_model=UserOut)
async def update_me(
    data: UserSelfUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    updated = await user_service.update_user_self(db, current_user, data.model_dump(exclude_unset=True))
    return UserOut.model_validate(updated)


@router.patch("/me/privacy", response_model=UserOut)
async def update_privacy(
    data: PrivacySettingsIn,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    updated = await user_service.update_privacy(db, current_user, data.model_dump(exclude_unset=True))
    return UserOut.model_validate(updated)


@router.post("/me/avatar")
async def upload_avatar(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    photo_url = await avatar_service.upload_avatar(db, current_user, file)
    return {"photo_url": photo_url}


@router.get("/me/referral", response_model=ReferralOut)
async def get_referral(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    info = await user_service.get_referral_info(db, current_user)
    return ReferralOut(**info)


@router.post("/{user_id}/avatar")
async def upload_user_avatar(
    user_id: uuid.UUID,
    file: UploadFile = File(...),
    current_user: User = Depends(require_role(UserRole.ADMIN, UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    user = await user_service.get_user_by_id(db, user_id)
    if not user:
        raise AppException(404, ErrorCode.NOT_FOUND, "User not found")
    photo_url = await avatar_service.upload_avatar(db, user, file)
    return {"photo_url": photo_url}


@router.get("", response_model=PaginatedResponse[UserOut])
async def list_users(
    pagination: PaginationParams = Depends(),
    role: UserRole | None = None,
    status: UserStatus | None = None,
    search: str | None = None,
    current_user: User = Depends(require_role(UserRole.ADMIN, UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    users, total = await user_service.list_users(db, pagination.page, pagination.per_page, role, status, search)
    items = [UserOut.model_validate(u) for u in users]
    return PaginatedResponse.create(items, total, pagination.page, pagination.per_page)


@router.get("/{user_id}", response_model=UserOut)
async def get_user(
    user_id: uuid.UUID,
    current_user: User = Depends(require_role(UserRole.ADMIN, UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    user = await user_service.get_user_by_id(db, user_id)
    if not user:
        raise AppException(404, ErrorCode.NOT_FOUND, "User not found")
    return UserOut.model_validate(user)


@router.post("", response_model=UserOut, status_code=201)
async def create_user(
    data: UserAdminCreate,
    current_user: User = Depends(require_role(UserRole.ADMIN, UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    user = await user_service.create_user_by_admin(db, data.model_dump(), current_user)
    return UserOut.model_validate(user)


@router.patch("/{user_id}", response_model=UserOut)
async def update_user(
    user_id: uuid.UUID,
    data: UserAdminUpdate,
    current_user: User = Depends(require_role(UserRole.ADMIN, UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    user = await user_service.update_user_by_admin(db, user_id, data.model_dump(exclude_unset=True), current_user)
    return UserOut.model_validate(user)


@router.delete("/{user_id}", response_model=MessageResponse)
async def delete_user(
    user_id: uuid.UUID,
    current_user: User = Depends(require_role(UserRole.ADMIN, UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    await user_service.soft_delete_user(db, user_id, current_user)
    return MessageResponse(message="User deleted")


@router.post("/{user_id}/block", response_model=UserOut)
async def block_user(
    user_id: uuid.UUID,
    current_user: User = Depends(require_role(UserRole.ADMIN, UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    user = await user_service.block_user(db, user_id, current_user)
    return UserOut.model_validate(user)


@router.post("/{user_id}/unblock", response_model=UserOut)
async def unblock_user(
    user_id: uuid.UUID,
    current_user: User = Depends(require_role(UserRole.ADMIN, UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    user = await user_service.unblock_user(db, user_id, current_user)
    return UserOut.model_validate(user)
