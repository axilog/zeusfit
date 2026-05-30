from fastapi import APIRouter, Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import get_current_user, token_blacklist
from app.core.exceptions import AppException, ErrorCode
from app.core.rate_limiter import auth_rate_limiter
from app.models.user import User
from app.schemas.auth import LoginIn, RefreshIn, RegisterIn, TokenOut
from app.schemas.common import MessageResponse
from app.schemas.user import UserOut
from app.services import auth as auth_service

router = APIRouter()


@router.post("/register", response_model=UserOut, status_code=201)
async def register(data: RegisterIn, request: Request, db: AsyncSession = Depends(get_db)):
    client_ip = request.client.host if request.client else "unknown"
    key = f"register:{client_ip}:{data.phone}"
    if not auth_rate_limiter.is_allowed(key):
        raise AppException(429, ErrorCode.RATE_LIMITED, "Too many attempts. Try again later.")
    user = await auth_service.register_user(db, data.model_dump())
    return UserOut.model_validate(user)


@router.post("/login", response_model=TokenOut)
async def login(data: LoginIn, request: Request, db: AsyncSession = Depends(get_db)):
    client_ip = request.client.host if request.client else "unknown"
    key = f"login:{client_ip}:{data.phone}"
    if not auth_rate_limiter.is_allowed(key):
        raise AppException(429, ErrorCode.RATE_LIMITED, "Too many attempts. Try again later.")
    result = await auth_service.login_user(db, data.phone, data.password)
    return TokenOut(**result)


@router.post("/refresh", response_model=TokenOut)
async def refresh(data: RefreshIn, db: AsyncSession = Depends(get_db)):
    result = await auth_service.refresh_tokens(db, data.refresh_token)
    return TokenOut(**result)


@router.post("/logout", response_model=MessageResponse)
async def logout(
    request: Request,
    current_user: User = Depends(get_current_user),
):
    auth_header = request.headers.get("authorization", "")
    token = auth_header.removeprefix("Bearer ")
    token_blacklist.add(token)
    return MessageResponse(message="Logged out successfully")
