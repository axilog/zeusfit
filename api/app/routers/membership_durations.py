import uuid

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import get_current_user, require_role
from app.core.enums import UserRole
from app.models.user import User
from app.schemas.common import MessageResponse
from app.schemas.membership_duration import MembershipDurationCreate, MembershipDurationOut, MembershipDurationUpdate
from app.services import membership_config as config_service

router = APIRouter()


@router.get("", response_model=list[MembershipDurationOut])
async def list_durations(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    durations = await config_service.list_durations(db)
    return [MembershipDurationOut.model_validate(d) for d in durations]


@router.post("", response_model=MembershipDurationOut, status_code=201)
async def create_duration(
    data: MembershipDurationCreate,
    current_user: User = Depends(require_role(UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    duration = await config_service.create_duration(db, data.model_dump())
    return MembershipDurationOut.model_validate(duration)


@router.patch("/{duration_id}", response_model=MembershipDurationOut)
async def update_duration(
    duration_id: uuid.UUID,
    data: MembershipDurationUpdate,
    current_user: User = Depends(require_role(UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    duration = await config_service.update_duration(db, duration_id, data.model_dump(exclude_unset=True))
    return MembershipDurationOut.model_validate(duration)


@router.delete("/{duration_id}", response_model=MessageResponse)
async def delete_duration(
    duration_id: uuid.UUID,
    current_user: User = Depends(require_role(UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    await config_service.delete_duration(db, duration_id)
    return MessageResponse(message="Duration deleted")
