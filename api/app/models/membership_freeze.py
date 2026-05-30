import uuid
from datetime import date

from sqlalchemy import Date, ForeignKey, Integer
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.enums import FreezeStatus
from app.models.base import Base, UUIDMixin, TimestampMixin


class MembershipFreeze(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "membership_freezes"

    membership_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("memberships.id"), nullable=False
    )
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[date] = mapped_column(Date, nullable=False)
    days: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[FreezeStatus] = mapped_column(nullable=False, default=FreezeStatus.ACTIVE)

    membership: Mapped["Membership"] = relationship(back_populates="freezes", lazy="raise")
