import uuid
from typing import Annotated

from fastapi import Depends, Query, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.enums import UserRole, UserStatus
from app.core.exceptions import AppException, ErrorCode
from app.core.security import decode_token
from app.models.user import User

token_blacklist: set[str] = set()

security = HTTPBearer(auto_error=False)


class PaginationParams:
    def __init__(
        self,
        page: int = Query(1, ge=1),
        per_page: int = Query(20, ge=1, le=100),
    ):
        self.page = page
        self.per_page = per_page
        self.offset = (page - 1) * per_page


async def get_current_user(
    request: Request,
    credentials: HTTPAuthorizationCredentials | None = Depends(security),
    db: AsyncSession = Depends(get_db),
) -> User:
    if not credentials:
        raise AppException(401, ErrorCode.TOKEN_INVALID, "Missing or invalid authorization header")

    token = credentials.credentials

    if token in token_blacklist:
        raise AppException(401, ErrorCode.TOKEN_INVALID, "Token has been revoked")

    payload = decode_token(token)
    if payload is None:
        raise AppException(401, ErrorCode.TOKEN_INVALID, "Invalid token")

    if payload.get("type") != "access":
        raise AppException(401, ErrorCode.TOKEN_INVALID, "Invalid token type")

    user_id_str = payload.get("sub")
    if not user_id_str:
        raise AppException(401, ErrorCode.TOKEN_INVALID, "Invalid token payload")

    try:
        user_id = uuid.UUID(user_id_str)
    except ValueError:
        raise AppException(401, ErrorCode.TOKEN_INVALID, "Invalid token payload")

    result = await db.execute(
        select(User).where(User.id == user_id, User.deleted_at.is_(None))
    )
    user = result.scalar_one_or_none()

    if user is None:
        raise AppException(401, ErrorCode.TOKEN_INVALID, "User not found")

    if user.status == UserStatus.BLOCKED:
        raise AppException(403, ErrorCode.USER_BLOCKED, "User account is blocked")

    return user


def require_role(*roles: UserRole):
    async def dependency(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role not in roles:
            raise AppException(403, ErrorCode.FORBIDDEN, "Insufficient permissions")
        return current_user
    return dependency


def require_any_role():
    return Depends(get_current_user)
