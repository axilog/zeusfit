import uuid

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.models.user import User
from app.schemas.common import MessageResponse
from app.schemas.progress import GoalCreate, GoalOut, GoalUpdate
from app.services import progress as progress_service

router = APIRouter()


@router.get("", response_model=list[GoalOut])
async def list_goals(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    goals = await progress_service.list_goals(db, current_user.id)
    return [GoalOut.model_validate(g) for g in goals]


@router.post("", response_model=GoalOut, status_code=201)
async def create_goal(
    data: GoalCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    goal = await progress_service.create_goal(db, current_user.id, data.model_dump())
    return GoalOut.model_validate(goal)


@router.patch("/{goal_id}", response_model=GoalOut)
async def update_goal(
    goal_id: uuid.UUID,
    data: GoalUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    goal = await progress_service.update_goal(db, goal_id, current_user.id, data.model_dump(exclude_unset=True))
    return GoalOut.model_validate(goal)


@router.delete("/{goal_id}", response_model=MessageResponse)
async def delete_goal(
    goal_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await progress_service.delete_goal(db, goal_id, current_user.id)
    return MessageResponse(message="Goal deleted")
