import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import PaginationParams, require_role
from app.core.enums import UserRole
from app.models.audit_log import AuditLog
from app.models.user import User
from app.schemas.audit import AuditLogOut
from app.schemas.common import PaginatedResponse

router = APIRouter()


@router.get("", response_model=PaginatedResponse[AuditLogOut])
async def list_audit_logs(
    pagination: PaginationParams = Depends(),
    action: str | None = None,
    entity_type: str | None = None,
    actor_id: uuid.UUID | None = None,
    current_user: User = Depends(require_role(UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    query = select(AuditLog)
    count_q = select(func.count()).select_from(AuditLog)

    if action:
        query = query.where(AuditLog.action == action)
        count_q = count_q.where(AuditLog.action == action)
    if entity_type:
        query = query.where(AuditLog.entity_type == entity_type)
        count_q = count_q.where(AuditLog.entity_type == entity_type)
    if actor_id:
        query = query.where(AuditLog.actor_id == actor_id)
        count_q = count_q.where(AuditLog.actor_id == actor_id)

    total_r = await db.execute(count_q)
    total = total_r.scalar()

    result = await db.execute(
        query.order_by(AuditLog.created_at.desc())
        .offset(pagination.offset)
        .limit(pagination.per_page)
    )
    logs = result.scalars().all()
    items = [AuditLogOut.model_validate(l) for l in logs]
    return PaginatedResponse.create(items, total, pagination.page, pagination.per_page)
