import uuid

from sqlalchemy import Boolean, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, UUIDMixin, TimestampMixin


class PriceOverride(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "price_overrides"
    __table_args__ = (
        UniqueConstraint("level_id", "window_id", "duration_id", name="uq_price_override_combo"),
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

    custom_price: Mapped[int | None] = mapped_column(Integer, nullable=True)
    is_featured: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    name: Mapped[str | None] = mapped_column(String(200), nullable=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)

    level: Mapped["MembershipLevel"] = relationship(lazy="raise")
    window: Mapped["TimeWindow"] = relationship(lazy="raise")
    duration: Mapped["MembershipDuration"] = relationship(lazy="raise")
