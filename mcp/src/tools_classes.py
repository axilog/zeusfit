"""Classes (schedule) and bookings tools."""
from __future__ import annotations

import json
from typing import Optional
from pydantic import BaseModel, Field, ConfigDict
from mcp.server.fastmcp import FastMCP
from .client import api_get, api_post, api_patch, api_delete, handle_error


class ClassTypeCreateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(..., max_length=100, description="Название, напр. 'Йога'")
    slug: str = Field(..., max_length=50, description="Уникальный slug, напр. 'yoga'")
    description: Optional[str] = Field(None, description="Краткое описание типа занятия")
    is_active: bool = Field(True)
    sort_order: int = Field(0, ge=0)


class ClassTypeUpdateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    type_id: str = Field(..., description="UUID типа занятия")
    name: Optional[str] = Field(None, max_length=100)
    slug: Optional[str] = Field(None, max_length=50)
    description: Optional[str] = None
    is_active: Optional[bool] = None
    sort_order: Optional[int] = Field(None, ge=0)


class ClassTypeDeleteIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    type_id: str = Field(..., description="UUID типа занятия")


class ClassesListIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    page: Optional[int] = Field(1, ge=1)
    per_page: Optional[int] = Field(20, ge=1, le=100)
    date_from: Optional[str] = Field(None, description="Начало диапазона ISO datetime, напр. 2025-06-01T00:00:00")
    date_to: Optional[str] = Field(None, description="Конец диапазона ISO datetime")
    time_from: Optional[str] = Field(None, description="Фильтр по времени суток HH:MM")
    time_to: Optional[str] = Field(None, description="Конец диапазона времени суток HH:MM")
    class_type_id: Optional[str] = Field(None, description="UUID типа занятия")
    trainer_id: Optional[str] = Field(None, description="UUID тренера")
    status: Optional[str] = Field(None, description="scheduled, in_progress, completed, cancelled")
    has_available_spots: Optional[bool] = Field(None, description="True — только занятия со свободными местами")


class ClassesMyAvailableIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    page: Optional[int] = Field(1, ge=1)
    per_page: Optional[int] = Field(20, ge=1, le=100)
    date_from: Optional[str] = Field(None, description="ISO datetime")
    date_to: Optional[str] = Field(None, description="ISO datetime")
    class_type_id: Optional[str] = Field(None, description="UUID типа занятия")
    trainer_id: Optional[str] = Field(None, description="UUID тренера")


class ClassGetIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    class_id: str = Field(..., description="UUID занятия")


class ClassCreateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    class_type_id: str = Field(..., description="UUID типа занятия")
    trainer_id: str = Field(..., description="UUID тренера")
    start_time: str = Field(..., description="Начало занятия ISO datetime")
    end_time: str = Field(..., description="Конец занятия ISO datetime")
    capacity: int = Field(..., ge=1, le=100, description="Максимальная вместимость")
    location: Optional[str] = Field(None, description="Зал/локация")
    description: Optional[str] = Field(None, description="Описание")


class ClassUpdateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    class_id: str = Field(..., description="UUID занятия")
    class_type_id: Optional[str] = Field(None)
    trainer_id: Optional[str] = Field(None)
    start_time: Optional[str] = Field(None)
    end_time: Optional[str] = Field(None)
    capacity: Optional[int] = Field(None, ge=1, le=100)
    location: Optional[str] = Field(None)
    description: Optional[str] = Field(None)
    status: Optional[str] = Field(None, description="scheduled, in_progress, completed, cancelled")


class BookingsMyIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    page: Optional[int] = Field(1, ge=1)
    per_page: Optional[int] = Field(20, ge=1, le=100)


class BookingCreateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    class_id: str = Field(..., description="UUID занятия")


class BookingCancelIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    booking_id: str = Field(..., description="UUID брони")


def register_class_tools(mcp: FastMCP) -> None:

    @mcp.tool(name="class_types_create",
              annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": False})
    async def class_types_create(params: ClassTypeCreateIn) -> str:
        """
        Создать новый тип занятия (superadmin).

        Примеры: Йога (yoga), Пилатес (pilates), Кроссфит (crossfit),
        Силовая (strength), Кардио (cardio), Растяжка (stretching),
        Зумба (zumba), Функциональный тренинг (functional).

        Returns:
            JSON ClassTypeOut созданного типа.
        """
        try:
            return json.dumps(await api_post("/class-types", params.model_dump()), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="class_types_update",
              annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": True})
    async def class_types_update(params: ClassTypeUpdateIn) -> str:
        """
        Обновить тип занятия по ID (superadmin).

        Returns:
            JSON обновлённого ClassTypeOut.
        """
        try:
            body = params.model_dump(exclude={"type_id"}, exclude_none=True)
            return json.dumps(await api_patch(f"/class-types/{params.type_id}", body), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="class_types_delete",
              annotations={"readOnlyHint": False, "destructiveHint": True, "idempotentHint": False})
    async def class_types_delete(params: ClassTypeDeleteIn) -> str:
        """
        Удалить тип занятия по ID (superadmin).

        ВНИМАНИЕ: нельзя удалить если на этот тип есть занятия в расписании.

        Returns:
            JSON {message: "deleted"} или ошибку если тип используется.
        """
        try:
            return json.dumps(await api_delete(f"/class-types/{params.type_id}"), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="class_types_list",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def class_types_list() -> str:
        """
        Получить список типов занятий (йога, пилатес, кроссфит и др.).

        Returns:
            JSON ClassTypeOut[]: id, name, slug, description.
        """
        try:
            return json.dumps(await api_get("/class-types"), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="classes_list",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def classes_list(params: ClassesListIn) -> str:
        """
        Получить расписание занятий с фильтрацией (все авторизованные пользователи).

        Returns:
            JSON PaginatedResponse[ClassOut]: class_type_name, trainer_name,
            start_time, end_time, capacity, booked_count, available_spots.
        """
        try:
            return json.dumps(await api_get("/classes", params.model_dump()), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="classes_my_available",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def classes_my_available(params: ClassesMyAvailableIn) -> str:
        """
        Занятия доступные текущему клиенту для записи.

        Учитывает уровень абонемента (group_access) и временное окно.
        Используй когда клиент спрашивает «какие занятия мне доступны»
        или «запишись меня на занятие».

        Returns:
            JSON PaginatedResponse[ClassOut].
        """
        try:
            return json.dumps(await api_get("/classes/my-available", params.model_dump()), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="class_get",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def class_get(params: ClassGetIn) -> str:
        """
        Получить детали конкретного занятия по ID.

        Returns:
            JSON ClassOut с полной информацией включая available_spots.
        """
        try:
            return json.dumps(await api_get(f"/classes/{params.class_id}"), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="class_create",
              annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": False})
    async def class_create(params: ClassCreateIn) -> str:
        """
        Создать новое занятие в расписании (admin, superadmin).

        Returns:
            JSON ClassOut созданного занятия.
        """
        try:
            return json.dumps(await api_post("/classes", params.model_dump()), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="class_update",
              annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": True})
    async def class_update(params: ClassUpdateIn) -> str:
        """
        Обновить занятие в расписании (admin, superadmin).

        Returns:
            JSON обновлённого ClassOut.
        """
        try:
            body = params.model_dump(exclude={"class_id"})
            return json.dumps(await api_patch(f"/classes/{params.class_id}", body), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="class_delete",
              annotations={"readOnlyHint": False, "destructiveHint": True, "idempotentHint": True})
    async def class_delete(params: ClassGetIn) -> str:
        """
        Удалить занятие (soft-delete, admin, superadmin).

        ВНИМАНИЕ: все записавшиеся клиенты будут уведомлены об отмене.
        Получи подтверждение перед выполнением.

        Returns:
            JSON MessageResponse.
        """
        try:
            return json.dumps(await api_delete(f"/classes/{params.class_id}"), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="class_participants",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def class_participants(params: ClassGetIn) -> str:
        """
        Список участников занятия (admin, superadmin, тренер своего занятия).

        Returns:
            JSON ParticipantOut[]: user_id, first_name, status, scanned.
        """
        try:
            return json.dumps(await api_get(f"/classes/{params.class_id}/participants"), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="bookings_my",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def bookings_my(params: BookingsMyIn) -> str:
        """
        Список броней текущего клиента (предстоящие, посещённые, отменённые).

        Returns:
            JSON PaginatedResponse[BookingOut]: class_name, class_start_time, status.
        """
        try:
            return json.dumps(await api_get("/bookings/my", params.model_dump()), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="booking_create",
              annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": True})
    async def booking_create(params: BookingCreateIn) -> str:
        """
        Записаться на групповое занятие (только client).

        Проверяется: активный абонемент с group_access=true, время занятия
        в окне абонемента, наличие свободных мест.
        Идемпотентность: повторный вызов вернёт существующую бронь.

        После записи предупреди: «Если не придёте — отмените минимум
        за 4 часа, иначе штраф 50 бонусов за позднюю отмену или 100 за неявку.»

        Returns:
            JSON BookingOut со статусом 'confirmed'.
        """
        try:
            return json.dumps(await api_post("/bookings", params.model_dump()), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="booking_cancel",
              annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": True})
    async def booking_cancel(params: BookingCancelIn) -> str:
        """
        Отменить запись на групповое занятие (только client).

        Штраф: отмена менее чем за 4 часа — 50 бонусов.
        ВАЖНО: если до занятия менее 4 часов — предупреди о штрафе
        и запроси подтверждение ПЕРЕД вызовом.

        Returns:
            JSON BookingOut с обновлённым статусом.
        """
        try:
            return json.dumps(await api_delete(f"/bookings/{params.booking_id}"), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)
