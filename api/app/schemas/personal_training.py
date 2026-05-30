import uuid
from datetime import date, datetime

from pydantic import BaseModel, Field

from app.core.tz import MskDatetime


class PTPackagePurchaseIn(BaseModel):
    size: int
    bonus_amount: int = Field(default=0, ge=0)
    user_id: uuid.UUID | None = None


class PTPackageOut(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    total_sessions: int
    remaining_sessions: int
    price_paid: int
    bonus_paid: int
    purchased_at: date
    expires_at: date
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class PTSessionCreate(BaseModel):
    package_id: uuid.UUID
    trainer_id: uuid.UUID
    start_time: MskDatetime
    end_time: MskDatetime


class PTSessionOut(BaseModel):
    id: uuid.UUID
    package_id: uuid.UUID
    trainer_id: uuid.UUID
    user_id: uuid.UUID
    trainer_name: str | None = None
    start_time: datetime
    end_time: datetime
    status: str
    notes: str | None
    excuse_reason: str | None
    created_at: datetime

    model_config = {"from_attributes": True}
