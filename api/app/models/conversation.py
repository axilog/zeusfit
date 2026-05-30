import uuid
from typing import TYPE_CHECKING

from sqlalchemy import Boolean, ForeignKey, String, Index
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, UUIDMixin, TimestampMixin, SoftDeleteMixin

if TYPE_CHECKING:
    from app.models.conversation_message import ConversationMessage


class Conversation(Base, UUIDMixin, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "conversations"

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id"), nullable=False
    )
    title: Mapped[str] = mapped_column(String(255), nullable=False, default="Новый чат")
    is_pinned: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    messages: Mapped[list["ConversationMessage"]] = relationship(
        back_populates="conversation",
        lazy="raise",
        order_by="ConversationMessage.created_at",
    )

    __table_args__ = (
        Index("ix_conversations_user_id", "user_id"),
    )
