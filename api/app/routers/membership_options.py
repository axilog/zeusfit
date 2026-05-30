from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.models.user import User
from app.schemas.membership_option import MembershipOptionOut
from app.services import membership_config as config_service

router = APIRouter()


@router.get("", response_model=list[MembershipOptionOut])
async def list_options(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    options = await config_service.list_options(db)
    return [MembershipOptionOut(**o) for o in options]
