"""Публичные эндпоинты для лендинга (без auth)."""
import uuid

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.schemas.membership_level import MembershipLevelOut
from app.schemas.membership_duration import MembershipDurationOut
from app.services import membership_config as config_service
from app.models.base_price import BasePrice

router = APIRouter(prefix="/api/public", tags=["Public (Landing)"])


@router.get("/membership-levels", response_model=list[MembershipLevelOut])
async def public_levels(
    db: AsyncSession = Depends(get_db),
):
    levels = await config_service.list_levels(db)
    return [MembershipLevelOut.model_validate(l) for l in levels if l.is_active]


@router.get("/time-windows", response_model=list[dict])
async def public_windows(
    db: AsyncSession = Depends(get_db),
):
    windows = await config_service.list_windows(db)
    result = []
    for w in windows:
        if w.is_active:
            st = w.start_time.isoformat() if w.start_time else None
            et = w.end_time.isoformat() if w.end_time else None
            result.append({
                "id": str(w.id),
                "name": w.name,
                "start_time": st,
                "end_time": et,
                "is_full_day": w.is_full_day,
                "is_active": w.is_active,
                "sort_order": w.sort_order,
            })
    return result


@router.get("/membership-durations", response_model=list[MembershipDurationOut])
async def public_durations(
    db: AsyncSession = Depends(get_db),
):
    durations = await config_service.list_durations(db)
    return [MembershipDurationOut.model_validate(d) for d in durations if d.is_active]


@router.get("/base-prices", response_model=list[dict])
async def public_prices(
    db: AsyncSession = Depends(get_db),
):
    from sqlalchemy import select
    from app.models.membership_level import MembershipLevel
    from app.models.time_window import TimeWindow

    result = await db.execute(
        select(BasePrice, MembershipLevel, TimeWindow)
        .join(MembershipLevel, BasePrice.level_id == MembershipLevel.id)
        .join(TimeWindow, BasePrice.window_id == TimeWindow.id)
        .where(
            MembershipLevel.is_active == True,
            TimeWindow.is_active == True,
        )
    )
    items = []
    for bp, level, window in result.all():
        items.append({
            "id": str(bp.id),
            "level_id": str(bp.level_id),
            "window_id": str(bp.window_id),
            "level_name": level.name,
            "window_name": window.name,
            "price": bp.price,
        })
    return items


@router.get("/trainers", response_model=list[dict])
async def public_trainers(
    db: AsyncSession = Depends(get_db),
):
    from sqlalchemy import select
    from app.models.user import User

    result = await db.execute(
        select(User).where(User.role == "trainer", User.deleted_at.is_(None))
    )
    trainers = result.scalars().all()
    return [
        {
            "id": str(t.id),
            "first_name": t.first_name,
            "last_name": t.last_name,
            "photo_url": t.photo_url,
            "bio": t.bio,
            "specializations": t.specializations,
        }
        for t in trainers
    ]


@router.get("/class-types", response_model=list[dict])
async def public_class_types(
    db: AsyncSession = Depends(get_db),
):
    from sqlalchemy import select
    from app.models.class_type import ClassType

    result = await db.execute(select(ClassType).where(ClassType.is_active == True))
    types = result.scalars().all()
    return [
        {
            "id": str(ct.id),
            "name": ct.name,
            "description": ct.description,
            "color": ct.color,
            "icon": ct.icon,
            "is_active": ct.is_active,
        }
        for ct in types
    ]
