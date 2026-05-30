import uuid

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import PaginationParams, get_current_user
from app.models.user import User
from app.schemas.common import MessageResponse, PaginatedResponse
from app.schemas.progress import (
    GoalCreate, GoalOut, GoalUpdate,
    ProgressLogCreate, ProgressLogOut, ProgressLogUpdate,
)
from app.services import progress as progress_service

router = APIRouter()


@router.get("/my", response_model=PaginatedResponse[ProgressLogOut])
async def my_progress(
    pagination: PaginationParams = Depends(),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    logs, total = await progress_service.list_progress(db, current_user.id, pagination.page, pagination.per_page)
    items = [ProgressLogOut.model_validate(l) for l in logs]
    return PaginatedResponse.create(items, total, pagination.page, pagination.per_page)


@router.post("", response_model=ProgressLogOut, status_code=201)
async def create_progress(
    data: ProgressLogCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    log = await progress_service.create_progress(db, current_user.id, data.model_dump())
    return ProgressLogOut.model_validate(log)


@router.patch("/{log_id}", response_model=ProgressLogOut)
async def update_progress(
    log_id: uuid.UUID,
    data: ProgressLogUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    log = await progress_service.update_progress(db, log_id, current_user.id, data.model_dump(exclude_unset=True))
    return ProgressLogOut.model_validate(log)


@router.delete("/{log_id}", response_model=MessageResponse)
async def delete_progress(
    log_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await progress_service.delete_progress(db, log_id, current_user.id)
    return MessageResponse(message="Progress log deleted")
