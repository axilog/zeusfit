import uuid

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import PaginationParams, get_current_user
from app.models.user import User
from app.schemas.booking import BookingCreate, BookingOut
from app.schemas.common import PaginatedResponse
from app.services import booking as booking_service

router = APIRouter()


@router.get("/my", response_model=PaginatedResponse[BookingOut])
async def list_my_bookings(
    pagination: PaginationParams = Depends(),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    bookings, total = await booking_service.list_user_bookings(
        db, current_user.id, pagination.page, pagination.per_page
    )
    items = [BookingOut(**b) for b in bookings]
    return PaginatedResponse.create(items, total, pagination.page, pagination.per_page)


@router.post("", response_model=BookingOut, status_code=201)
async def create_booking(
    data: BookingCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    booking = await booking_service.create_booking(db, current_user.id, data.class_id)
    return BookingOut.model_validate(booking)


@router.delete("/{booking_id}", response_model=BookingOut)
async def cancel_booking(
    booking_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    booking = await booking_service.cancel_booking(db, booking_id, current_user.id)
    return BookingOut.model_validate(booking)
