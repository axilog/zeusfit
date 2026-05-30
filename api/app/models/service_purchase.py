import uuid
from datetime import datetime

from sqlalchemy import ForeignKey, Integer, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.enums import ServicePurchaseStatus
from app.models.base import Base, UUIDMixin, TimestampMixin, MoscowDateTime


class ServicePurchase(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "service_purchases"

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id"), nullable=False
    )
    service_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("services.id"), nullable=False
    )
    price_paid: Mapped[int] = mapped_column(Integer, nullable=False)
    bonus_paid: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    total_price: Mapped[int] = mapped_column(Integer, nullable=False)

    scheduled_at: Mapped[datetime | None] = mapped_column(
        MoscowDateTime(), nullable=True
    )
    status: Mapped[ServicePurchaseStatus] = mapped_column(
        nullable=False, default=ServicePurchaseStatus.PURCHASED
    )
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    admin_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id"), nullable=True
    )

    user: Mapped["User"] = relationship(lazy="raise", foreign_keys=[user_id])
    service: Mapped["Service"] = relationship(lazy="raise")
