import uuid

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import PaginationParams, get_current_user, require_role
from app.core.enums import UserRole
from app.core.exceptions import AppException, ErrorCode
from app.models.user import User
from app.schemas.common import MessageResponse, PaginatedResponse
from app.schemas.product import ProductCreate, ProductOut, ProductPurchaseIn, ProductPurchaseOut, ProductUpdate
from app.services import product as product_svc

router = APIRouter()


@router.get("", response_model=list[ProductOut])
async def list_products(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    products = await product_svc.list_products(db)
    return [ProductOut.model_validate(p) for p in products]


@router.get("/{product_id}", response_model=ProductOut)
async def get_product(
    product_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    product = await product_svc.get_product(db, product_id)
    if not product:
        raise AppException(404, ErrorCode.NOT_FOUND, "Product not found")
    return ProductOut.model_validate(product)


@router.post("", response_model=ProductOut, status_code=201)
async def create_product(
    data: ProductCreate,
    current_user: User = Depends(require_role(UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    product = await product_svc.create_product(db, data.model_dump())
    return ProductOut.model_validate(product)


@router.patch("/{product_id}", response_model=ProductOut)
async def update_product(
    product_id: uuid.UUID,
    data: ProductUpdate,
    current_user: User = Depends(require_role(UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    product = await product_svc.update_product(db, product_id, data.model_dump(exclude_unset=True))
    return ProductOut.model_validate(product)


@router.delete("/{product_id}", response_model=MessageResponse)
async def delete_product(
    product_id: uuid.UUID,
    current_user: User = Depends(require_role(UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    await product_svc.delete_product(db, product_id)
    return MessageResponse(message="Product deleted")


@router.post("/{product_id}/purchase", response_model=ProductPurchaseOut, status_code=201)
async def purchase_product(
    product_id: uuid.UUID,
    data: ProductPurchaseIn,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    target_id = data.user_id or current_user.id
    if data.user_id and current_user.role not in (UserRole.ADMIN, UserRole.SUPERADMIN):
        raise AppException(403, ErrorCode.FORBIDDEN, "Only admin can purchase for another user")
    purchase = await product_svc.purchase_product(
        db, product_id, target_id, data.quantity, data.bonus_amount,
        admin_id=current_user.id if current_user.id != target_id else None,
    )
    return ProductPurchaseOut.model_validate(purchase)
