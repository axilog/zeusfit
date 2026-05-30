import uuid
from datetime import datetime

from pydantic import BaseModel

from app.core.enums import NotificationPriority, NotificationType


class NotificationOut(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    type: NotificationType
    priority: NotificationPriority
    title: str
    body: str
    entity_type: str | None
    entity_id: uuid.UUID | None
    is_read: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class UnreadCountOut(BaseModel):
    count: int


class ReadAllOut(BaseModel):
    updated_count: int
