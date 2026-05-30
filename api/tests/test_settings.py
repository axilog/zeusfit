import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_get_settings(client: AsyncClient, superadmin_auth: dict):
    response = await client.get("/api/settings", headers=superadmin_auth)
    assert response.status_code == 200
    data = response.json()
    assert "checkin_bonus" in data
    assert "group_class_bonus" in data


@pytest.mark.asyncio
async def test_update_settings(client: AsyncClient, superadmin_auth: dict):
    response = await client.patch("/api/settings", headers=superadmin_auth, json={
        "checkin_bonus": 30,
    })
    assert response.status_code == 200
    assert response.json()["checkin_bonus"] == 30


@pytest.mark.asyncio
async def test_client_cannot_get_settings(client: AsyncClient, client_auth: dict):
    response = await client.get("/api/settings", headers=client_auth)
    assert response.status_code == 403
