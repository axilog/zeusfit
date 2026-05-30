import uuid
from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import Date, ForeignKey, Integer, Numeric, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.enums import MembershipStatus
from app.models.base import Base, UUIDMixin, TimestampMixin


class Membership(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "memberships"

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id"), nullable=False
    )
    level_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("membership_levels.id"), nullable=False
    )
    window_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("time_windows.id"), nullable=False
    )
    duration_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("membership_durations.id"), nullable=False
    )
    base_price_per_period: Mapped[int] = mapped_column(Integer, nullable=False)
    discount_multiplier: Mapped[Decimal] = mapped_column(Numeric(4, 2), nullable=False)
    total_price: Mapped[int] = mapped_column(Integer, nullable=False)
    money_paid: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    bonus_paid: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    period_count: Mapped[int] = mapped_column(Integer, nullable=False)
    period_days: Mapped[int] = mapped_column(Integer, nullable=False)
    current_period: Mapped[int] = mapped_column(Integer, nullable=False, default=1)

    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    current_period_start: Mapped[date] = mapped_column(Date, nullable=False)
    current_period_end: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[date] = mapped_column(Date, nullable=False)

    reserve: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    discount_debt: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    status: Mapped[MembershipStatus] = mapped_column(
        nullable=False, default=MembershipStatus.ACTIVE
    )
    freeze_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    user: Mapped["User"] = relationship(back_populates="memberships", lazy="raise")
    level: Mapped["MembershipLevel"] = relationship(lazy="raise")
    window: Mapped["TimeWindow"] = relationship(lazy="raise")
    duration: Mapped["MembershipDuration"] = relationship(lazy="raise")
    freezes: Mapped[list["MembershipFreeze"]] = relationship(back_populates="membership", lazy="raise")
