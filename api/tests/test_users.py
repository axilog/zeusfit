import pytest
from httpx import AsyncClient

from app.models.user import User


@pytest.mark.asyncio
async def test_update_me(client: AsyncClient, client_auth: dict):
    response = await client.patch("/api/users/me", headers=client_auth, json={
        "email": "test@example.com",
        "bio": "Test bio",
    })
    assert response.status_code == 200
    assert response.json()["email"] == "test@example.com"


@pytest.mark.asyncio
async def test_update_privacy(client: AsyncClient, client_auth: dict):
    response = await client.patch("/api/users/me/privacy", headers=client_auth, json={
        "show_last_name": False,
    })
    assert response.status_code == 200
    assert response.json()["show_last_name"] is False


@pytest.mark.asyncio
async def test_get_referral(client: AsyncClient, client_auth: dict):
    response = await client.get("/api/users/me/referral", headers=client_auth)
    assert response.status_code == 200
    assert "referral_code" in response.json()
    assert "referral_link" in response.json()


@pytest.mark.asyncio
async def test_list_users_admin(client: AsyncClient, admin_auth: dict, user_client: User):
    response = await client.get("/api/users", headers=admin_auth)
    assert response.status_code == 200
    assert response.json()["total"] >= 1


@pytest.mark.asyncio
async def test_list_users_client_forbidden(client: AsyncClient, client_auth: dict):
    response = await client.get("/api/users", headers=client_auth)
    assert response.status_code == 403


@pytest.mark.asyncio
async def test_create_user_by_superadmin(client: AsyncClient, superadmin_auth: dict):
    response = await client.post("/api/users", headers=superadmin_auth, json={
        "phone": "+79006666666",
        "password": "newuser123",
        "first_name": "Новый",
        "last_name": "Админ",
        "gender": "female",
        "date_of_birth": "1992-06-15",
        "role": "admin",
    })
    assert response.status_code == 201
    assert response.json()["role"] == "admin"


@pytest.mark.asyncio
async def test_admin_cannot_create_admin(client: AsyncClient, admin_auth: dict):
    response = await client.post("/api/users", headers=admin_auth, json={
        "phone": "+79007777777",
        "password": "test123",
        "first_name": "Test",
        "last_name": "Admin",
        "gender": "male",
        "date_of_birth": "1990-01-01",
        "role": "admin",
    })
    assert response.status_code == 403


@pytest.mark.asyncio
async def test_block_user(client: AsyncClient, admin_auth: dict, user_client: User):
    response = await client.post(f"/api/users/{user_client.id}/block", headers=admin_auth)
    assert response.status_code == 200
    assert response.json()["status"] == "blocked"


@pytest.mark.asyncio
async def test_blocked_user_cannot_login(client: AsyncClient, admin_auth: dict, user_client: User):
    # Block user
    await client.post(f"/api/users/{user_client.id}/block", headers=admin_auth)
    
    # Try to login
    response = await client.post("/api/auth/login", json={
        "phone": "+79001234567",
        "password": "password123",
    })
    assert response.status_code == 403
    assert response.json()["error_code"] == "USER_BLOCKED"
