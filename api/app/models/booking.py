import uuid

from sqlalchemy import ForeignKey, Index
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.enums import BookingStatus
from app.models.base import Base, UUIDMixin, TimestampMixin


class Booking(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "bookings"

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id"), nullable=False
    )
    class_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("classes.id"), nullable=False
    )
    status: Mapped[BookingStatus] = mapped_column(
        nullable=False, default=BookingStatus.CONFIRMED
    )

    user: Mapped["User"] = relationship(back_populates="bookings", lazy="raise")
    class_: Mapped["Class"] = relationship(back_populates="bookings", lazy="raise")

    __table_args__ = (
        Index(
            "uix_booking_active",
            "user_id", "class_id",
            unique=True,
            postgresql_where=(status == 'confirmed'),
        ),
    )
