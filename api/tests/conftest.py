import asyncio
from datetime import date, datetime, timezone, timedelta
from typing import AsyncGenerator
import uuid

import pytest
import pytest_asyncio
from httpx import AsyncClient, ASGITransport
from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine, async_sessionmaker

from app.core.config import settings
from app.core.database import get_db
from app.core.security import hash_password
from app.core.enums import UserRole, UserStatus, Gender
from app.models import Base
from app.models.user import User
from app.models.club_settings import ClubSettings
from app.models.membership_level import MembershipLevel
from app.models.time_window import TimeWindow
from app.models.membership_duration import MembershipDuration
from app.models.base_price import BasePrice
from app.models.class_type import ClassType
from main import app

# Test database
TEST_DATABASE_URL = settings.DATABASE_URL.replace("zeus_fitness", "zeus_fitness_test")

engine_test = create_async_engine(TEST_DATABASE_URL, echo=False)
async_session_test = async_sessionmaker(engine_test, class_=AsyncSession, expire_on_commit=False)


async def override_get_db() -> AsyncGenerator[AsyncSession, None]:
    async with async_session_test() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise


app.dependency_overrides[get_db] = override_get_db


@pytest.fixture(scope="session")
def event_loop():
    loop = asyncio.get_event_loop_policy().new_event_loop()
    yield loop
    loop.close()


@pytest_asyncio.fixture(scope="function")
async def db() -> AsyncGenerator[AsyncSession, None]:
    async with engine_test.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    
    async with async_session_test() as session:
        yield session
    
    async with engine_test.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)


@pytest_asyncio.fixture(scope="function")
async def client() -> AsyncGenerator[AsyncClient, None]:
    from app.core.rate_limiter import auth_rate_limiter
    
    async with engine_test.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    
    # Reset rate limiter before each test
    auth_rate_limiter._calls.clear()
    
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        yield ac
    
    async with engine_test.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)


@pytest_asyncio.fixture
async def club_settings(db: AsyncSession) -> ClubSettings:
    cs = ClubSettings(key="default")
    db.add(cs)
    await db.commit()
    return cs


@pytest_asyncio.fixture
async def membership_level_basic(db: AsyncSession) -> MembershipLevel:
    level = MembershipLevel(
        name="Базовый",
        slug="basic",
        group_access=False,
        is_active=True,
    )
    db.add(level)
    await db.commit()
    return level


@pytest_asyncio.fixture
async def membership_level_full(db: AsyncSession) -> MembershipLevel:
    level = MembershipLevel(
        name="Полный",
        slug="full",
        group_access=True,
        is_active=True,
    )
    db.add(level)
    await db.commit()
    return level


@pytest_asyncio.fixture
async def time_window_morning(db: AsyncSession) -> TimeWindow:
    from datetime import time
    window = TimeWindow(
        name="Утренний",
        slug="morning",
        start_time=time(6, 0),
        end_time=time(10, 0),
        is_full_day=False,
        is_active=True,
    )
    db.add(window)
    await db.commit()
    return window


@pytest_asyncio.fixture
async def time_window_full(db: AsyncSession) -> TimeWindow:
    from datetime import time
    window = TimeWindow(
        name="Полный день",
        slug="full_day",
        start_time=time(6, 0),
        end_time=time(0, 0),
        is_full_day=True,
        is_active=True,
    )
    db.add(window)
    await db.commit()
    return window


@pytest_asyncio.fixture
async def membership_duration_monthly(db: AsyncSession) -> MembershipDuration:
    from decimal import Decimal
    duration = MembershipDuration(
        name="Месячный",
        slug="monthly",
        period_count=1,
        discount_multiplier=Decimal("1.00"),
        is_active=True,
    )
    db.add(duration)
    await db.commit()
    return duration


@pytest_asyncio.fixture
async def base_price(
    db: AsyncSession,
    membership_level_full: MembershipLevel,
    time_window_full: TimeWindow,
) -> BasePrice:
    bp = BasePrice(
        level_id=membership_level_full.id,
        window_id=time_window_full.id,
        price=10000,
    )
    db.add(bp)
    await db.commit()
    return bp


@pytest_asyncio.fixture
async def class_type_yoga(db: AsyncSession) -> ClassType:
    ct = ClassType(
        name="Йога",
        slug="yoga",
        is_active=True,
    )
    db.add(ct)
    await db.commit()
    return ct


@pytest_asyncio.fixture
async def user_client(db: AsyncSession, club_settings: ClubSettings) -> User:
    user = User(
        phone="+79001234567",
        password_hash=hash_password("password123"),
        first_name="Иван",
        last_name="Петров",
        gender=Gender.MALE,
        date_of_birth=date(1990, 5, 15),
        role=UserRole.CLIENT,
        status=UserStatus.ACTIVE,
        referral_code="CLIENT001",
    )
    db.add(user)
    await db.commit()
    return user


@pytest_asyncio.fixture
async def user_trainer(db: AsyncSession, club_settings: ClubSettings) -> User:
    user = User(
        phone="+79002222222",
        password_hash=hash_password("trainer123"),
        first_name="Алексей",
        last_name="Тренеров",
        gender=Gender.MALE,
        date_of_birth=date(1985, 3, 20),
        role=UserRole.TRAINER,
        status=UserStatus.ACTIVE,
        referral_code="TRAINER01",
    )
    db.add(user)
    await db.commit()
    return user


@pytest_asyncio.fixture
async def user_admin(db: AsyncSession, club_settings: ClubSettings) -> User:
    user = User(
        phone="+79003333333",
        password_hash=hash_password("admin123"),
        first_name="Админ",
        last_name="Админов",
        gender=Gender.MALE,
        date_of_birth=date(1980, 1, 1),
        role=UserRole.ADMIN,
        status=UserStatus.ACTIVE,
        referral_code="ADMIN0001",
    )
    db.add(user)
    await db.commit()
    return user


@pytest_asyncio.fixture
async def user_superadmin(db: AsyncSession, club_settings: ClubSettings) -> User:
    user = User(
        phone="+79004444444",
        password_hash=hash_password("super123"),
        first_name="Супер",
        last_name="Админ",
        gender=Gender.MALE,
        date_of_birth=date(1975, 6, 15),
        role=UserRole.SUPERADMIN,
        status=UserStatus.ACTIVE,
        referral_code="SUPER0001",
    )
    db.add(user)
    await db.commit()
    return user


async def get_auth_header(client: AsyncClient, phone: str, password: str) -> dict:
    response = await client.post("/api/auth/login", json={
        "phone": phone,
        "password": password,
    })
    if response.status_code != 200:
        raise Exception(f"Login failed: {response.text}")
    token = response.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


@pytest_asyncio.fixture
async def client_auth(client: AsyncClient, user_client: User) -> dict:
    return await get_auth_header(client, "+79001234567", "password123")


@pytest_asyncio.fixture
async def trainer_auth(client: AsyncClient, user_trainer: User) -> dict:
    return await get_auth_header(client, "+79002222222", "trainer123")


@pytest_asyncio.fixture
async def admin_auth(client: AsyncClient, user_admin: User) -> dict:
    return await get_auth_header(client, "+79003333333", "admin123")


@pytest_asyncio.fixture
async def superadmin_auth(client: AsyncClient, user_superadmin: User) -> dict:
    return await get_auth_header(client, "+79004444444", "super123")
