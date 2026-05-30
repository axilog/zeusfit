from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import require_role
from app.core.enums import UserRole
from app.models.user import User
from app.schemas.settings import ClubSettingsOut, ClubSettingsUpdate
from app.services import settings as settings_service
from app.services.audit import log_action

router = APIRouter()


@router.get("", response_model=ClubSettingsOut)
async def get_settings(
    current_user: User = Depends(require_role(UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    cs = await settings_service.get_club_settings(db)
    return ClubSettingsOut.model_validate(cs)


@router.patch("", response_model=ClubSettingsOut)
async def update_settings(
    data: ClubSettingsUpdate,
    current_user: User = Depends(require_role(UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    update_data = data.model_dump(exclude_unset=True)
    cs = await settings_service.update_club_settings(db, update_data)
    await log_action(db, current_user.id, "update_settings", "club_settings", details=update_data)
    return ClubSettingsOut.model_validate(cs)
