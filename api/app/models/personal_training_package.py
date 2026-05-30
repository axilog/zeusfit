import uuid
from datetime import date

from sqlalchemy import Date, ForeignKey, Integer
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, UUIDMixin, TimestampMixin


class PersonalTrainingPackage(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "personal_training_packages"

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id"), nullable=False
    )

    total_sessions: Mapped[int] = mapped_column(Integer, nullable=False)
    remaining_sessions: Mapped[int] = mapped_column(Integer, nullable=False)
    price_paid: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    bonus_paid: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    purchased_at: Mapped[date] = mapped_column(Date, nullable=False)
    expires_at: Mapped[date] = mapped_column(Date, nullable=False)

    is_active: Mapped[bool] = mapped_column(default=True)

    user: Mapped["User"] = relationship(lazy="raise")
    sessions: Mapped[list["PersonalTrainingSession"]] = relationship(
        back_populates="package", lazy="raise"
    )
