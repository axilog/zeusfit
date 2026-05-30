import uuid

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import get_current_user, require_role
from app.core.enums import UserRole
from app.models.user import User
from app.schemas.common import MessageResponse
from app.schemas.time_window import TimeWindowCreate, TimeWindowOut, TimeWindowUpdate
from app.services import membership_config as config_service

router = APIRouter()


@router.get("", response_model=list[TimeWindowOut])
async def list_windows(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    windows = await config_service.list_windows(db)
    return [TimeWindowOut.model_validate(w) for w in windows]


@router.post("", response_model=TimeWindowOut, status_code=201)
async def create_window(
    data: TimeWindowCreate,
    current_user: User = Depends(require_role(UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    window = await config_service.create_window(db, data.model_dump())
    return TimeWindowOut.model_validate(window)


@router.patch("/{window_id}", response_model=TimeWindowOut)
async def update_window(
    window_id: uuid.UUID,
    data: TimeWindowUpdate,
    current_user: User = Depends(require_role(UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    window = await config_service.update_window(db, window_id, data.model_dump(exclude_unset=True))
    return TimeWindowOut.model_validate(window)


@router.delete("/{window_id}", response_model=MessageResponse)
async def delete_window(
    window_id: uuid.UUID,
    current_user: User = Depends(require_role(UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    await config_service.delete_window(db, window_id)
    return MessageResponse(message="Window deleted")
