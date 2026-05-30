import uuid

from sqlalchemy import ForeignKey, Integer, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, UUIDMixin, TimestampMixin


class BasePrice(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "base_prices"

    level_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("membership_levels.id"), nullable=False
    )
    window_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("time_windows.id"), nullable=False
    )
    price: Mapped[int] = mapped_column(Integer, nullable=False)

    level: Mapped["MembershipLevel"] = relationship(lazy="raise")
    window: Mapped["TimeWindow"] = relationship(lazy="raise")

    __table_args__ = (
        UniqueConstraint("level_id", "window_id", name="uix_base_price_level_window"),
    )
