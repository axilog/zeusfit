import uuid
from datetime import datetime

from sqlalchemy import ForeignKey, Integer, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.enums import BonusReason
from app.models.base import Base, UUIDMixin, TimestampMixin, MoscowDateTime


class BonusTransaction(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "bonus_transactions"

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id"), nullable=False
    )
    amount: Mapped[int] = mapped_column(Integer, nullable=False)
    remaining_amount: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    reason: Mapped[BonusReason] = mapped_column(nullable=False)
    multiplier: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    expires_at: Mapped[datetime | None] = mapped_column(MoscowDateTime(), nullable=True)

    reference_id: Mapped[uuid.UUID | None] = mapped_column(UUID(as_uuid=True), nullable=True)
    reference_type: Mapped[str | None] = mapped_column(nullable=True)

    user: Mapped["User"] = relationship(
        back_populates="bonus_transactions", lazy="raise"
    )
