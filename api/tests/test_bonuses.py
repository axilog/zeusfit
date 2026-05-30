import pytest
from httpx import AsyncClient

from app.models.user import User


@pytest.mark.asyncio
async def test_get_bonuses(client: AsyncClient, client_auth: dict):
    response = await client.get("/api/bonuses/my", headers=client_auth)
    assert response.status_code == 200
    data = response.json()
    assert "bonus_balance" in data
    assert "streak_days" in data
    assert "streak_multiplier" in data


@pytest.mark.asyncio
async def test_get_streak(client: AsyncClient, client_auth: dict):
    response = await client.get("/api/bonuses/streak/my", headers=client_auth)
    assert response.status_code == 200
    data = response.json()
    assert "streak_days" in data
    assert "multiplier" in data


@pytest.mark.asyncio
async def test_bonus_history(client: AsyncClient, client_auth: dict):
    response = await client.get("/api/bonuses/history/my", headers=client_auth)
    assert response.status_code == 200
    assert "items" in response.json()
