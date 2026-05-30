import uuid

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import get_current_user, require_role
from app.core.enums import UserRole
from app.models.user import User
from app.schemas.base_price import BasePriceCreate, BasePriceOut, BasePriceUpdate
from app.schemas.common import MessageResponse
from app.services import membership_config as config_service

router = APIRouter()


@router.get("", response_model=list[BasePriceOut])
async def list_base_prices(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    rows = await config_service.list_base_prices(db)
    return [BasePriceOut.from_model(bp, level, window) for bp, level, window in rows]


@router.post("", response_model=BasePriceOut, status_code=201)
async def create_base_price(
    data: BasePriceCreate,
    current_user: User = Depends(require_role(UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    bp = await config_service.create_base_price(db, data.model_dump())
    return BasePriceOut.model_validate(bp)


@router.patch("/{bp_id}", response_model=BasePriceOut)
async def update_base_price(
    bp_id: uuid.UUID,
    data: BasePriceUpdate,
    current_user: User = Depends(require_role(UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    bp = await config_service.update_base_price(db, bp_id, data.price)
    return BasePriceOut.model_validate(bp)


@router.delete("/{bp_id}", response_model=MessageResponse)
async def delete_base_price(
    bp_id: uuid.UUID,
    current_user: User = Depends(require_role(UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    await config_service.delete_base_price(db, bp_id)
    return MessageResponse(message="Base price deleted")
