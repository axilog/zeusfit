import uuid

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import PaginationParams, get_current_user
from app.core.exceptions import AppException, ErrorCode
from app.models.user import User
from app.schemas.common import PaginatedResponse
from app.schemas.conversation import (
    ConversationCreate,
    ConversationOut,
    ConversationUpdate,
    MessageBatchCreate,
    MessageCreate,
    MessageOut,
    TokenBudgetResponse,
)
from app.services import conversation as conv_service

router = APIRouter()


def _conv_out(conv) -> ConversationOut:
    return ConversationOut.model_validate(conv)


def _msg_out(msg) -> MessageOut:
    return MessageOut.model_validate(msg)


# ── Conversations ──────────────────────────────────────────────────────────────

@router.get("", response_model=PaginatedResponse[ConversationOut])
async def list_conversations(
    pagination: PaginationParams = Depends(),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    items, total = await conv_service.list_conversations(
        db, current_user.id, pagination.page, pagination.per_page
    )
    return PaginatedResponse.create(
        [_conv_out(c) for c in items], total, pagination.page, pagination.per_page
    )


@router.post("", response_model=ConversationOut, status_code=201)
async def create_conversation(
    data: ConversationCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    conv_id = data.id or uuid.uuid4()
    conv = await conv_service.ensure_conversation(
        db, current_user.id, conv_id, data.title
    )
    return _conv_out(conv)


@router.get("/{conversation_id}", response_model=ConversationOut)
async def get_conversation(
    conversation_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    conv = await conv_service.get_conversation(db, conversation_id, current_user.id)
    if not conv:
        raise AppException(404, ErrorCode.NOT_FOUND, "Conversation not found")
    return _conv_out(conv)


@router.patch("/{conversation_id}", response_model=ConversationOut)
async def update_conversation(
    conversation_id: uuid.UUID,
    data: ConversationUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    conv = await conv_service.get_conversation(db, conversation_id, current_user.id)
    if not conv:
        raise AppException(404, ErrorCode.NOT_FOUND, "Conversation not found")
    updated = await conv_service.update_conversation(
        db, conv, data.model_dump(exclude_unset=True)
    )
    return _conv_out(updated)


@router.delete("/{conversation_id}", status_code=204)
async def delete_conversation(
    conversation_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    conv = await conv_service.get_conversation(db, conversation_id, current_user.id)
    if not conv:
        raise AppException(404, ErrorCode.NOT_FOUND, "Conversation not found")
    await conv_service.delete_conversation(db, conv)


# ── Messages ───────────────────────────────────────────────────────────────────

@router.get("/{conversation_id}/messages", response_model=PaginatedResponse[MessageOut])
async def list_messages(
    conversation_id: uuid.UUID,
    pagination: PaginationParams = Depends(),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    conv = await conv_service.get_conversation(db, conversation_id, current_user.id)
    if not conv:
        raise AppException(404, ErrorCode.NOT_FOUND, "Conversation not found")
    items, total = await conv_service.get_messages(
        db, conversation_id, pagination.page, pagination.per_page
    )
    return PaginatedResponse.create(
        [_msg_out(m) for m in items], total, pagination.page, pagination.per_page
    )


@router.post("/{conversation_id}/messages", response_model=MessageOut, status_code=201)
async def add_message(
    conversation_id: uuid.UUID,
    data: MessageCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    conv = await conv_service.get_conversation(db, conversation_id, current_user.id)
    if not conv:
        raise AppException(404, ErrorCode.NOT_FOUND, "Conversation not found")
    msg = await conv_service.add_message(
        db, conversation_id, data.role, data.content, data.tool_calls
    )
    await conv_service.touch_conversation(db, conv)
    return _msg_out(msg)


@router.post(
    "/{conversation_id}/messages/batch",
    response_model=list[MessageOut],
    status_code=201,
)
async def add_messages_batch(
    conversation_id: uuid.UUID,
    data: MessageBatchCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    conv = await conv_service.get_conversation(db, conversation_id, current_user.id)
    if not conv:
        raise AppException(404, ErrorCode.NOT_FOUND, "Conversation not found")
    msgs = await conv_service.add_messages_batch(
        db,
        conversation_id,
        [m.model_dump() for m in data.messages],
    )
    await conv_service.touch_conversation(db, conv)
    return [_msg_out(m) for m in msgs]


@router.get(
    "/{conversation_id}/messages/token-budget",
    response_model=TokenBudgetResponse,
)
async def get_messages_token_budget(
    conversation_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    conv = await conv_service.get_conversation(db, conversation_id, current_user.id)
    if not conv:
        raise AppException(404, ErrorCode.NOT_FOUND, "Conversation not found")
    msgs, tokens_used = await conv_service.get_messages_within_token_budget(
        db, conversation_id
    )
    return TokenBudgetResponse(
        messages=[_msg_out(m) for m in msgs],
        tokens_used=tokens_used,
        token_budget=conv_service.TOKEN_BUDGET,
    )
