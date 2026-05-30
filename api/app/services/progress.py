import uuid

from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import AppException, ErrorCode
from app.models.progress_log import ProgressLog
from app.models.goal import Goal


async def list_progress(db: AsyncSession, user_id: uuid.UUID, page: int, per_page: int) -> tuple[list[ProgressLog], int]:
    count_r = await db.execute(
        select(func.count()).select_from(ProgressLog).where(ProgressLog.user_id == user_id)
    )
    total = count_r.scalar()
    result = await db.execute(
        select(ProgressLog)
        .where(ProgressLog.user_id == user_id)
        .order_by(ProgressLog.log_date.desc())
        .offset((page - 1) * per_page).limit(per_page)
    )
    return list(result.scalars().all()), total


async def create_progress(db: AsyncSession, user_id: uuid.UUID, data: dict) -> ProgressLog:
    log = ProgressLog(user_id=user_id, **data)
    db.add(log)
    await db.flush()
    return log


async def update_progress(db: AsyncSession, log_id: uuid.UUID, user_id: uuid.UUID, data: dict) -> ProgressLog:
    result = await db.execute(
        select(ProgressLog).where(ProgressLog.id == log_id)
    )
    log = result.scalar_one_or_none()
    if not log or log.user_id != user_id:
        raise AppException(404, ErrorCode.NOT_FOUND, "Progress log not found")
    for k, v in data.items():
        if v is not None:
            setattr(log, k, v)
    await db.flush()
    return log


async def delete_progress(db: AsyncSession, log_id: uuid.UUID, user_id: uuid.UUID) -> None:
    result = await db.execute(
        select(ProgressLog).where(ProgressLog.id == log_id)
    )
    log = result.scalar_one_or_none()
    if not log or log.user_id != user_id:
        raise AppException(404, ErrorCode.NOT_FOUND, "Progress log not found")
    await db.delete(log)
    await db.flush()


async def list_goals(db: AsyncSession, user_id: uuid.UUID) -> list[Goal]:
    result = await db.execute(
        select(Goal).where(Goal.user_id == user_id).order_by(Goal.created_at.desc())
    )
    return list(result.scalars().all())


async def create_goal(db: AsyncSession, user_id: uuid.UUID, data: dict) -> Goal:
    goal = Goal(user_id=user_id, **data)
    db.add(goal)
    await db.flush()
    return goal


async def update_goal(db: AsyncSession, goal_id: uuid.UUID, user_id: uuid.UUID, data: dict) -> Goal:
    result = await db.execute(select(Goal).where(Goal.id == goal_id))
    goal = result.scalar_one_or_none()
    if not goal or goal.user_id != user_id:
        raise AppException(404, ErrorCode.NOT_FOUND, "Goal not found")
    for k, v in data.items():
        if v is not None:
            setattr(goal, k, v)
    await db.flush()
    return goal


async def delete_goal(db: AsyncSession, goal_id: uuid.UUID, user_id: uuid.UUID) -> None:
    result = await db.execute(select(Goal).where(Goal.id == goal_id))
    goal = result.scalar_one_or_none()
    if not goal or goal.user_id != user_id:
        raise AppException(404, ErrorCode.NOT_FOUND, "Goal not found")
    await db.delete(goal)
    await db.flush()
