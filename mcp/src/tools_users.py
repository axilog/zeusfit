"""User tools: get_me, update_me, privacy, referral, admin CRUD."""
from __future__ import annotations

import json
from typing import Optional
from pydantic import BaseModel, Field, ConfigDict
from mcp.server.fastmcp import FastMCP
from .client import api_get, api_post, api_patch, api_delete, handle_error


class UserSelfUpdateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    email: Optional[str] = Field(None, description="Email адрес")
    photo_url: Optional[str] = Field(None, description="URL фото профиля")
    bio: Optional[str] = Field(None, description="О себе / биография")
    specializations: Optional[list[str]] = Field(None, description="Специализации (для тренеров)")
    social_links: Optional[dict[str, str]] = Field(None, description="Ссылки на соцсети {instagram: url}")


class PrivacyIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    show_last_name: Optional[bool] = Field(None, description="Показывать фамилию другим")
    show_photo: Optional[bool] = Field(None, description="Показывать фото")
    show_contacts: Optional[bool] = Field(None, description="Показывать контакты")


class UserListIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    page: Optional[int] = Field(1, ge=1, description="Номер страницы")
    per_page: Optional[int] = Field(20, ge=1, le=100, description="Элементов на странице")
    role: Optional[str] = Field(None, description="Фильтр по роли: client, trainer, admin, superadmin")
    status: Optional[str] = Field(None, description="Фильтр по статусу: active, blocked")
    search: Optional[str] = Field(None, description="Поиск по имени или телефону")


class UserGetIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    user_id: str = Field(..., description="UUID пользователя")


class UserCreateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    phone: str = Field(..., description="Номер телефона")
    password: str = Field(..., min_length=6, description="Начальный пароль")
    first_name: str = Field(..., description="Имя")
    last_name: str = Field(..., description="Фамилия")
    gender: str = Field(..., description="Пол: male или female")
    date_of_birth: str = Field(..., description="Дата рождения YYYY-MM-DD")
    role: str = Field(..., description="Роль: client, trainer (admin); или admin (superadmin)")
    email: Optional[str] = Field(None, description="Email")


class UserUpdateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    user_id: str = Field(..., description="UUID пользователя")
    phone: Optional[str] = Field(None)
    first_name: Optional[str] = Field(None)
    last_name: Optional[str] = Field(None)
    gender: Optional[str] = Field(None)
    date_of_birth: Optional[str] = Field(None)
    email: Optional[str] = Field(None)
    photo_url: Optional[str] = Field(None)
    bio: Optional[str] = Field(None)
    specializations: Optional[list[str]] = Field(None)
    social_links: Optional[dict[str, str]] = Field(None)


class UserIdIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    user_id: str = Field(..., description="UUID пользователя")


def register_user_tools(mcp: FastMCP) -> None:

    @mcp.tool(name="user_get_me",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def user_get_me() -> str:
        """
        Получить профиль текущего авторизованного пользователя.

        Returns:
            JSON UserOut: id, phone, email, role, status, balance,
            bonus_balance, referral_code, streak_days и другие поля.
        """
        try:
            return json.dumps(await api_get("/users/me"), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="user_update_me",
              annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": True})
    async def user_update_me(params: UserSelfUpdateIn) -> str:
        """
        Обновить собственный профиль (доступно client и trainer).

        Returns:
            JSON обновлённого UserOut.
        """
        try:
            return json.dumps(await api_patch("/users/me", params.model_dump()), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="user_update_privacy",
              annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": True})
    async def user_update_privacy(params: PrivacyIn) -> str:
        """
        Изменить настройки приватности профиля клиента.

        Управляет тем, что видят другие при сканировании тренером.

        Returns:
            JSON обновлённого UserOut.
        """
        try:
            return json.dumps(await api_patch("/users/me/privacy", params.model_dump()), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="user_get_referral",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def user_get_referral() -> str:
        """
        Получить реферальный код и статистику приглашений текущего клиента.

        Returns:
            JSON ReferralOut: referral_code, referral_link, total_referrals.
        """
        try:
            return json.dumps(await api_get("/users/me/referral"), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="user_list",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def user_list(params: UserListIn) -> str:
        """
        Список пользователей (только admin и superadmin).

        Returns:
            JSON PaginatedResponse[UserOut].
        """
        try:
            return json.dumps(await api_get("/users", params.model_dump()), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="user_get",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def user_get(params: UserGetIn) -> str:
        """
        Получить профиль конкретного пользователя по ID (только admin, superadmin).

        Returns:
            JSON UserOut.
        """
        try:
            return json.dumps(await api_get(f"/users/{params.user_id}"), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="user_create",
              annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": False})
    async def user_create(params: UserCreateIn) -> str:
        """
        Создать пользователя вручную (admin создаёт client/trainer, superadmin — любую роль).

        Returns:
            JSON созданного UserOut.
        """
        try:
            return json.dumps(await api_post("/users", params.model_dump()), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="user_update",
              annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": True})
    async def user_update(params: UserUpdateIn) -> str:
        """
        Обновить данные любого пользователя (admin, superadmin).

        Returns:
            JSON обновлённого UserOut.
        """
        try:
            body = params.model_dump(exclude={"user_id"})
            return json.dumps(await api_patch(f"/users/{params.user_id}", body), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="user_delete",
              annotations={"readOnlyHint": False, "destructiveHint": True, "idempotentHint": True})
    async def user_delete(params: UserIdIn) -> str:
        """
        Удалить (soft-delete) пользователя (admin, superadmin).

        Returns:
            JSON MessageResponse.
        """
        try:
            return json.dumps(await api_delete(f"/users/{params.user_id}"), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="user_block",
              annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": True})
    async def user_block(params: UserIdIn) -> str:
        """
        Заблокировать пользователя (admin, superadmin).

        Returns:
            JSON UserOut с status='blocked'.
        """
        try:
            return json.dumps(await api_post(f"/users/{params.user_id}/block"), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="user_unblock",
              annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": True})
    async def user_unblock(params: UserIdIn) -> str:
        """
        Разблокировать пользователя (admin, superadmin).

        Returns:
            JSON UserOut с status='active'.
        """
        try:
            return json.dumps(await api_post(f"/users/{params.user_id}/unblock"), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)
