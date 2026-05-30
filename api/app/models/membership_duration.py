from sqlalchemy import Boolean, Integer, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column

from decimal import Decimal

from app.models.base import Base, UUIDMixin, TimestampMixin


class MembershipDuration(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "membership_durations"

    name: Mapped[str] = mapped_column(String(100), nullable=False)
    slug: Mapped[str] = mapped_column(String(50), nullable=False, unique=True)
    period_count: Mapped[int] = mapped_column(Integer, nullable=False)
    discount_multiplier: Mapped[Decimal] = mapped_column(
        Numeric(4, 2), nullable=False, default=Decimal("1.00")
    )
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
