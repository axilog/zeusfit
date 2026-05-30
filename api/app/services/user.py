import uuid

from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.enums import UserRole, UserStatus
from app.core.exceptions import AppException, ErrorCode
from app.core.security import hash_password
from app.models.referral import Referral
from app.models.user import User
from app.services.audit import log_action


async def get_user_by_id(db: AsyncSession, user_id: uuid.UUID) -> User | None:
    result = await db.execute(
        select(User).where(User.id == user_id, User.deleted_at.is_(None))
    )
    return result.scalar_one_or_none()


async def list_users(
    db: AsyncSession, page: int, per_page: int,
    role: UserRole | None = None,
    status: UserStatus | None = None,
    search: str | None = None,
) -> tuple[list[User], int]:
    query = select(User).where(User.deleted_at.is_(None))
    count_query = select(func.count()).select_from(User).where(User.deleted_at.is_(None))

    if role:
        query = query.where(User.role == role)
        count_query = count_query.where(User.role == role)
    if status:
        query = query.where(User.status == status)
        count_query = count_query.where(User.status == status)
    if search:
        search_filter = User.first_name.ilike(f"%{search}%") | User.last_name.ilike(f"%{search}%") | User.phone.ilike(f"%{search}%")
        query = query.where(search_filter)
        count_query = count_query.where(search_filter)

    total_result = await db.execute(count_query)
    total = total_result.scalar()

    query = query.order_by(User.created_at.desc()).offset((page - 1) * per_page).limit(per_page)
    result = await db.execute(query)
    users = list(result.scalars().all())

    return users, total


async def create_user_by_admin(db: AsyncSession, data: dict, actor: User) -> User:
    role = data.get("role", UserRole.CLIENT)

    if actor.role == UserRole.ADMIN and role not in (UserRole.CLIENT, UserRole.TRAINER):
        raise AppException(403, ErrorCode.FORBIDDEN, "Admin can only create clients and trainers")
    if actor.role == UserRole.SUPERADMIN and role == UserRole.SUPERADMIN:
        raise AppException(403, ErrorCode.FORBIDDEN, "Cannot create superadmin")

    from app.services.auth import register_user
    user_data = {**data, "role": role}
    user = await register_user.__wrapped__(db, user_data) if hasattr(register_user, '__wrapped__') else None

    if user is None:
        import secrets
        result = await db.execute(
            select(User).where(User.phone == data["phone"], User.deleted_at.is_(None))
        )
        if result.scalar_one_or_none():
            raise AppException(409, ErrorCode.ALREADY_EXISTS, "Phone already registered")

        referral_code = secrets.token_urlsafe(8)[:10].upper()
        user = User(
            phone=data["phone"],
            password_hash=hash_password(data["password"]),
            first_name=data["first_name"],
            last_name=data["last_name"],
            gender=data["gender"],
            date_of_birth=data["date_of_birth"],
            email=data.get("email"),
            role=role,
            status=UserStatus.ACTIVE,
            referral_code=referral_code,
        )
        db.add(user)
        await db.flush()

    await log_action(db, actor.id, "create_user", "user", user.id, {"role": role.value})
    return user


async def update_user_self(db: AsyncSession, user: User, data: dict) -> User:
    allowed = {"email", "photo_url", "social_links"}
    if user.role == UserRole.TRAINER:
        allowed.update({"bio", "specializations"})

    for key, value in data.items():
        if key in allowed and value is not None:
            setattr(user, key, value)

    await db.flush()
    return user


async def update_user_by_admin(db: AsyncSession, user_id: uuid.UUID, data: dict, actor: User) -> User:
    user = await get_user_by_id(db, user_id)
    if not user:
        raise AppException(404, ErrorCode.NOT_FOUND, "User not found")

    if data.get("phone") and data["phone"] != user.phone:
        existing = await db.execute(
            select(User).where(User.phone == data["phone"], User.deleted_at.is_(None), User.id != user_id)
        )
        if existing.scalar_one_or_none():
            raise AppException(409, ErrorCode.ALREADY_EXISTS, "Phone already in use")

    for key, value in data.items():
        if value is not None and hasattr(user, key):
            setattr(user, key, value)

    await db.flush()
    await log_action(db, actor.id, "update_user", "user", user_id, data)
    return user


async def block_user(db: AsyncSession, user_id: uuid.UUID, actor: User) -> User:
    user = await get_user_by_id(db, user_id)
    if not user:
        raise AppException(404, ErrorCode.NOT_FOUND, "User not found")
    user.status = UserStatus.BLOCKED
    await db.flush()
    await log_action(db, actor.id, "block_user", "user", user_id)
    return user


async def unblock_user(db: AsyncSession, user_id: uuid.UUID, actor: User) -> User:
    user = await get_user_by_id(db, user_id)
    if not user:
        raise AppException(404, ErrorCode.NOT_FOUND, "User not found")
    user.status = UserStatus.ACTIVE
    await db.flush()
    await log_action(db, actor.id, "unblock_user", "user", user_id)
    return user


async def soft_delete_user(db: AsyncSession, user_id: uuid.UUID, actor: User) -> None:
    from datetime import datetime
    from app.core.tz import MSK
    user = await get_user_by_id(db, user_id)
    if not user:
        raise AppException(404, ErrorCode.NOT_FOUND, "User not found")
    user.deleted_at = datetime.now(MSK)
    await db.flush()
    await log_action(db, actor.id, "delete_user", "user", user_id)


async def update_privacy(db: AsyncSession, user: User, data: dict) -> User:
    for key in ("show_last_name", "show_photo", "show_contacts"):
        if key in data and data[key] is not None:
            setattr(user, key, data[key])
    await db.flush()
    return user


async def get_referral_info(db: AsyncSession, user: User) -> dict:
    count_result = await db.execute(
        select(func.count()).select_from(Referral).where(Referral.inviter_id == user.id)
    )
    total = count_result.scalar()
    return {
        "referral_code": user.referral_code,
        "referral_link": f"/register?ref={user.referral_code}",
        "total_referrals": total,
    }
