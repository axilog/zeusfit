import uuid
from datetime import date

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import PaginationParams, get_current_user, require_role
from app.core.enums import ClassStatus, UserRole
from app.core.exceptions import AppException, ErrorCode
from app.models.user import User
from app.schemas.class_ import ClassCreate, ClassOut, ClassUpdate
from app.schemas.common import MessageResponse, PaginatedResponse
from app.services import class_ as class_service
from app.services.booking import get_available_classes_for_user

router = APIRouter()


@router.get("", response_model=PaginatedResponse[ClassOut])
async def list_classes(
    pagination: PaginationParams = Depends(),
    date_from: date | None = None,
    date_to: date | None = None,
    time_from: str | None = None,
    time_to: str | None = None,
    class_type_id: uuid.UUID | None = None,
    trainer_id: uuid.UUID | None = None,
    status: ClassStatus | None = None,
    has_available_spots: bool | None = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    classes, total = await class_service.list_classes(
        db, pagination.page, pagination.per_page,
        date_from, date_to, time_from, time_to,
        class_type_id, trainer_id, status, has_available_spots,
    )
    items = [
        ClassOut.from_model(c["class"], c["class_type"], c["trainer"], c["booked_count"])
        for c in classes
    ]
    return PaginatedResponse.create(items, total, pagination.page, pagination.per_page)


@router.get("/my-available", response_model=PaginatedResponse[ClassOut])
async def my_available_classes(
    pagination: PaginationParams = Depends(),
    date_from: date | None = None,
    date_to: date | None = None,
    class_type_id: uuid.UUID | None = None,
    trainer_id: uuid.UUID | None = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    classes, total = await get_available_classes_for_user(
        db, current_user, pagination.page, pagination.per_page,
        date_from, date_to, class_type_id, trainer_id,
    )
    items = [
        ClassOut.from_model(c["class"], c["class_type"], c["trainer"], c["booked_count"])
        for c in classes
    ]
    return PaginatedResponse.create(items, total, pagination.page, pagination.per_page)


@router.get("/{class_id}", response_model=ClassOut)
async def get_class(
    class_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    detail = await class_service.get_class_detail(db, class_id)
    return ClassOut.from_model(detail["class"], detail["class_type"], detail["trainer"], detail["booked_count"])


@router.post("", response_model=ClassOut, status_code=201)
async def create_class(
    data: ClassCreate,
    current_user: User = Depends(require_role(UserRole.ADMIN, UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    cls = await class_service.create_class(db, data.model_dump(), current_user)
    detail = await class_service.get_class_detail(db, cls.id)
    return ClassOut.from_model(detail["class"], detail["class_type"], detail["trainer"], detail["booked_count"])


@router.patch("/{class_id}", response_model=ClassOut)
async def update_class(
    class_id: uuid.UUID,
    data: ClassUpdate,
    current_user: User = Depends(require_role(UserRole.ADMIN, UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    await class_service.update_class(db, class_id, data.model_dump(exclude_unset=True), current_user)
    detail = await class_service.get_class_detail(db, class_id)
    return ClassOut.from_model(detail["class"], detail["class_type"], detail["trainer"], detail["booked_count"])


@router.delete("/{class_id}", response_model=MessageResponse)
async def delete_class(
    class_id: uuid.UUID,
    current_user: User = Depends(require_role(UserRole.ADMIN, UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    await class_service.delete_class(db, class_id, current_user)
    return MessageResponse(message="Class deleted")


@router.get("/{class_id}/participants", response_model=list[dict])
async def get_participants(
    class_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    if current_user.role in (UserRole.ADMIN, UserRole.SUPERADMIN):
        pass
    elif current_user.role == UserRole.TRAINER:
        detail = await class_service.get_class_detail(db, class_id)
        if detail["class"].trainer_id != current_user.id:
            raise AppException(403, ErrorCode.FORBIDDEN, "Not your class")
    else:
        raise AppException(403, ErrorCode.FORBIDDEN, "Insufficient permissions")
    return await class_service.get_participants(db, class_id)
