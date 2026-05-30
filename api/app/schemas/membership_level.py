import uuid
from datetime import datetime

from pydantic import BaseModel, Field


class MembershipLevelCreate(BaseModel):
    name: str = Field(..., max_length=100)
    slug: str = Field(..., max_length=50)
    description: str | None = None
    group_access: bool = False
    is_active: bool = True
    sort_order: int = 0


class MembershipLevelUpdate(BaseModel):
    name: str | None = None
    slug: str | None = None
    description: str | None = None
    group_access: bool | None = None
    is_active: bool | None = None
    sort_order: int | None = None


class MembershipLevelOut(BaseModel):
    id: uuid.UUID
    name: str
    slug: str
    description: str | None
    group_access: bool
    is_active: bool
    sort_order: int
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
