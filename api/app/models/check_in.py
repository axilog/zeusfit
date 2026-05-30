import uuid
from datetime import datetime

from sqlalchemy import ForeignKey, Boolean
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, UUIDMixin, TimestampMixin, MoscowDateTime


class CheckIn(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "check_ins"

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id"), nullable=False
    )
    checked_in_at: Mapped[datetime] = mapped_column(MoscowDateTime(), nullable=False)
    admin_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id"), nullable=True
    )
    bonus_awarded: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    user: Mapped["User"] = relationship(
        back_populates="check_ins", lazy="raise", foreign_keys=[user_id]
    )
