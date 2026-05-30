import uuid
from datetime import datetime

from sqlalchemy import ForeignKey, Integer, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.enums import ClassStatus
from app.models.base import Base, UUIDMixin, TimestampMixin, SoftDeleteMixin, MoscowDateTime


class Class(Base, UUIDMixin, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "classes"

    class_type_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("class_types.id"), nullable=False
    )
    trainer_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id"), nullable=False
    )

    start_time: Mapped[datetime] = mapped_column(MoscowDateTime(), nullable=False)
    end_time: Mapped[datetime] = mapped_column(MoscowDateTime(), nullable=False)
    capacity: Mapped[int] = mapped_column(Integer, nullable=False)
    location: Mapped[str | None] = mapped_column(String(200), nullable=True)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[ClassStatus] = mapped_column(nullable=False, default=ClassStatus.SCHEDULED)

    class_type: Mapped["ClassType"] = relationship(lazy="raise")
    trainer: Mapped["User"] = relationship(lazy="raise", foreign_keys=[trainer_id])
    bookings: Mapped[list["Booking"]] = relationship(back_populates="class_", lazy="raise")
    attendances: Mapped[list["Attendance"]] = relationship(back_populates="class_", lazy="raise")
