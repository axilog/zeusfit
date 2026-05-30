import uuid

from sqlalchemy import ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, UUIDMixin, TimestampMixin


class Referral(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "referrals"

    inviter_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id"), nullable=False
    )
    invitee_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id"), nullable=False, unique=True
    )

    inviter: Mapped["User"] = relationship(lazy="raise", foreign_keys=[inviter_id])
    invitee: Mapped["User"] = relationship(lazy="raise", foreign_keys=[invitee_id])
