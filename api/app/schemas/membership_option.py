import uuid
from decimal import Decimal

from pydantic import BaseModel


class MembershipOptionOut(BaseModel):
    level_id: uuid.UUID
    level_name: str
    level_slug: str
    group_access: bool
    window_id: uuid.UUID
    window_name: str
    window_slug: str
    start_time: str
    end_time: str
    duration_id: uuid.UUID
    duration_name: str
    duration_slug: str
    period_count: int
    discount_multiplier: Decimal
    base_price_per_period: int
    total_price: int
    total_without_discount: int
    discount: int
    is_featured: bool = False
    override_name: str | None = None
    override_description: str | None = None
