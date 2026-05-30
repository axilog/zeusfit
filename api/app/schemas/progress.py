import uuid
from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel


class ProgressLogCreate(BaseModel):
    log_date: date
    weight: Decimal | None = None
    measurements: dict | None = None
    notes: str | None = None


class ProgressLogUpdate(BaseModel):
    weight: Decimal | None = None
    measurements: dict | None = None
    notes: str | None = None


class ProgressLogOut(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    log_date: date
    weight: Decimal | None
    measurements: dict | None
    notes: str | None
    created_at: datetime

    model_config = {"from_attributes": True}


class GoalCreate(BaseModel):
    title: str
    description: str | None = None
    target_date: date | None = None


class GoalUpdate(BaseModel):
    title: str | None = None
    description: str | None = None
    target_date: date | None = None
    is_completed: bool | None = None


class GoalOut(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    title: str
    description: str | None
    target_date: date | None
    is_completed: bool
    created_at: datetime

    model_config = {"from_attributes": True}
