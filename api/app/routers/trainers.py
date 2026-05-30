import uuid
from datetime import date

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import get_current_user, require_role
from app.core.enums import UserRole, UserStatus
from app.core.exceptions import AppException, ErrorCode
from app.models.user import User
from app.schemas.common import PaginatedResponse
from app.schemas.trainer import SalaryOut, TrainerClientOut, TrainerPublicOut, TrainerStatsOut
from app.services import trainer as trainer_service

router = APIRouter()


@router.get("", response_model=list[TrainerPublicOut])
async def list_trainers(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(User).where(
            User.role == UserRole.TRAINER,
            User.status == UserStatus.ACTIVE,
            User.deleted_at.is_(None),
        ).order_by(User.first_name)
    )
    trainers = result.scalars().all()
    return [TrainerPublicOut.from_user(t) for t in trainers]


@router.get("/me/schedule")
async def my_schedule(
    date_from: date | None = None,
    date_to: date | None = None,
    current_user: User = Depends(require_role(UserRole.TRAINER)),
    db: AsyncSession = Depends(get_db),
):
    return await trainer_service.get_trainer_schedule(db, current_user.id, date_from, date_to)


@router.get("/me/clients", response_model=list[TrainerClientOut])
async def my_clients(
    current_user: User = Depends(require_role(UserRole.TRAINER)),
    db: AsyncSession = Depends(get_db),
):
    clients = await trainer_service.get_trainer_clients(db, current_user.id)
    return [TrainerClientOut(**c) for c in clients]


@router.get("/me/stats", response_model=TrainerStatsOut)
async def my_stats(
    current_user: User = Depends(require_role(UserRole.TRAINER)),
    db: AsyncSession = Depends(get_db),
):
    stats = await trainer_service.get_trainer_stats(db, current_user.id)
    return TrainerStatsOut(**stats)


@router.get("/me/salary", response_model=list[SalaryOut])
async def my_salary(
    current_user: User = Depends(require_role(UserRole.TRAINER)),
    db: AsyncSession = Depends(get_db),
):
    salaries = await trainer_service.get_trainer_salary(db, current_user.id)
    return [SalaryOut.model_validate(s) for s in salaries]


@router.get("/{trainer_id}", response_model=TrainerPublicOut)
async def get_trainer(
    trainer_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(User).where(
            User.id == trainer_id,
            User.role == UserRole.TRAINER,
            User.deleted_at.is_(None),
        )
    )
    trainer = result.scalar_one_or_none()
    if not trainer:
        raise AppException(404, ErrorCode.NOT_FOUND, "Trainer not found")
    return TrainerPublicOut.from_user(trainer)


@router.get("/{trainer_id}/schedule")
async def trainer_schedule(
    trainer_id: uuid.UUID,
    date_from: date | None = None,
    date_to: date | None = None,
    current_user: User = Depends(require_role(UserRole.ADMIN, UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    return await trainer_service.get_trainer_schedule(db, trainer_id, date_from, date_to)
