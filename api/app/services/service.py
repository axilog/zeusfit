import uuid

from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.enums import PaymentType, ServicePurchaseStatus
from app.core.exceptions import AppException, ErrorCode
from app.models.service import Service
from app.models.service_purchase import ServicePurchase
from app.models.user import User
from app.services.balance import charge_balance


async def list_services(db: AsyncSession) -> list[Service]:
    result = await db.execute(
        select(Service).where(Service.is_active.is_(True)).order_by(Service.sort_order)
    )
    return list(result.scalars().all())


async def get_service(db: AsyncSession, service_id: uuid.UUID) -> Service | None:
    result = await db.execute(select(Service).where(Service.id == service_id))
    return result.scalar_one_or_none()


async def create_service(db: AsyncSession, data: dict) -> Service:
    svc = Service(**data)
    db.add(svc)
    await db.flush()
    return svc


async def update_service(db: AsyncSession, service_id: uuid.UUID, data: dict) -> Service:
    result = await db.execute(select(Service).where(Service.id == service_id))
    svc = result.scalar_one_or_none()
    if not svc:
        raise AppException(404, ErrorCode.NOT_FOUND, "Service not found")
    for k, v in data.items():
        if v is not None:
            setattr(svc, k, v)
    await db.flush()
    return svc


async def delete_service(db: AsyncSession, service_id: uuid.UUID) -> None:
    result = await db.execute(select(Service).where(Service.id == service_id))
    svc = result.scalar_one_or_none()
    if not svc:
        raise AppException(404, ErrorCode.NOT_FOUND, "Service not found")
    await db.delete(svc)
    await db.flush()


async def purchase_service(
    db: AsyncSession,
    service_id: uuid.UUID,
    user_id: uuid.UUID,
    bonus_amount: int,
    scheduled_at=None,
    admin_id: uuid.UUID | None = None,
) -> ServicePurchase:
    svc = await get_service(db, service_id)
    if not svc:
        raise AppException(404, ErrorCode.NOT_FOUND, "Service not found")
    if not svc.is_active:
        raise AppException(400, ErrorCode.NOT_FOUND, "Service is not available")

    total = svc.price
    await charge_balance(
        db, user_id, total, bonus_amount,
        PaymentType.SERVICE_PURCHASE,
        f"Service purchase: {svc.name}",
        reference_type="service",
        admin_id=admin_id,
    )

    purchase = ServicePurchase(
        user_id=user_id,
        service_id=service_id,
        price_paid=total - bonus_amount,
        bonus_paid=bonus_amount,
        total_price=total,
        scheduled_at=scheduled_at,
        status=ServicePurchaseStatus.PURCHASED,
        admin_id=admin_id,
    )
    db.add(purchase)
    await db.flush()
    return purchase


async def list_user_service_purchases(db: AsyncSession, user_id: uuid.UUID, page: int, per_page: int) -> tuple[list, int]:
    count_r = await db.execute(
        select(func.count()).select_from(ServicePurchase).where(ServicePurchase.user_id == user_id)
    )
    total = count_r.scalar()
    result = await db.execute(
        select(ServicePurchase, Service)
        .join(Service, ServicePurchase.service_id == Service.id)
        .where(ServicePurchase.user_id == user_id)
        .order_by(ServicePurchase.created_at.desc())
        .offset((page - 1) * per_page).limit(per_page)
    )
    rows = result.all()
    items = []
    for sp, svc in rows:
        items.append({
            "purchase": sp,
            "service_name": svc.name,
        })
    return items, total


async def list_all_service_purchases(db: AsyncSession, page: int, per_page: int) -> tuple[list, int]:
    count_r = await db.execute(select(func.count()).select_from(ServicePurchase))
    total = count_r.scalar()
    result = await db.execute(
        select(ServicePurchase, Service)
        .join(Service, ServicePurchase.service_id == Service.id)
        .order_by(ServicePurchase.created_at.desc())
        .offset((page - 1) * per_page).limit(per_page)
    )
    rows = result.all()
    items = []
    for sp, svc in rows:
        items.append({"purchase": sp, "service_name": svc.name})
    return items, total
