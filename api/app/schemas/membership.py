import uuid
from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel, Field


class MembershipPurchaseIn(BaseModel):
    level_id: uuid.UUID
    window_id: uuid.UUID
    duration_id: uuid.UUID
    bonus_amount: int = Field(default=0, ge=0)
    user_id: uuid.UUID | None = None


class MembershipFreezeIn(BaseModel):
    days: int = Field(..., gt=0)


class MembershipExtendIn(BaseModel):
    days: int = Field(..., gt=0)
    bonus_amount: int = Field(default=0, ge=0)


class MembershipCancelPreviewOut(BaseModel):
    membership_id: uuid.UUID
    total_paid: int
    periods_used: int
    periods_total: int
    reserve_remaining: int
    discount_debt_remaining: int
    retention_amount: int
    refund_amount: int
    refund_to_balance: int
    refund_to_bonuses: int


class MembershipOut(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    level_id: uuid.UUID
    window_id: uuid.UUID
    duration_id: uuid.UUID
    level_name: str | None = None
    window_name: str | None = None
    duration_name: str | None = None
    base_price_per_period: int
    discount_multiplier: Decimal
    total_price: int
    money_paid: int
    bonus_paid: int
    period_count: int
    period_days: int
    current_period: int
    start_date: date
    current_period_start: date
    current_period_end: date
    end_date: date
    reserve: int
    discount_debt: int
    status: str
    freeze_count: int
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}

    @classmethod
    def from_model(cls, m, level=None, window=None, duration=None) -> "MembershipOut":
        return cls(
            id=m.id,
            user_id=m.user_id,
            level_id=m.level_id,
            window_id=m.window_id,
            duration_id=m.duration_id,
            level_name=level.name if level else None,
            window_name=window.name if window else None,
            duration_name=duration.name if duration else None,
            base_price_per_period=m.base_price_per_period,
            discount_multiplier=m.discount_multiplier,
            total_price=m.total_price,
            money_paid=m.money_paid,
            bonus_paid=m.bonus_paid,
            period_count=m.period_count,
            period_days=m.period_days,
            current_period=m.current_period,
            start_date=m.start_date,
            current_period_start=m.current_period_start,
            current_period_end=m.current_period_end,
            end_date=m.end_date,
            reserve=m.reserve,
            discount_debt=m.discount_debt,
            status=m.status.value if hasattr(m.status, 'value') else m.status,
            freeze_count=m.freeze_count,
            created_at=m.created_at,
            updated_at=m.updated_at,
        )
