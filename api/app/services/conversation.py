import json
import uuid
from datetime import datetime

from app.core.tz import MSK

import tiktoken
from sqlalchemy import select, func, exists
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.conversation import Conversation
from app.models.conversation_message import ConversationMessage

TOKEN_BUDGET = 200_000  # temporary: no limit

_enc = tiktoken.get_encoding("o200k_base")


def _count_message_tokens(content: str, tool_calls: list | None) -> int:
    tokens = 4  # per-message overhead: role + framing
    tokens += len(_enc.encode(content))
    if tool_calls:
        tokens += len(_enc.encode(json.dumps(tool_calls)))
    return tokens


async def ensure_conversation(
    db: AsyncSession,
    user_id: uuid.UUID,
    conversation_id: uuid.UUID,
    title: str = "Новый чат",
) -> Conversation:
    result = await db.execute(
        select(Conversation).where(
            Conversation.id == conversation_id,
            Conversation.user_id == user_id,
            Conversation.deleted_at.is_(None),
        )
    )
    conv = result.scalar_one_or_none()
    if conv:
        return conv

    conv = Conversation(id=conversation_id, user_id=user_id, title=title)
    db.add(conv)
    await db.flush()
    return conv


async def list_conversations(
    db: AsyncSession,
    user_id: uuid.UUID,
    page: int,
    per_page: int,
) -> tuple[list[Conversation], int]:
    has_messages = exists(
        select(ConversationMessage.id).where(
            ConversationMessage.conversation_id == Conversation.id
        )
    ).correlate(Conversation)

    base_where = (
        Conversation.user_id == user_id,
        Conversation.deleted_at.is_(None),
        has_messages,
    )
    total_r = await db.execute(
        select(func.count()).select_from(Conversation).where(*base_where)
    )
    total = total_r.scalar()

    result = await db.execute(
        select(Conversation)
        .where(*base_where)
        .order_by(Conversation.updated_at.desc())
        .offset((page - 1) * per_page)
        .limit(per_page)
    )
    return list(result.scalars().all()), total


async def get_conversation(
    db: AsyncSession,
    conversation_id: uuid.UUID,
    user_id: uuid.UUID,
) -> Conversation | None:
    result = await db.execute(
        select(Conversation).where(
            Conversation.id == conversation_id,
            Conversation.user_id == user_id,
            Conversation.deleted_at.is_(None),
        )
    )
    return result.scalar_one_or_none()


async def update_conversation(
    db: AsyncSession,
    conv: Conversation,
    data: dict,
) -> Conversation:
    for key, value in data.items():
        setattr(conv, key, value)
    conv.updated_at = datetime.now(MSK)
    await db.flush()
    return conv


async def delete_conversation(db: AsyncSession, conv: Conversation) -> None:
    conv.deleted_at = datetime.now(MSK)
    await db.flush()


async def add_message(
    db: AsyncSession,
    conversation_id: uuid.UUID,
    role: str,
    content: str,
    tool_calls: list | None = None,
) -> ConversationMessage:
    msg = ConversationMessage(
        conversation_id=conversation_id,
        role=role,
        content=content,
        tool_calls=tool_calls,
    )
    db.add(msg)
    await db.flush()
    return msg


async def add_messages_batch(
    db: AsyncSession,
    conversation_id: uuid.UUID,
    messages: list[dict],
) -> list[ConversationMessage]:
    objs = [
        ConversationMessage(
            conversation_id=conversation_id,
            role=m["role"],
            content=m["content"],
            tool_calls=m.get("tool_calls"),
        )
        for m in messages
    ]
    db.add_all(objs)
    await db.flush()
    return objs


async def get_messages(
    db: AsyncSession,
    conversation_id: uuid.UUID,
    page: int,
    per_page: int,
) -> tuple[list[ConversationMessage], int]:
    total_r = await db.execute(
        select(func.count())
        .select_from(ConversationMessage)
        .where(ConversationMessage.conversation_id == conversation_id)
    )
    total = total_r.scalar()

    result = await db.execute(
        select(ConversationMessage)
        .where(ConversationMessage.conversation_id == conversation_id)
        .order_by(ConversationMessage.created_at.asc())
        .offset((page - 1) * per_page)
        .limit(per_page)
    )
    return list(result.scalars().all()), total


async def get_messages_within_token_budget(
    db: AsyncSession,
    conversation_id: uuid.UUID,
    max_tokens: int = TOKEN_BUDGET,
) -> tuple[list[ConversationMessage], int]:
    """Fetch messages from newest to oldest until the token budget is consumed.
    Returns (messages in chronological order, total_tokens_used)."""
    result = await db.execute(
        select(ConversationMessage)
        .where(ConversationMessage.conversation_id == conversation_id)
        .order_by(ConversationMessage.created_at.desc())
    )
    all_msgs = list(result.scalars().all())

    selected: list[ConversationMessage] = []
    used = 3  # reply priming overhead
    for msg in all_msgs:
        msg_tokens = _count_message_tokens(msg.content, msg.tool_calls)
        if used + msg_tokens > max_tokens:
            break
        selected.append(msg)
        used += msg_tokens

    selected.reverse()  # restore chronological order
    return selected, used


async def touch_conversation(db: AsyncSession, conv: Conversation) -> None:
    conv.updated_at = datetime.now(MSK)
    await db.flush()
