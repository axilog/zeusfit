import uuid
from datetime import date, datetime

from pydantic import BaseModel


class TrainerPublicOut(BaseModel):
    id: uuid.UUID
    first_name: str
    last_name: str | None
    photo_url: str | None
    bio: str | None
    specializations: list | None

    model_config = {"from_attributes": True}

    @classmethod
    def from_user(cls, user) -> "TrainerPublicOut":
        return cls(
            id=user.id,
            first_name=user.first_name,
            last_name=user.last_name,
            photo_url=user.photo_url,
            bio=user.bio,
            specializations=user.specializations,
        )


class TrainerClientOut(BaseModel):
    user_id: uuid.UUID
    first_name: str
    last_name: str | None
    total_sessions: int


class TrainerStatsOut(BaseModel):
    total_group_classes: int
    total_pt_sessions: int
    average_attendance: float


class SalaryOut(BaseModel):
    id: uuid.UUID
    trainer_id: uuid.UUID
    year: int
    month: int
    group_classes_count: int
    pt_sessions_count: int
    base_amount: int
    group_bonus_amount: int
    pt_bonus_amount: int
    total_amount: int
    status: str
    paid_date: date | None
    created_at: datetime

    model_config = {"from_attributes": True}
