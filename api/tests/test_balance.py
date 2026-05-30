import pytest
from httpx import AsyncClient

from app.models.user import User


@pytest.mark.asyncio
async def test_get_balance(client: AsyncClient, client_auth: dict):
    response = await client.get("/api/balance/my", headers=client_auth)
    assert response.status_code == 200
    data = response.json()
    assert "balance" in data
    assert "bonus_balance" in data


@pytest.mark.asyncio
async def test_admin_topup(
    client: AsyncClient,
    admin_auth: dict,
    user_client: User,
):
    response = await client.post("/api/balance/top-up", headers=admin_auth, json={
        "user_id": str(user_client.id),
        "amount": 5000,
    })
    assert response.status_code == 201
    assert response.json()["amount"] == 5000


@pytest.mark.asyncio
async def test_self_topup(client: AsyncClient, client_auth: dict):
    response = await client.post("/api/balance/top-up/self", headers=client_auth, json={
        "amount": 1000,
    })
    assert response.status_code == 201


@pytest.mark.asyncio
async def test_balance_history(
    client: AsyncClient,
    admin_auth: dict,
    client_auth: dict,
    user_client: User,
):
    # Top up first
    await client.post("/api/balance/top-up", headers=admin_auth, json={
        "user_id": str(user_client.id),
        "amount": 5000,
    })
    
    # Get history
    response = await client.get("/api/balance/history/my", headers=client_auth)
    assert response.status_code == 200
    assert response.json()["total"] >= 1
