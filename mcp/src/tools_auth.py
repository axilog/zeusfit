"""Auth tools: register, login, refresh, logout."""
from __future__ import annotations

import json
from typing import Optional
from pydantic import BaseModel, Field, ConfigDict
from mcp.server.fastmcp import FastMCP
from .client import api_post, api_post_public, handle_error


class RegisterIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    phone: str = Field(..., description="Номер телефона в формате +79001234567")
    password: str = Field(..., min_length=6, description="Пароль (минимум 6 символов)")
    first_name: str = Field(..., description="Имя")
    last_name: str = Field(..., description="Фамилия")
    gender: str = Field(..., description="Пол: 'male' или 'female'")
    date_of_birth: str = Field(..., description="Дата рождения YYYY-MM-DD")
    email: Optional[str] = Field(None, description="Email (необязательно)")
    referral_code: Optional[str] = Field(None, description="Реферальный код пригласившего")


class LoginIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    phone: str = Field(..., description="Номер телефона")
    password: str = Field(..., description="Пароль")


class RefreshIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    refresh_token: str = Field(..., description="Refresh-токен из предыдущего auth_login")


def register_auth_tools(mcp: FastMCP) -> None:

    @mcp.tool(
        name="auth_register",
        annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": False},
    )
    async def auth_register(params: RegisterIn) -> str:
        """
        Зарегистрировать нового клиента в ZeusFit.

        Создаёт аккаунт с ролью 'client'. Если указан referral_code,
        оба участника получат бонусные баллы.

        Returns:
            JSON с данными созданного пользователя (UserOut).
        """
        try:
            data = await api_post_public("/auth/register", params.model_dump())
            return json.dumps(data, ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(
        name="auth_login",
        annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": False},
    )
    async def auth_login(params: LoginIn) -> str:
        """
        Войти в систему и получить токены доступа.

        Returns:
            JSON с access_token, refresh_token, user_id и role.
            access_token действует 15 минут, refresh_token — 30 дней.
        """
        try:
            data = await api_post_public("/auth/login", params.model_dump())
            return json.dumps(data, ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(
        name="auth_refresh",
        annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": False},
    )
    async def auth_refresh(params: RefreshIn) -> str:
        """
        Обновить access_token с помощью refresh_token.

        Используй когда получаешь ошибку TOKEN_EXPIRED.

        Returns:
            JSON с новыми access_token и refresh_token.
        """
        try:
            data = await api_post_public("/auth/refresh", params.model_dump())
            return json.dumps(data, ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(
        name="auth_logout",
        annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": True},
    )
    async def auth_logout() -> str:
        """Завершить текущую сессию (инвалидировать refresh-токен)."""
        try:
            data = await api_post("/auth/logout")
            return json.dumps(data, ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)
