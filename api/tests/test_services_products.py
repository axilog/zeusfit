import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_create_service(client: AsyncClient, superadmin_auth: dict):
    response = await client.post("/api/services", headers=superadmin_auth, json={
        "name": "Массаж",
        "price": 3000,
        "duration_minutes": 60,
        "category": "spa",
    })
    assert response.status_code == 201
    assert response.json()["name"] == "Массаж"


@pytest.mark.asyncio
async def test_list_services(client: AsyncClient, superadmin_auth: dict, client_auth: dict):
    # Create first
    await client.post("/api/services", headers=superadmin_auth, json={
        "name": "Сауна",
        "price": 1000,
    })
    
    # List
    response = await client.get("/api/services", headers=client_auth)
    assert response.status_code == 200
    assert len(response.json()) >= 1


@pytest.mark.asyncio
async def test_create_product(client: AsyncClient, superadmin_auth: dict):
    response = await client.post("/api/products", headers=superadmin_auth, json={
        "name": "Протеин",
        "price": 2500,
        "stock_quantity": 50,
        "category": "nutrition",
    })
    assert response.status_code == 201
    assert response.json()["name"] == "Протеин"


@pytest.mark.asyncio
async def test_purchase_product(
    client: AsyncClient,
    superadmin_auth: dict,
    admin_auth: dict,
    client_auth: dict,
    user_client,
):
    # Create product
    product_response = await client.post("/api/products", headers=superadmin_auth, json={
        "name": "Вода",
        "price": 100,
        "stock_quantity": 100,
    })
    product_id = product_response.json()["id"]
    
    # Top up
    await client.post("/api/balance/top-up", headers=admin_auth, json={
        "user_id": str(user_client.id),
        "amount": 500,
    })
    
    # Purchase
    response = await client.post(f"/api/products/{product_id}/purchase", headers=client_auth, json={
        "quantity": 2,
    })
    assert response.status_code == 201
    assert response.json()["quantity"] == 2
    assert response.json()["total_price"] == 200
