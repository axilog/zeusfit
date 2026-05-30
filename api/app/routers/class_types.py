import uuid

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import get_current_user, require_role
from app.core.enums import UserRole
from app.models.user import User
from app.schemas.class_type import ClassTypeCreate, ClassTypeOut, ClassTypeUpdate
from app.schemas.common import MessageResponse
from app.services import class_type as ct_service

router = APIRouter()


@router.get("", response_model=list[ClassTypeOut])
async def list_class_types(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    types = await ct_service.list_class_types(db)
    return [ClassTypeOut.model_validate(t) for t in types]


@router.post("", response_model=ClassTypeOut, status_code=201)
async def create_class_type(
    data: ClassTypeCreate,
    current_user: User = Depends(require_role(UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    ct = await ct_service.create_class_type(db, data.model_dump())
    return ClassTypeOut.model_validate(ct)


@router.patch("/{ct_id}", response_model=ClassTypeOut)
async def update_class_type(
    ct_id: uuid.UUID,
    data: ClassTypeUpdate,
    current_user: User = Depends(require_role(UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    ct = await ct_service.update_class_type(db, ct_id, data.model_dump(exclude_unset=True))
    return ClassTypeOut.model_validate(ct)


@router.delete("/{ct_id}", response_model=MessageResponse)
async def delete_class_type(
    ct_id: uuid.UUID,
    current_user: User = Depends(require_role(UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    await ct_service.delete_class_type(db, ct_id)
    return MessageResponse(message="Class type deleted")
