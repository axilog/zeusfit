import uuid
from datetime import datetime

from pydantic import BaseModel


class BookingCreate(BaseModel):
    class_id: uuid.UUID


class BookingOut(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    class_id: uuid.UUID
    status: str
    class_name: str | None = None
    class_start_time: datetime | None = None
    class_end_time: datetime | None = None
    trainer_name: str | None = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
