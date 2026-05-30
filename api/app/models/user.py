import uuid
from datetime import date, datetime

from sqlalchemy import Boolean, Date, Integer, String, Text, Index, text
from sqlalchemy.dialects.postgresql import JSON
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.enums import Gender, UserRole, UserStatus
from app.models.base import Base, UUIDMixin, TimestampMixin, SoftDeleteMixin


class User(Base, UUIDMixin, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "users"

    phone: Mapped[str] = mapped_column(String(20), nullable=False)
    email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)

    first_name: Mapped[str] = mapped_column(String(100), nullable=False)
    last_name: Mapped[str] = mapped_column(String(100), nullable=False)
    gender: Mapped[Gender] = mapped_column(nullable=False)
    date_of_birth: Mapped[date] = mapped_column(Date, nullable=False)
    photo_url: Mapped[str | None] = mapped_column(String(500), nullable=True)

    role: Mapped[UserRole] = mapped_column(nullable=False, default=UserRole.CLIENT)
    status: Mapped[UserStatus] = mapped_column(nullable=False, default=UserStatus.ACTIVE)

    balance: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    bonus_balance: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    referral_code: Mapped[str] = mapped_column(String(20), nullable=False, unique=True)

    streak_days: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    streak_last_date: Mapped[date | None] = mapped_column(Date, nullable=True)

    show_last_name: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    show_photo: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    show_contacts: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    social_links: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    bio: Mapped[str | None] = mapped_column(Text, nullable=True)
    specializations: Mapped[list | None] = mapped_column(JSON, nullable=True)

    memberships: Mapped[list["Membership"]] = relationship(
        back_populates="user", lazy="raise", foreign_keys="[Membership.user_id]"
    )
    bookings: Mapped[list["Booking"]] = relationship(
        back_populates="user", lazy="raise", foreign_keys="[Booking.user_id]"
    )
    check_ins: Mapped[list["CheckIn"]] = relationship(
        back_populates="user", lazy="raise", foreign_keys="[CheckIn.user_id]"
    )
    payments: Mapped[list["Payment"]] = relationship(
        back_populates="user", lazy="raise", foreign_keys="[Payment.user_id]"
    )
    bonus_transactions: Mapped[list["BonusTransaction"]] = relationship(
        back_populates="user", lazy="raise", foreign_keys="[BonusTransaction.user_id]"
    )
    progress_logs: Mapped[list["ProgressLog"]] = relationship(
        back_populates="user", lazy="raise", foreign_keys="[ProgressLog.user_id]"
    )
    goals: Mapped[list["Goal"]] = relationship(
        back_populates="user", lazy="raise", foreign_keys="[Goal.user_id]"
    )

    __table_args__ = (
        Index("uix_users_phone_active", "phone", unique=True, postgresql_where=text("deleted_at IS NULL")),
    )
