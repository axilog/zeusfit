import uuid

from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.enums import PaymentType
from app.core.exceptions import AppException, ErrorCode
from app.models.product import Product
from app.models.product_purchase import ProductPurchase
from app.services.balance import charge_balance


async def list_products(db: AsyncSession) -> list[Product]:
    result = await db.execute(
        select(Product).where(Product.is_active.is_(True)).order_by(Product.sort_order)
    )
    return list(result.scalars().all())


async def get_product(db: AsyncSession, product_id: uuid.UUID) -> Product | None:
    result = await db.execute(select(Product).where(Product.id == product_id))
    return result.scalar_one_or_none()


async def create_product(db: AsyncSession, data: dict) -> Product:
    product = Product(**data)
    db.add(product)
    await db.flush()
    return product


async def update_product(db: AsyncSession, product_id: uuid.UUID, data: dict) -> Product:
    result = await db.execute(select(Product).where(Product.id == product_id))
    product = result.scalar_one_or_none()
    if not product:
        raise AppException(404, ErrorCode.NOT_FOUND, "Product not found")
    for k, v in data.items():
        if v is not None:
            setattr(product, k, v)
    await db.flush()
    return product


async def delete_product(db: AsyncSession, product_id: uuid.UUID) -> None:
    result = await db.execute(select(Product).where(Product.id == product_id))
    product = result.scalar_one_or_none()
    if not product:
        raise AppException(404, ErrorCode.NOT_FOUND, "Product not found")
    await db.delete(product)
    await db.flush()


async def purchase_product(
    db: AsyncSession,
    product_id: uuid.UUID,
    user_id: uuid.UUID,
    quantity: int,
    bonus_amount: int,
    admin_id: uuid.UUID | None = None,
) -> ProductPurchase:
    result = await db.execute(
        select(Product).where(Product.id == product_id).with_for_update()
    )
    product = result.scalar_one_or_none()
    if not product:
        raise AppException(404, ErrorCode.NOT_FOUND, "Product not found")
    if not product.is_active:
        raise AppException(400, ErrorCode.NOT_FOUND, "Product is not available")

    if product.stock_quantity is not None:
        if product.stock_quantity < quantity:
            raise AppException(400, ErrorCode.OUT_OF_STOCK, f"Only {product.stock_quantity} left in stock")
        product.stock_quantity -= quantity

    total = product.price * quantity
    await charge_balance(
        db, user_id, total, bonus_amount,
        PaymentType.PRODUCT_PURCHASE,
        f"Product purchase: {product.name} x{quantity}",
        reference_type="product",
        admin_id=admin_id,
    )

    purchase = ProductPurchase(
        user_id=user_id,
        product_id=product_id,
        quantity=quantity,
        price_per_unit=product.price,
        price_paid=total - bonus_amount,
        bonus_paid=bonus_amount,
        total_price=total,
        admin_id=admin_id,
    )
    db.add(purchase)
    await db.flush()
    return purchase


async def list_user_product_purchases(db: AsyncSession, user_id: uuid.UUID, page: int, per_page: int) -> tuple[list, int]:
    count_r = await db.execute(
        select(func.count()).select_from(ProductPurchase).where(ProductPurchase.user_id == user_id)
    )
    total = count_r.scalar()
    result = await db.execute(
        select(ProductPurchase, Product)
        .join(Product, ProductPurchase.product_id == Product.id)
        .where(ProductPurchase.user_id == user_id)
        .order_by(ProductPurchase.created_at.desc())
        .offset((page - 1) * per_page).limit(per_page)
    )
    rows = result.all()
    items = []
    for pp, prod in rows:
        items.append({"purchase": pp, "product_name": prod.name})
    return items, total


async def list_all_product_purchases(db: AsyncSession, page: int, per_page: int) -> tuple[list, int]:
    count_r = await db.execute(select(func.count()).select_from(ProductPurchase))
    total = count_r.scalar()
    result = await db.execute(
        select(ProductPurchase, Product)
        .join(Product, ProductPurchase.product_id == Product.id)
        .order_by(ProductPurchase.created_at.desc())
        .offset((page - 1) * per_page).limit(per_page)
    )
    rows = result.all()
    items = []
    for pp, prod in rows:
        items.append({"purchase": pp, "product_name": prod.name})
    return items, total
