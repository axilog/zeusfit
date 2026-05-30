import uuid
from datetime import datetime

from pydantic import BaseModel, Field


class ProductCreate(BaseModel):
    name: str = Field(..., max_length=200)
    description: str | None = None
    category: str | None = None
    price: int = Field(..., gt=0)
    stock_quantity: int | None = None
    is_active: bool = True
    sort_order: int = 0


class ProductUpdate(BaseModel):
    name: str | None = None
    description: str | None = None
    category: str | None = None
    price: int | None = Field(None, gt=0)
    stock_quantity: int | None = None
    is_active: bool | None = None
    sort_order: int | None = None


class ProductOut(BaseModel):
    id: uuid.UUID
    name: str
    description: str | None
    category: str | None
    price: int
    stock_quantity: int | None
    is_active: bool
    sort_order: int
    created_at: datetime

    model_config = {"from_attributes": True}


class ProductPurchaseIn(BaseModel):
    quantity: int = Field(default=1, gt=0)
    bonus_amount: int = Field(default=0, ge=0)
    user_id: uuid.UUID | None = None


class ProductPurchaseOut(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    product_id: uuid.UUID
    product_name: str | None = None
    quantity: int
    price_per_unit: int
    price_paid: int
    bonus_paid: int
    total_price: int
    created_at: datetime

    model_config = {"from_attributes": True}
