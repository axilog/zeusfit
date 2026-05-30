import pytest
from datetime import datetime, timedelta, timezone
from httpx import AsyncClient

from app.models.user import User
from app.models.class_type import ClassType


@pytest.mark.asyncio
async def test_create_class(
    client: AsyncClient,
    admin_auth: dict,
    user_trainer: User,
    class_type_yoga: ClassType,
):
    start = datetime.now(timezone.utc) + timedelta(days=1)
    end = start + timedelta(hours=1)
    
    response = await client.post("/api/classes", headers=admin_auth, json={
        "class_type_id": str(class_type_yoga.id),
        "trainer_id": str(user_trainer.id),
        "start_time": start.isoformat(),
        "end_time": end.isoformat(),
        "capacity": 20,
        "location": "Зал 1",
    })
    assert response.status_code == 201
    data = response.json()
    assert data["capacity"] == 20
    assert data["status"] == "scheduled"


@pytest.mark.asyncio
async def test_list_classes(
    client: AsyncClient,
    admin_auth: dict,
    client_auth: dict,
    user_trainer: User,
    class_type_yoga: ClassType,
):
    # Create a class first
    start = datetime.now(timezone.utc) + timedelta(days=1)
    end = start + timedelta(hours=1)
    await client.post("/api/classes", headers=admin_auth, json={
        "class_type_id": str(class_type_yoga.id),
        "trainer_id": str(user_trainer.id),
        "start_time": start.isoformat(),
        "end_time": end.isoformat(),
        "capacity": 20,
    })
    
    # List
    response = await client.get("/api/classes", headers=client_auth)
    assert response.status_code == 200
    assert response.json()["total"] >= 1


@pytest.mark.asyncio
async def test_client_cannot_create_class(
    client: AsyncClient,
    client_auth: dict,
    user_trainer: User,
    class_type_yoga: ClassType,
):
    start = datetime.now(timezone.utc) + timedelta(days=1)
    end = start + timedelta(hours=1)
    
    response = await client.post("/api/classes", headers=client_auth, json={
        "class_type_id": str(class_type_yoga.id),
        "trainer_id": str(user_trainer.id),
        "start_time": start.isoformat(),
        "end_time": end.isoformat(),
        "capacity": 20,
    })
    assert response.status_code == 403
