import uuid
from datetime import datetime

from pydantic import BaseModel


class BonusSummaryOut(BaseModel):
    user_id: uuid.UUID
    bonus_balance: int
    streak_days: int
    streak_multiplier: int


class BonusTransactionOut(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    amount: int
    remaining_amount: int
    reason: str
    multiplier: int
    description: str | None
    expires_at: datetime | None
    reference_id: uuid.UUID | None
    reference_type: str | None
    created_at: datetime

    model_config = {"from_attributes": True}


class StreakOut(BaseModel):
    streak_days: int
    multiplier: int
    next_tier_at: int | None
    streak_last_date: str | None
