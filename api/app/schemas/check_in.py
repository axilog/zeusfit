import uuid
from datetime import datetime

from pydantic import BaseModel


class CheckInCreate(BaseModel):
    user_id: uuid.UUID


class ScanCreate(BaseModel):
    user_id: uuid.UUID
    class_id: uuid.UUID


class CheckInOut(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    checked_in_at: datetime
    admin_id: uuid.UUID | None
    bonus_awarded: bool
    user_name: str | None = None
    created_at: datetime

    model_config = {"from_attributes": True}


class ScanResultOut(BaseModel):
    user_id: uuid.UUID
    user_name: str
    membership_level: str | None
    membership_window: str | None
    membership_valid: bool
    is_booked: bool
    attendance_recorded: bool
    message: str
