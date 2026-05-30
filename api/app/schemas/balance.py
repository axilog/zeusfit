import uuid
from datetime import datetime

from pydantic import BaseModel, Field


class TopUpIn(BaseModel):
    user_id: uuid.UUID
    amount: int = Field(..., gt=0)


class TopUpSelfIn(BaseModel):
    amount: int = Field(..., gt=0)


class BalanceOut(BaseModel):
    user_id: uuid.UUID
    balance: int
    bonus_balance: int


class PaymentOut(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    type: str
    amount: int
    bonus_amount: int
    description: str | None
    reference_id: uuid.UUID | None
    reference_type: str | None
    admin_id: uuid.UUID | None
    created_at: datetime

    model_config = {"from_attributes": True}
