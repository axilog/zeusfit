import uuid
from datetime import datetime

from app.core.tz import MSK

from sqlalchemy import delete, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.enums import (
    NotificationPriority,
    NotificationType,
    UserRole,
    get_priority_for_type,
)
from app.core.exceptions import AppException, ErrorCode
from app.models.notification import Notification
from app.models.user import User
from app.schemas.common import PaginatedResponse
from app.schemas.notification import NotificationOut
from app.services.sse_manager import sse_manager


async def create_notification(
    db: AsyncSession,
    user_id: uuid.UUID,
    type: NotificationType,
    title: str,
    body: str,
    entity_type: str | None = None,
    entity_id: uuid.UUID | None = None,
) -> Notification:
    priority = get_priority_for_type(type)
    now = datetime.now(MSK)
    notification = Notification(
        user_id=user_id,
        type=type,
        priority=priority,
        title=title,
        body=body,
        entity_type=entity_type,
        entity_id=entity_id,
        created_at=now,
    )
    db.add(notification)
    await db.flush()

    await sse_manager.send_to_user(user_id, {
        "id": str(notification.id),
        "type": notification.type.value if hasattr(notification.type, "value") else notification.type,
        "title": notification.title,
        "priority": notification.priority.value if hasattr(notification.priority, "value") else notification.priority,
        "created_at": now.isoformat(),
    })

    return notification


async def create_for_role(
    db: AsyncSession,
    role: UserRole,
    type: NotificationType,
    title: str,
    body: str,
    entity_type: str | None = None,
    entity_id: uuid.UUID | None = None,
) -> int:
    result = await db.execute(
        select(User.id).where(User.role == role, User.deleted_at.is_(None))
    )
    user_ids = [r[0] for r in result.all()]
    for uid in user_ids:
        await create_notification(db, uid, type, title, body, entity_type, entity_id)
    return len(user_ids)


async def get_user_notifications(
    db: AsyncSession,
    user_id: uuid.UUID,
    page: int,
    per_page: int,
    is_read: bool | None = None,
) -> PaginatedResponse[NotificationOut]:
    count_q = select(func.count()).select_from(Notification).where(
        Notification.user_id == user_id
    )
    query = select(Notification).where(Notification.user_id == user_id)

    if is_read is not None:
        count_q = count_q.where(Notification.is_read == is_read)
        query = query.where(Notification.is_read == is_read)

    total_r = await db.execute(count_q)
    total = total_r.scalar()

    result = await db.execute(
        query.order_by(Notification.created_at.desc())
        .offset((page - 1) * per_page)
        .limit(per_page)
    )
    items = [NotificationOut.model_validate(n) for n in result.scalars().all()]
    return PaginatedResponse.create(items, total, page, per_page)


async def get_unread_count(db: AsyncSession, user_id: uuid.UUID) -> int:
    result = await db.execute(
        select(func.count()).select_from(Notification).where(
            Notification.user_id == user_id,
            Notification.is_read == False,  # noqa: E712
        )
    )
    return result.scalar()


async def mark_as_read(
    db: AsyncSession, notification_id: uuid.UUID, user_id: uuid.UUID,
) -> Notification:
    result = await db.execute(
        select(Notification).where(
            Notification.id == notification_id,
            Notification.user_id == user_id,
        )
    )
    notification = result.scalar_one_or_none()
    if not notification:
        raise AppException(404, ErrorCode.NOT_FOUND, "Notification not found")
    notification.is_read = True
    await db.flush()
    return notification


async def mark_all_as_read(db: AsyncSession, user_id: uuid.UUID) -> int:
    result = await db.execute(
        update(Notification)
        .where(
            Notification.user_id == user_id,
            Notification.is_read == False,  # noqa: E712
        )
        .values(is_read=True)
    )
    await db.flush()
    return result.rowcount


async def delete_notification(
    db: AsyncSession, notification_id: uuid.UUID, user_id: uuid.UUID,
) -> None:
    result = await db.execute(
        select(Notification).where(
            Notification.id == notification_id,
            Notification.user_id == user_id,
        )
    )
    notification = result.scalar_one_or_none()
    if not notification:
        raise AppException(404, ErrorCode.NOT_FOUND, "Notification not found")
    await db.delete(notification)
    await db.flush()


async def cleanup_old_notifications(db: AsyncSession) -> int:
    from datetime import timedelta

    now = datetime.now(MSK)
    # Delete read notifications older than 30 days
    r1 = await db.execute(
        delete(Notification).where(
            Notification.is_read == True,  # noqa: E712
            Notification.created_at < now - timedelta(days=30),
        )
    )
    # Delete all notifications older than 90 days
    r2 = await db.execute(
        delete(Notification).where(
            Notification.created_at < now - timedelta(days=90),
        )
    )
    await db.flush()
    return r1.rowcount + r2.rowcount
