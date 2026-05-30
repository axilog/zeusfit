import uuid
from datetime import datetime

from sqlalchemy import ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, UUIDMixin, TimestampMixin, MoscowDateTime


class Attendance(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "attendances"

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id"), nullable=False
    )
    class_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("classes.id"), nullable=False
    )
    scanned_at: Mapped[datetime] = mapped_column(MoscowDateTime(), nullable=False)
    scanned_by: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id"), nullable=False
    )

    user: Mapped["User"] = relationship(lazy="raise", foreign_keys=[user_id])
    class_: Mapped["Class"] = relationship(back_populates="attendances", lazy="raise")
