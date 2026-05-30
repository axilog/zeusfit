import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User
from app.models.membership import Membership
from app.models.membership_level import MembershipLevel
from app.models.time_window import TimeWindow
from app.models.membership_duration import MembershipDuration
from app.models.base_price import BasePrice


@pytest.mark.asyncio
async def test_membership_options(
    client: AsyncClient,
    client_auth: dict,
    membership_level_full: MembershipLevel,
    time_window_full: TimeWindow,
    membership_duration_monthly: MembershipDuration,
    base_price: BasePrice,
):
    response = await client.get("/api/membership-options", headers=client_auth)
    assert response.status_code == 200
    options = response.json()
    assert len(options) >= 1


@pytest.mark.asyncio
async def test_purchase_membership(
    client: AsyncClient,
    admin_auth: dict,
    user_client: User,
    membership_level_full: MembershipLevel,
    time_window_full: TimeWindow,
    membership_duration_monthly: MembershipDuration,
    base_price: BasePrice,
    db: AsyncSession,
):
    # Top up balance first
    await client.post("/api/balance/top-up", headers=admin_auth, json={
        "user_id": str(user_client.id),
        "amount": 15000,
    })
    
    # Purchase
    response = await client.post("/api/memberships/purchase", headers=admin_auth, json={
        "user_id": str(user_client.id),
        "level_id": str(membership_level_full.id),
        "window_id": str(time_window_full.id),
        "duration_id": str(membership_duration_monthly.id),
        "bonus_amount": 0,
    })
    assert response.status_code == 201
    data = response.json()
    assert data["status"] == "active"
    assert data["total_price"] == 10000


@pytest.mark.asyncio
async def test_purchase_membership_insufficient_balance(
    client: AsyncClient,
    client_auth: dict,
    user_client: User,
    membership_level_full: MembershipLevel,
    time_window_full: TimeWindow,
    membership_duration_monthly: MembershipDuration,
    base_price: BasePrice,
):
    response = await client.post("/api/memberships/purchase", headers=client_auth, json={
        "level_id": str(membership_level_full.id),
        "window_id": str(time_window_full.id),
        "duration_id": str(membership_duration_monthly.id),
    })
    assert response.status_code == 400
    assert response.json()["error_code"] == "INSUFFICIENT_BALANCE"


@pytest.mark.asyncio
async def test_get_my_membership(
    client: AsyncClient,
    admin_auth: dict,
    client_auth: dict,
    user_client: User,
    membership_level_full: MembershipLevel,
    time_window_full: TimeWindow,
    membership_duration_monthly: MembershipDuration,
    base_price: BasePrice,
):
    # Setup: top up and purchase
    await client.post("/api/balance/top-up", headers=admin_auth, json={
        "user_id": str(user_client.id),
        "amount": 15000,
    })
    await client.post("/api/memberships/purchase", headers=client_auth, json={
        "level_id": str(membership_level_full.id),
        "window_id": str(time_window_full.id),
        "duration_id": str(membership_duration_monthly.id),
    })
    
    # Get
    response = await client.get("/api/memberships/my", headers=client_auth)
    assert response.status_code == 200
    assert response.json()["status"] == "active"
