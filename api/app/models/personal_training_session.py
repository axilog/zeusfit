import uuid
from datetime import datetime

from sqlalchemy import ForeignKey, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.enums import PTSessionStatus
from app.models.base import Base, UUIDMixin, TimestampMixin, MoscowDateTime


class PersonalTrainingSession(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "personal_training_sessions"

    package_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("personal_training_packages.id"), nullable=False
    )
    trainer_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id"), nullable=False
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id"), nullable=False
    )

    start_time: Mapped[datetime] = mapped_column(MoscowDateTime(), nullable=False)
    end_time: Mapped[datetime] = mapped_column(MoscowDateTime(), nullable=False)
    status: Mapped[PTSessionStatus] = mapped_column(
        nullable=False, default=PTSessionStatus.SCHEDULED
    )
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    excuse_reason: Mapped[str | None] = mapped_column(Text, nullable=True)

    package: Mapped["PersonalTrainingPackage"] = relationship(back_populates="sessions", lazy="raise")
    trainer: Mapped["User"] = relationship(lazy="raise", foreign_keys=[trainer_id])
    user: Mapped["User"] = relationship(lazy="raise", foreign_keys=[user_id])
