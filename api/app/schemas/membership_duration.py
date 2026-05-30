import uuid
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, Field


class MembershipDurationCreate(BaseModel):
    name: str = Field(..., max_length=100)
    slug: str = Field(..., max_length=50)
    period_count: int = Field(..., gt=0)
    discount_multiplier: Decimal = Field(default=Decimal("1.00"), ge=0, le=1)
    is_active: bool = True
    sort_order: int = 0


class MembershipDurationUpdate(BaseModel):
    name: str | None = None
    slug: str | None = None
    period_count: int | None = Field(None, gt=0)
    discount_multiplier: Decimal | None = Field(None, ge=0, le=1)
    is_active: bool | None = None
    sort_order: int | None = None


class MembershipDurationOut(BaseModel):
    id: uuid.UUID
    name: str
    slug: str
    period_count: int
    discount_multiplier: Decimal
    is_active: bool
    sort_order: int
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
