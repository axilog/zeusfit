import uuid
from datetime import datetime

from pydantic import BaseModel, Field


class BasePriceCreate(BaseModel):
    level_id: uuid.UUID
    window_id: uuid.UUID
    price: int = Field(..., gt=0)


class BasePriceUpdate(BaseModel):
    price: int = Field(..., gt=0)


class BasePriceOut(BaseModel):
    id: uuid.UUID
    level_id: uuid.UUID
    window_id: uuid.UUID
    price: int
    level_name: str | None = None
    window_name: str | None = None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}

    @classmethod
    def from_model(cls, bp, level=None, window=None) -> "BasePriceOut":
        return cls(
            id=bp.id,
            level_id=bp.level_id,
            window_id=bp.window_id,
            price=bp.price,
            level_name=level.name if level else None,
            window_name=window.name if window else None,
            created_at=bp.created_at,
            updated_at=bp.updated_at,
        )
