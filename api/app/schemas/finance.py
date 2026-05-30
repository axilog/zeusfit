from datetime import date

from pydantic import BaseModel, Field


class RevenueOut(BaseModel):
    period_start: date
    period_end: date
    total_revenue: int
    membership_revenue: int
    pt_revenue: int
    service_revenue: int
    product_revenue: int
    top_ups: int


class SalaryCalculateIn(BaseModel):
    trainer_id: str
    year: int
    month: int = Field(..., ge=1, le=12)
