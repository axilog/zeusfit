import uuid
from datetime import datetime

from pydantic import BaseModel, Field

from app.core.tz import MskDatetime


class ClassCreate(BaseModel):
    class_type_id: uuid.UUID
    trainer_id: uuid.UUID
    start_time: MskDatetime
    end_time: MskDatetime
    capacity: int = Field(..., gt=0)
    location: str | None = None
    description: str | None = None


class ClassUpdate(BaseModel):
    class_type_id: uuid.UUID | None = None
    trainer_id: uuid.UUID | None = None
    start_time: MskDatetime | None = None
    end_time: MskDatetime | None = None
    capacity: int | None = Field(None, gt=0)
    location: str | None = None
    description: str | None = None
    status: str | None = None


class ClassOut(BaseModel):
    id: uuid.UUID
    class_type_id: uuid.UUID
    trainer_id: uuid.UUID
    class_type_name: str | None = None
    trainer_name: str | None = None
    start_time: datetime
    end_time: datetime
    capacity: int
    booked_count: int = 0
    available_spots: int = 0
    location: str | None
    description: str | None
    status: str
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}

    @classmethod
    def from_model(cls, c, class_type=None, trainer=None, booked_count: int = 0) -> "ClassOut":
        return cls(
            id=c.id,
            class_type_id=c.class_type_id,
            trainer_id=c.trainer_id,
            class_type_name=class_type.name if class_type else None,
            trainer_name=f"{trainer.first_name} {trainer.last_name}" if trainer else None,
            start_time=c.start_time,
            end_time=c.end_time,
            capacity=c.capacity,
            booked_count=booked_count,
            available_spots=max(0, c.capacity - booked_count),
            location=c.location,
            description=c.description,
            status=c.status.value if hasattr(c.status, 'value') else c.status,
            created_at=c.created_at,
            updated_at=c.updated_at,
        )
