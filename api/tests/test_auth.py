import pytest
from httpx import AsyncClient

from app.models.user import User


@pytest.mark.asyncio
async def test_register_success(client: AsyncClient, club_settings):
    response = await client.post("/api/auth/register", json={
        "phone": "+79005555555",
        "password": "newpassword",
        "first_name": "Новый",
        "last_name": "Пользователь",
        "gender": "male",
        "date_of_birth": "1995-01-01",
    })
    assert response.status_code == 201
    data = response.json()
    assert data["phone"] == "+79005555555"
    assert data["first_name"] == "Новый"
    assert data["role"] == "client"


@pytest.mark.asyncio
async def test_register_duplicate_phone(client: AsyncClient, user_client: User):
    response = await client.post("/api/auth/register", json={
        "phone": "+79001234567",
        "password": "password123",
        "first_name": "Дубль",
        "last_name": "Телефон",
        "gender": "male",
        "date_of_birth": "1990-01-01",
    })
    assert response.status_code == 409
    assert response.json()["error_code"] == "ALREADY_EXISTS"


@pytest.mark.asyncio
async def test_login_success(client: AsyncClient, user_client: User):
    response = await client.post("/api/auth/login", json={
        "phone": "+79001234567",
        "password": "password123",
    })
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert "refresh_token" in data
    assert data["role"] == "client"


@pytest.mark.asyncio
async def test_login_wrong_password(client: AsyncClient, user_client: User):
    response = await client.post("/api/auth/login", json={
        "phone": "+79001234567",
        "password": "wrongpassword",
    })
    assert response.status_code == 401
    assert response.json()["error_code"] == "INVALID_CREDENTIALS"


@pytest.mark.asyncio
async def test_login_nonexistent_user(client: AsyncClient, club_settings):
    response = await client.post("/api/auth/login", json={
        "phone": "+79009999999",
        "password": "password123",
    })
    assert response.status_code == 401


@pytest.mark.asyncio
async def test_refresh_token(client: AsyncClient, user_client: User):
    # Login first
    login_response = await client.post("/api/auth/login", json={
        "phone": "+79001234567",
        "password": "password123",
    })
    refresh_token = login_response.json()["refresh_token"]
    
    # Refresh
    response = await client.post("/api/auth/refresh", json={
        "refresh_token": refresh_token,
    })
    assert response.status_code == 200
    assert "access_token" in response.json()


@pytest.mark.asyncio
async def test_logout(client: AsyncClient, client_auth: dict):
    response = await client.post("/api/auth/logout", headers=client_auth)
    assert response.status_code == 200
    
    # Token should be blacklisted
    response = await client.get("/api/users/me", headers=client_auth)
    assert response.status_code == 401


@pytest.mark.asyncio
async def test_get_me(client: AsyncClient, client_auth: dict, user_client: User):
    response = await client.get("/api/users/me", headers=client_auth)
    assert response.status_code == 200
    data = response.json()
    assert data["phone"] == "+79001234567"
    assert data["first_name"] == "Иван"
