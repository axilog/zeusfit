import uuid

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import PaginationParams, get_current_user, require_role
from app.core.enums import MembershipStatus, UserRole
from app.core.exceptions import AppException, ErrorCode
from app.models.membership_level import MembershipLevel
from app.models.membership_duration import MembershipDuration
from app.models.time_window import TimeWindow
from app.models.user import User
from app.schemas.common import PaginatedResponse
from app.schemas.membership import (
    MembershipCancelPreviewOut, MembershipExtendIn, MembershipFreezeIn,
    MembershipOut, MembershipPurchaseIn,
)
from app.services import membership as membership_service

router = APIRouter()


async def _enrich(db, m):
    lr = await db.execute(select(MembershipLevel).where(MembershipLevel.id == m.level_id))
    level = lr.scalar_one_or_none()
    wr = await db.execute(select(TimeWindow).where(TimeWindow.id == m.window_id))
    window = wr.scalar_one_or_none()
    dr = await db.execute(select(MembershipDuration).where(MembershipDuration.id == m.duration_id))
    duration = dr.scalar_one_or_none()
    return MembershipOut.from_model(m, level, window, duration)


@router.get("/my", response_model=MembershipOut | None)
async def get_my_membership(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    m = await membership_service.get_user_membership(db, current_user.id)
    if not m:
        return None
    return await _enrich(db, m)


@router.get("", response_model=PaginatedResponse[MembershipOut])
async def list_memberships(
    pagination: PaginationParams = Depends(),
    status: MembershipStatus | None = None,
    current_user: User = Depends(require_role(UserRole.ADMIN, UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    memberships, total = await membership_service.list_memberships(db, pagination.page, pagination.per_page, status)
    items = []
    for m in memberships:
        items.append(await _enrich(db, m))
    return PaginatedResponse.create(items, total, pagination.page, pagination.per_page)


@router.get("/user/{user_id}", response_model=MembershipOut | None)
async def get_user_membership(
    user_id: uuid.UUID,
    current_user: User = Depends(require_role(UserRole.ADMIN, UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    m = await membership_service.get_user_membership(db, user_id)
    if not m:
        return None
    return await _enrich(db, m)


@router.get("/{membership_id}", response_model=MembershipOut)
async def get_membership(
    membership_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    m = await membership_service.get_membership_by_id(db, membership_id)
    if not m:
        raise AppException(404, ErrorCode.NOT_FOUND, "Membership not found")
    if current_user.role in (UserRole.ADMIN, UserRole.SUPERADMIN) or m.user_id == current_user.id:
        return await _enrich(db, m)
    raise AppException(404, ErrorCode.NOT_FOUND, "Membership not found")


@router.post("/purchase", response_model=MembershipOut, status_code=201)
async def purchase_membership(
    data: MembershipPurchaseIn,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if data.user_id and current_user.role not in (UserRole.ADMIN, UserRole.SUPERADMIN):
        raise AppException(403, ErrorCode.FORBIDDEN, "Only admin can purchase for another user")
    m = await membership_service.purchase_membership(db, data.model_dump(), current_user)
    return await _enrich(db, m)


@router.post("/{membership_id}/freeze", response_model=dict)
async def freeze_membership(
    membership_id: uuid.UUID,
    data: MembershipFreezeIn,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    m = await membership_service.get_membership_by_id(db, membership_id)
    if not m:
        raise AppException(404, ErrorCode.NOT_FOUND, "Membership not found")
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPERADMIN) and m.user_id != current_user.id:
        raise AppException(404, ErrorCode.NOT_FOUND, "Membership not found")
    freeze = await membership_service.freeze_membership(db, membership_id, data.days, current_user)
    return {"message": "Membership frozen", "freeze_id": str(freeze.id), "end_date": str(freeze.end_date)}


@router.post("/{membership_id}/unfreeze", response_model=MembershipOut)
async def unfreeze_membership(
    membership_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    m = await membership_service.get_membership_by_id(db, membership_id)
    if not m:
        raise AppException(404, ErrorCode.NOT_FOUND, "Membership not found")
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPERADMIN) and m.user_id != current_user.id:
        raise AppException(404, ErrorCode.NOT_FOUND, "Membership not found")
    updated = await membership_service.unfreeze_membership(db, membership_id, current_user)
    return await _enrich(db, updated)


@router.get("/{membership_id}/cancel-preview", response_model=MembershipCancelPreviewOut)
async def cancel_preview(
    membership_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    m = await membership_service.get_membership_by_id(db, membership_id)
    if not m:
        raise AppException(404, ErrorCode.NOT_FOUND, "Membership not found")
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPERADMIN) and m.user_id != current_user.id:
        raise AppException(404, ErrorCode.NOT_FOUND, "Membership not found")
    preview = await membership_service.cancel_preview(db, membership_id)
    return MembershipCancelPreviewOut(**preview)


@router.post("/{membership_id}/cancel", response_model=MembershipCancelPreviewOut)
async def cancel_membership(
    membership_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    m = await membership_service.get_membership_by_id(db, membership_id)
    if not m:
        raise AppException(404, ErrorCode.NOT_FOUND, "Membership not found")
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPERADMIN) and m.user_id != current_user.id:
        raise AppException(404, ErrorCode.NOT_FOUND, "Membership not found")
    result = await membership_service.cancel_membership(db, membership_id, current_user)
    return MembershipCancelPreviewOut(**result)


@router.post("/{membership_id}/extend", response_model=MembershipOut)
async def extend_membership(
    membership_id: uuid.UUID,
    data: MembershipExtendIn,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    m = await membership_service.get_membership_by_id(db, membership_id)
    if not m:
        raise AppException(404, ErrorCode.NOT_FOUND, "Membership not found")
    if current_user.role not in (UserRole.ADMIN, UserRole.SUPERADMIN) and m.user_id != current_user.id:
        raise AppException(404, ErrorCode.NOT_FOUND, "Membership not found")
    updated = await membership_service.extend_membership(db, membership_id, data.days, data.bonus_amount, current_user)
    return await _enrich(db, updated)
