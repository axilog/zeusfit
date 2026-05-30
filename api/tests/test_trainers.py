import pytest
from httpx import AsyncClient

from app.models.user import User


@pytest.mark.asyncio
async def test_list_trainers(client: AsyncClient, client_auth: dict, user_trainer: User):
    response = await client.get("/api/trainers", headers=client_auth)
    assert response.status_code == 200
    trainers = response.json()
    assert len(trainers) >= 1


@pytest.mark.asyncio
async def test_get_trainer(client: AsyncClient, client_auth: dict, user_trainer: User):
    response = await client.get(f"/api/trainers/{user_trainer.id}", headers=client_auth)
    assert response.status_code == 200
    assert response.json()["first_name"] == "Алексей"


@pytest.mark.asyncio
async def test_trainer_schedule(client: AsyncClient, trainer_auth: dict):
    response = await client.get("/api/trainers/me/schedule", headers=trainer_auth)
    assert response.status_code == 200


@pytest.mark.asyncio
async def test_trainer_clients(client: AsyncClient, trainer_auth: dict):
    response = await client.get("/api/trainers/me/clients", headers=trainer_auth)
    assert response.status_code == 200


@pytest.mark.asyncio
async def test_trainer_stats(client: AsyncClient, trainer_auth: dict):
    response = await client.get("/api/trainers/me/stats", headers=trainer_auth)
    assert response.status_code == 200
    data = response.json()
    assert "total_group_classes" in data
    assert "total_pt_sessions" in data
