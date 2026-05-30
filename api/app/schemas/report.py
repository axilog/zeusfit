from datetime import date

from pydantic import BaseModel


class AttendanceReportOut(BaseModel):
    period_start: date
    period_end: date
    total_check_ins: int
    unique_visitors: int
    total_group_bookings: int
    total_group_attended: int
    total_group_no_shows: int
    total_pt_sessions: int
    total_pt_completed: int


class SummaryReportOut(BaseModel):
    total_active_members: int
    total_active_memberships: int
    total_frozen_memberships: int
    total_trainers: int
    total_classes_this_month: int
    revenue_this_month: int


class RevenueTrendOut(BaseModel):
    month: str  # YYYY-MM format
    revenue: int
