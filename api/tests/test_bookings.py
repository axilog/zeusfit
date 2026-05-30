import pytest
import pytest_asyncio
from datetime import datetime, timedelta, timezone
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User
from app.models.class_ import Class
from app.models.class_type import ClassType
from app.models.membership import Membership
from app.models.membership_level import MembershipLevel
from app.models.time_window import TimeWindow
from app.models.membership_duration import MembershipDuration
from app.models.base_price import BasePrice
from app.core.enums import ClassStatus, MembershipStatus
from decimal import Decimal
from datetime import date


@pytest_asyncio.fixture
async def active_membership(
    db: AsyncSession,
    user_client: User,
    membership_level_full: MembershipLevel,
    time_window_full: TimeWindow,
    membership_duration_monthly: MembershipDuration,
) -> Membership:
    today = date.today()
    m = Membership(
        user_id=user_client.id,
        level_id=membership_level_full.id,
        window_id=time_window_full.id,
        duration_id=membership_duration_monthly.id,
        base_price_per_period=10000,
        discount_multiplier=Decimal("1.00"),
        total_price=10000,
        money_paid=10000,
        bonus_paid=0,
        period_count=1,
        period_days=30,
        current_period=1,
        start_date=today,
        current_period_start=today,
        current_period_end=today + timedelta(days=30),
        end_date=today + timedelta(days=30),
        reserve=0,
        discount_debt=0,
        status=MembershipStatus.ACTIVE,
    )
    db.add(m)
    await db.commit()
    return m


@pytest_asyncio.fixture
async def scheduled_class(
    db: AsyncSession,
    user_trainer: User,
    class_type_yoga: ClassType,
) -> Class:
    start = datetime.now(timezone.utc) + timedelta(days=1, hours=10)
    end = start + timedelta(hours=1)
    cls = Class(
        class_type_id=class_type_yoga.id,
        trainer_id=user_trainer.id,
        start_time=start,
        end_time=end,
        capacity=20,
        status=ClassStatus.SCHEDULED,
    )
    db.add(cls)
    await db.commit()
    return cls


@pytest.mark.asyncio
async def test_create_booking(
    client: AsyncClient,
    client_auth: dict,
    active_membership: Membership,
    scheduled_class: Class,
):
    response = await client.post("/api/bookings", headers=client_auth, json={
        "class_id": str(scheduled_class.id),
    })
    assert response.status_code == 201
    assert response.json()["status"] == "confirmed"


@pytest.mark.asyncio
async def test_booking_without_membership(
    client: AsyncClient,
    client_auth: dict,
    scheduled_class: Class,
):
    response = await client.post("/api/bookings", headers=client_auth, json={
        "class_id": str(scheduled_class.id),
    })
    assert response.status_code == 400
    assert response.json()["error_code"] == "MEMBERSHIP_REQUIRED"


@pytest.mark.asyncio
async def test_cancel_booking(
    client: AsyncClient,
    client_auth: dict,
    active_membership: Membership,
    scheduled_class: Class,
):
    # Create booking
    create_response = await client.post("/api/bookings", headers=client_auth, json={
        "class_id": str(scheduled_class.id),
    })
    booking_id = create_response.json()["id"]
    
    # Cancel
    response = await client.delete(f"/api/bookings/{booking_id}", headers=client_auth)
    assert response.status_code == 200
    assert response.json()["status"] == "cancelled"


@pytest.mark.asyncio
async def test_double_booking_idempotent(
    client: AsyncClient,
    client_auth: dict,
    active_membership: Membership,
    scheduled_class: Class,
):
    # First booking
    response1 = await client.post("/api/bookings", headers=client_auth, json={
        "class_id": str(scheduled_class.id),
    })
    booking_id1 = response1.json()["id"]
    
    # Second booking - should return same
    response2 = await client.post("/api/bookings", headers=client_auth, json={
        "class_id": str(scheduled_class.id),
    })
    booking_id2 = response2.json()["id"]
    
    assert booking_id1 == booking_id2
