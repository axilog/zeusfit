import uuid
import secrets
from datetime import date

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.enums import Gender, NotificationType, UserRole, UserStatus
from app.core.exceptions import AppException, ErrorCode
from app.core.security import hash_password, verify_password, create_access_token, create_refresh_token, decode_token
from app.models.referral import Referral
from app.models.user import User
from app.services.bonus import credit_bonus
from app.services.notification import create_for_role
from app.services.settings import get_club_settings


def _generate_referral_code() -> str:
    return secrets.token_urlsafe(8)[:10].upper()


async def register_user(db: AsyncSession, data: dict) -> User:
    result = await db.execute(
        select(User).where(User.phone == data["phone"], User.deleted_at.is_(None))
    )
    if result.scalar_one_or_none():
        raise AppException(409, ErrorCode.ALREADY_EXISTS, "Phone number already registered")

    referral_code = _generate_referral_code()
    while True:
        existing = await db.execute(
            select(User).where(User.referral_code == referral_code)
        )
        if not existing.scalar_one_or_none():
            break
        referral_code = _generate_referral_code()

    dob = data["date_of_birth"]
    if isinstance(dob, str):
        dob = date.fromisoformat(dob)
    
    user = User(
        phone=data["phone"],
        password_hash=hash_password(data["password"]),
        first_name=data["first_name"],
        last_name=data["last_name"],
        gender=data["gender"],
        date_of_birth=dob,
        email=data.get("email"),
        role=UserRole.CLIENT,
        status=UserStatus.ACTIVE,
        referral_code=referral_code,
    )
    db.add(user)
    await db.flush()

    if data.get("referral_code"):
        inviter_result = await db.execute(
            select(User).where(
                User.referral_code == data["referral_code"],
                User.deleted_at.is_(None),
            )
        )
        inviter = inviter_result.scalar_one_or_none()
        if inviter and inviter.id != user.id:
            settings = await get_club_settings(db)
            referral = Referral(inviter_id=inviter.id, invitee_id=user.id)
            db.add(referral)
            await db.flush()

            from app.core.enums import BonusReason
            await credit_bonus(
                db, inviter.id, settings.referral_bonus_inviter,
                BonusReason.REFERRAL_INVITER, f"Referral bonus for inviting {user.first_name}",
                reference_id=user.id, reference_type="user",
            )
            await credit_bonus(
                db, user.id, settings.referral_bonus_invitee,
                BonusReason.REFERRAL_INVITEE, "Welcome referral bonus",
                reference_id=inviter.id, reference_type="user",
            )

    # Notify admins about new registration
    await create_for_role(
        db, UserRole.ADMIN, NotificationType.NEW_REGISTRATION,
        "Новый клиент",
        f"{user.first_name} {user.last_name} зарегистрировался в системе",
        entity_type="user", entity_id=user.id,
    )

    return user


async def login_user(db: AsyncSession, phone: str, password: str) -> dict:
    result = await db.execute(
        select(User).where(User.phone == phone, User.deleted_at.is_(None))
    )
    user = result.scalar_one_or_none()

    if not user or not verify_password(password, user.password_hash):
        raise AppException(401, ErrorCode.INVALID_CREDENTIALS, "Invalid phone or password")

    if user.status == UserStatus.BLOCKED:
        raise AppException(403, ErrorCode.USER_BLOCKED, "Account is blocked")

    token_data = {"sub": str(user.id)}
    access_token = create_access_token(token_data)
    refresh_token = create_refresh_token(token_data)

    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "user_id": user.id,
        "role": user.role if isinstance(user.role, str) else user.role.value,
    }


async def refresh_tokens(db: AsyncSession, refresh_token_str: str) -> dict:
    payload = decode_token(refresh_token_str)
    if payload is None or payload.get("type") != "refresh":
        raise AppException(401, ErrorCode.TOKEN_INVALID, "Invalid refresh token")

    user_id = payload.get("sub")
    if not user_id:
        raise AppException(401, ErrorCode.TOKEN_INVALID, "Invalid refresh token")

    try:
        uid = uuid.UUID(user_id)
    except ValueError:
        raise AppException(401, ErrorCode.TOKEN_INVALID, "Invalid refresh token")

    result = await db.execute(
        select(User).where(User.id == uid, User.deleted_at.is_(None))
    )
    user = result.scalar_one_or_none()
    if not user:
        raise AppException(401, ErrorCode.TOKEN_INVALID, "User not found")

    if user.status == UserStatus.BLOCKED:
        raise AppException(403, ErrorCode.USER_BLOCKED, "Account is blocked")

    token_data = {"sub": str(user.id)}
    access = create_access_token(token_data)
    refresh = create_refresh_token(token_data)

    return {
        "access_token": access,
        "refresh_token": refresh,
        "token_type": "bearer",
        "user_id": user.id,
        "role": user.role if isinstance(user.role, str) else user.role.value,
    }
