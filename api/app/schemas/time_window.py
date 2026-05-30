import datetime as _dt
import uuid

from pydantic import BaseModel, Field


class TimeWindowCreate(BaseModel):
    name: str = Field(..., max_length=100)
    slug: str = Field(..., max_length=50)
    start_time: _dt.time
    end_time: _dt.time
    is_full_day: bool = False
    is_active: bool = True
    sort_order: int = 0


class TimeWindowUpdate(BaseModel):
    name: str | None = None
    slug: str | None = None
    start_time: _dt.time | None = None
    end_time: _dt.time | None = None
    is_full_day: bool | None = None
    is_active: bool | None = None
    sort_order: int | None = None


class TimeWindowOut(BaseModel):
    id: uuid.UUID
    name: str
    slug: str
    start_time: _dt.time
    end_time: _dt.time
    is_full_day: bool
    is_active: bool
    sort_order: int
    created_at: _dt.datetime
    updated_at: _dt.datetime

    model_config = {"from_attributes": True}
