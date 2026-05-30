from datetime import date

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import require_role
from app.core.enums import UserRole
from app.models.user import User
from app.schemas.report import AttendanceReportOut, SummaryReportOut, RevenueTrendOut
from app.services import report as report_service

router = APIRouter()


@router.get("/attendance", response_model=AttendanceReportOut)
async def attendance_report(
    period_start: date = Query(...),
    period_end: date = Query(...),
    current_user: User = Depends(require_role(UserRole.ADMIN, UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    data = await report_service.get_attendance_report(db, period_start, period_end)
    return AttendanceReportOut(**data)


@router.get("/summary", response_model=SummaryReportOut)
async def summary_report(
    current_user: User = Depends(require_role(UserRole.ADMIN, UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    data = await report_service.get_summary_report(db)
    return SummaryReportOut(**data)


@router.get("/revenue-trend", response_model=list[RevenueTrendOut])
async def revenue_trend(
    months: int = Query(6, ge=1, le=24),
    current_user: User = Depends(require_role(UserRole.ADMIN, UserRole.SUPERADMIN)),
    db: AsyncSession = Depends(get_db),
):
    data = await report_service.get_revenue_trend(db, months)
    return [RevenueTrendOut(**item) for item in data]
