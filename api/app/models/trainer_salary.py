import uuid
from datetime import date

from sqlalchemy import Date, ForeignKey, Integer, String
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.enums import SalaryStatus
from app.models.base import Base, UUIDMixin, TimestampMixin


class TrainerSalary(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "trainer_salaries"

    trainer_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id"), nullable=False
    )
    year: Mapped[int] = mapped_column(Integer, nullable=False)
    month: Mapped[int] = mapped_column(Integer, nullable=False)

    group_classes_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    pt_sessions_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    base_amount: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    group_bonus_amount: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    pt_bonus_amount: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    total_amount: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    status: Mapped[SalaryStatus] = mapped_column(
        nullable=False, default=SalaryStatus.CALCULATED
    )
    paid_date: Mapped[date | None] = mapped_column(Date, nullable=True)

    trainer: Mapped["User"] = relationship(lazy="raise")
