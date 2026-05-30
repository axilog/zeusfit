import uuid
from datetime import datetime

from pydantic import BaseModel, Field

from app.core.tz import MskDatetime


class ServiceCreate(BaseModel):
    name: str = Field(..., max_length=200)
    description: str | None = None
    category: str | None = None
    price: int = Field(..., gt=0)
    duration_minutes: int | None = None
    is_active: bool = True
    sort_order: int = 0


class ServiceUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
    category: str | None = None
    price: int | None = Field(None, gt=0)
    duration_minutes: int | None = None
    is_active: bool | None = None
    sort_order: int | None = None


class ServiceOut(BaseModel):
    id: uuid.UUID
    name: str
    description: str | None
    category: str | None
    price: int
    duration_minutes: int | None
    is_active: bool
    sort_order: int
    created_at: datetime

    model_config = {"from_attributes": True}


class ServicePurchaseIn(BaseModel):
    bonus_amount: int = Field(default=0, ge=0)
    scheduled_at: MskDatetime | None = None
    user_id: uuid.UUID | None = None


class ServicePurchaseOut(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    service_id: uuid.UUID
    service_name: str | None = None
    price_paid: int
    bonus_paid: int
    total_price: int
    scheduled_at: datetime | None
    status: str
    notes: str | None
    created_at: datetime

    model_config = {"from_attributes": True}
