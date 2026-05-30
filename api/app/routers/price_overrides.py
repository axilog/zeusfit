import uuid

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import get_current_user, require_role
from app.core.enums import UserRole
from app.models.user import User
from app.schemas.common import MessageResponse
from app.schemas.price_override import PriceOverrideCreate, PriceOverrideOut, PriceOverrideUpdate
from app.services import membership_config as config_service

router = APIRouter()


@router.get("", response_model=list[PriceOverrideOut])
async def list_overrides(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    rows = await config_service.list_overrides(db)
    return [
        PriceOverrideOut(
            id=po.id,
            level_id=po.level_id,
            window_id=po.window_id,
            duration_id=po.duration_id,
            custom_price=po.custom_price,
            is_featured=po.is_featured,
            is_active=po.is_active,
            sort_order=po.sort_order,
            name=po.name,
            description=po.description,
            level_name=level.name,
            window_name=window.name,
            duration_name=duration.name,
            created_at=po.created_at,
            updated_at=po.updated_at,
        )
        for po, level, window, duration in rows
    ]


@router.get("/{override_id}", response_model=PriceOverrideOut)
async def get_override(
    override_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    po, level, window, duration = await config_service.get_override(db, override_id)
    return PriceOverrideOut(
        id=po.id,
        level_id=po.level_id,
        window_id=po.window_id,
        duration_id=po.duration_id,
        custom_price=po.custom_price,
        is_featured=po.is_featured,
        is_active=po.is_active,
        sort_order=po.sort_order,
        name=po.name,
        description=po.description,
        level_name=level.name,
        window_name=window.name,
        duration_name=duration.name,
        created_at=po.created_at,
        updated_at=po.updated_at,
    )


@router.post("", response_model=PriceOverrideOut, status_code=201)
async def create_override(
    data: PriceOverrideCreate,
    current_user: User = Depends(require_role(UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    po = await config_service.create_override(db, data.model_dump())
    return PriceOverrideOut.model_validate(po)


@router.patch("/{override_id}", response_model=PriceOverrideOut)
async def update_override(
    override_id: uuid.UUID,
    data: PriceOverrideUpdate,
    current_user: User = Depends(require_role(UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    po = await config_service.update_override(db, override_id, data.model_dump(exclude_unset=True))
    return PriceOverrideOut.model_validate(po)


@router.delete("/{override_id}", response_model=MessageResponse)
async def delete_override(
    override_id: uuid.UUID,
    current_user: User = Depends(require_role(UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    await config_service.delete_override(db, override_id)
    return MessageResponse(message="Price override deleted")
