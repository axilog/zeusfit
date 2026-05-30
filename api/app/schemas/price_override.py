import uuid
from datetime import datetime

from pydantic import BaseModel, Field


class PriceOverrideCreate(BaseModel):
    level_id: uuid.UUID
    window_id: uuid.UUID
    duration_id: uuid.UUID
    custom_price: int | None = Field(None, gt=0)
    is_featured: bool = False
    is_active: bool = True
    sort_order: int = 0
    name: str | None = Field(None, max_length=200)
    description: str | None = None


class PriceOverrideUpdate(BaseModel):
    custom_price: int | None = Field(None, gt=0)
    is_featured: bool | None = None
    is_active: bool | None = None
    sort_order: int | None = None
    name: str | None = None
    description: str | None = None


class PriceOverrideOut(BaseModel):
    id: uuid.UUID
    level_id: uuid.UUID
    window_id: uuid.UUID
    duration_id: uuid.UUID
    custom_price: int | None
    is_featured: bool
    is_active: bool
    sort_order: int
    name: str | None
    description: str | None
    level_name: str | None = None
    window_name: str | None = None
    duration_name: str | None = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
