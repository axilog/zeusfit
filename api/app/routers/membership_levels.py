import uuid

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import get_current_user, require_role
from app.core.enums import UserRole
from app.models.user import User
from app.schemas.common import MessageResponse
from app.schemas.membership_level import MembershipLevelCreate, MembershipLevelOut, MembershipLevelUpdate
from app.services import membership_config as config_service

router = APIRouter()


@router.get("", response_model=list[MembershipLevelOut])
async def list_levels(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    levels = await config_service.list_levels(db)
    return [MembershipLevelOut.model_validate(l) for l in levels]


@router.post("", response_model=MembershipLevelOut, status_code=201)
async def create_level(
    data: MembershipLevelCreate,
    current_user: User = Depends(require_role(UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    level = await config_service.create_level(db, data.model_dump())
    return MembershipLevelOut.model_validate(level)


@router.patch("/{level_id}", response_model=MembershipLevelOut)
async def update_level(
    level_id: uuid.UUID,
    data: MembershipLevelUpdate,
    current_user: User = Depends(require_role(UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    level = await config_service.update_level(db, level_id, data.model_dump(exclude_unset=True))
    return MembershipLevelOut.model_validate(level)


@router.delete("/{level_id}", response_model=MessageResponse)
async def delete_level(
    level_id: uuid.UUID,
    current_user: User = Depends(require_role(UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    await config_service.delete_level(db, level_id)
    return MessageResponse(message="Level deleted")
