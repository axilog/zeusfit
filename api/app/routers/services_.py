import uuid

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import PaginationParams, get_current_user, require_role
from app.core.enums import UserRole
from app.core.exceptions import AppException, ErrorCode
from app.models.user import User
from app.schemas.common import MessageResponse, PaginatedResponse
from app.schemas.service import ServiceCreate, ServiceOut, ServicePurchaseIn, ServicePurchaseOut, ServiceUpdate
from app.services import service as service_svc

router = APIRouter()


@router.get("", response_model=list[ServiceOut])
async def list_services(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    services = await service_svc.list_services(db)
    return [ServiceOut.model_validate(s) for s in services]


@router.get("/{service_id}", response_model=ServiceOut)
async def get_service(
    service_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    svc = await service_svc.get_service(db, service_id)
    if not svc:
        raise AppException(404, ErrorCode.NOT_FOUND, "Service not found")
    return ServiceOut.model_validate(svc)


@router.post("", response_model=ServiceOut, status_code=201)
async def create_service(
    data: ServiceCreate,
    current_user: User = Depends(require_role(UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    svc = await service_svc.create_service(db, data.model_dump())
    return ServiceOut.model_validate(svc)


@router.patch("/{service_id}", response_model=ServiceOut)
async def update_service(
    service_id: uuid.UUID,
    data: ServiceUpdate,
    current_user: User = Depends(require_role(UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    svc = await service_svc.update_service(db, service_id, data.model_dump(exclude_unset=True))
    return ServiceOut.model_validate(svc)


@router.delete("/{service_id}", response_model=MessageResponse)
async def delete_service(
    service_id: uuid.UUID,
    current_user: User = Depends(require_role(UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    await service_svc.delete_service(db, service_id)
    return MessageResponse(message="Service deleted")


@router.post("/{service_id}/purchase", response_model=ServicePurchaseOut, status_code=201)
async def purchase_service(
    service_id: uuid.UUID,
    data: ServicePurchaseIn,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    target_id = data.user_id or current_user.id
    if data.user_id and current_user.role not in (UserRole.ADMIN, UserRole.SUPERADMIN):
        raise AppException(403, ErrorCode.FORBIDDEN, "Only admin can purchase for another user")
    purchase = await service_svc.purchase_service(
        db, service_id, target_id, data.bonus_amount, data.scheduled_at,
        admin_id=current_user.id if current_user.id != target_id else None,
    )
    return ServicePurchaseOut.model_validate(purchase)
