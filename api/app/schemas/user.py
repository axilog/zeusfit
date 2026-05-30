import uuid
from datetime import date, datetime

from pydantic import BaseModel, Field

from app.core.enums import Gender, UserRole, UserStatus


class PrivacySettingsIn(BaseModel):
    show_last_name: bool | None = None
    show_photo: bool | None = None
    show_contacts: bool | None = None


class UserSelfUpdate(BaseModel):
    email: str | None = None
    photo_url: str | None = None
    social_links: dict | None = None
    bio: str | None = None
    specializations: list[str] | None = None


class UserAdminCreate(BaseModel):
    phone: str = Field(..., min_length=10, max_length=20)
    password: str = Field(..., min_length=6)
    first_name: str = Field(..., min_length=1, max_length=100)
    last_name: str = Field(..., min_length=1, max_length=100)
    gender: Gender
    date_of_birth: date
    email: str | None = None
    role: UserRole


class UserAdminUpdate(BaseModel):
    phone: str | None = None
    first_name: str | None = None
    last_name: str | None = None
    gender: Gender | None = None
    date_of_birth: date | None = None
    email: str | None = None
    photo_url: str | None = None
    social_links: dict | None = None
    bio: str | None = None
    specializations: list[str] | None = None


class UserOut(BaseModel):
    id: uuid.UUID
    phone: str
    email: str | None
    first_name: str
    last_name: str
    gender: Gender
    date_of_birth: date
    photo_url: str | None
    role: UserRole
    status: UserStatus
    balance: int
    bonus_balance: int
    referral_code: str
    streak_days: int
    streak_last_date: date | None
    show_last_name: bool
    show_photo: bool
    show_contacts: bool
    social_links: dict | None
    bio: str | None
    specializations: list | None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class UserPublicOut(BaseModel):
    id: uuid.UUID
    first_name: str
    last_name: str | None
    photo_url: str | None
    bio: str | None
    specializations: list | None

    model_config = {"from_attributes": True}

    @classmethod
    def from_user(cls, user) -> "UserPublicOut":
        return cls(
            id=user.id,
            first_name=user.first_name,
            last_name=user.last_name if user.show_last_name else None,
            photo_url=user.photo_url if user.show_photo else None,
            bio=user.bio,
            specializations=user.specializations,
        )


class ReferralOut(BaseModel):
    referral_code: str
    referral_link: str
    total_referrals: int
