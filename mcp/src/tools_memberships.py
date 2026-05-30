"""Membership configuration and lifecycle tools."""
from __future__ import annotations

import json
from typing import Optional
from pydantic import BaseModel, Field, ConfigDict
from mcp.server.fastmcp import FastMCP
from .client import api_get, api_post, api_patch, api_delete, handle_error


class TimeWindowCreateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(..., max_length=100, description="Название окна, напр. 'Утро'")
    slug: str = Field(..., max_length=50, description="Уникальный slug, напр. 'morning'")
    start_time: str = Field(..., description="Начало окна, формат HH:MM:SS, напр. '06:00:00'")
    end_time: str = Field(..., description="Конец окна, формат HH:MM:SS. '00:00:00' = полночь")
    is_full_day: bool = Field(False, description="true = без ограничений по времени")
    is_active: bool = Field(True)
    sort_order: int = Field(0, ge=0)


class TimeWindowUpdateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    window_id: str = Field(..., description="UUID временного окна")
    name: Optional[str] = Field(None, max_length=100)
    slug: Optional[str] = Field(None, max_length=50)
    start_time: Optional[str] = Field(None, description="Формат HH:MM:SS")
    end_time: Optional[str] = Field(None, description="Формат HH:MM:SS")
    is_full_day: Optional[bool] = None
    is_active: Optional[bool] = None
    sort_order: Optional[int] = Field(None, ge=0)


class TimeWindowDeleteIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    window_id: str = Field(..., description="UUID временного окна")


class MembershipLevelCreateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(..., max_length=100, description="Название уровня, напр. 'Базовый'")
    slug: str = Field(..., max_length=50, description="Уникальный slug, напр. 'basic'")
    description: Optional[str] = Field(None, description="Описание уровня")
    group_access: bool = Field(False, description="Доступ к групповым занятиям")
    is_active: bool = Field(True)
    sort_order: int = Field(0, ge=0)


class MembershipLevelUpdateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    level_id: str = Field(..., description="UUID уровня")
    name: Optional[str] = Field(None, max_length=100)
    slug: Optional[str] = Field(None, max_length=50)
    description: Optional[str] = None
    group_access: Optional[bool] = None
    is_active: Optional[bool] = None
    sort_order: Optional[int] = Field(None, ge=0)


class MembershipLevelDeleteIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    level_id: str = Field(..., description="UUID уровня")


class MembershipDurationCreateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(..., max_length=100, description="Название, напр. '1 месяц'")
    slug: str = Field(..., max_length=50, description="Уникальный slug, напр. '1month'")
    period_count: int = Field(..., gt=0, description="Количество периодов (месяцев)")
    discount_multiplier: float = Field(1.0, ge=0, le=1, description="Множитель скидки (0–1), напр. 0.9 = скидка 10%")
    is_active: bool = Field(True)
    sort_order: int = Field(0, ge=0)


class MembershipDurationUpdateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    duration_id: str = Field(..., description="UUID срока")
    name: Optional[str] = Field(None, max_length=100)
    slug: Optional[str] = Field(None, max_length=50)
    period_count: Optional[int] = Field(None, gt=0)
    discount_multiplier: Optional[float] = Field(None, ge=0, le=1)
    is_active: Optional[bool] = None
    sort_order: Optional[int] = Field(None, ge=0)


class MembershipDurationDeleteIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    duration_id: str = Field(..., description="UUID срока")


class BasePriceCreateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    level_id: str = Field(..., description="UUID уровня абонемента")
    window_id: str = Field(..., description="UUID временного окна")
    price: int = Field(..., gt=0, description="Базовая цена за 1 месяц для этой комбинации уровень+окно (в рублях)")


class BasePriceUpdateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    bp_id: str = Field(..., description="UUID базовой цены")
    price: int = Field(..., gt=0, description="Новая цена за 1 месяц (в рублях)")


class BasePriceDeleteIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    bp_id: str = Field(..., description="UUID базовой цены")


class PriceOverrideCreateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    level_id: str = Field(..., description="UUID уровня абонемента")
    window_id: str = Field(..., description="UUID временного окна")
    duration_id: str = Field(..., description="UUID срока")
    custom_price: Optional[int] = Field(None, gt=0, description="Своя цена (если None — рассчитывается из базовой)")
    is_featured: bool = Field(False, description="Акционное/рекомендуемое предложение")
    is_active: bool = Field(True)
    sort_order: int = Field(0, ge=0)
    name: Optional[str] = Field(None, max_length=200, description="Название для акции")
    description: Optional[str] = Field(None, description="Описание акции")


class PriceOverrideUpdateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    override_id: str = Field(..., description="UUID переопределения цены")
    custom_price: Optional[int] = Field(None, gt=0)
    is_featured: Optional[bool] = None
    is_active: Optional[bool] = None
    sort_order: Optional[int] = Field(None, ge=0)
    name: Optional[str] = Field(None, max_length=200)
    description: Optional[str] = None


class PriceOverrideDeleteIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    override_id: str = Field(..., description="UUID переопределения цены")


class MembershipListIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    page: Optional[int] = Field(1, ge=1)
    per_page: Optional[int] = Field(20, ge=1, le=100)
    status: Optional[str] = Field(None, description="active, frozen, expired, cancelled")


class MembershipGetIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    membership_id: str = Field(..., description="UUID абонемента")


class MembershipPurchaseIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    level_id: str = Field(..., description="UUID уровня абонемента")
    window_id: str = Field(..., description="UUID временного окна")
    duration_id: str = Field(..., description="UUID срока")
    bonus_amount: Optional[int] = Field(None, ge=0, description="Сколько бонусов использовать")
    user_id: Optional[str] = Field(None, description="UUID клиента (только для admin)")


class MembershipFreezeIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    membership_id: str = Field(..., description="UUID абонемента")
    days: int = Field(..., ge=7, le=30, description="Количество дней заморозки (7–30)")


class MembershipIdIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    membership_id: str = Field(..., description="UUID абонемента")


class MembershipExtendIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    membership_id: str = Field(..., description="UUID абонемента")
    days: int = Field(..., ge=1, le=365, description="Количество дней продления")
    bonus_amount: Optional[int] = Field(None, ge=0, description="Бонусы для частичной оплаты")


def register_membership_tools(mcp: FastMCP) -> None:

    @mcp.tool(name="time_windows_create",
              annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": False})
    async def time_windows_create(params: TimeWindowCreateIn) -> str:
        """
        Создать новое временное окно (superadmin).

        Временные окна определяют, в какое время клиент может посещать клуб.
        Пример: Утро 06:00–13:00, День 13:00–17:00, Вечер 17:00–00:00,
        Полный день 06:00–00:00 (is_full_day=true).

        Returns:
            JSON TimeWindowOut созданного окна.
        """
        try:
            body = params.model_dump(exclude={"window_id"})
            return json.dumps(await api_post("/time-windows", body), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="time_windows_update",
              annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": True})
    async def time_windows_update(params: TimeWindowUpdateIn) -> str:
        """
        Обновить временное окно по ID (superadmin).

        Все поля кроме window_id необязательны — передавай только то, что нужно изменить.

        Returns:
            JSON обновлённого TimeWindowOut.
        """
        try:
            body = params.model_dump(exclude={"window_id"}, exclude_none=True)
            return json.dumps(
                await api_patch(f"/time-windows/{params.window_id}", body),
                ensure_ascii=False, indent=2
            )
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="time_windows_delete",
              annotations={"readOnlyHint": False, "destructiveHint": True, "idempotentHint": False})
    async def time_windows_delete(params: TimeWindowDeleteIn) -> str:
        """
        Удалить временное окно по ID (superadmin).

        ВНИМАНИЕ: нельзя удалить окно, на которое привязаны активные абонементы.

        Returns:
            JSON {message: "deleted"} или ошибку если окно используется.
        """
        try:
            return json.dumps(
                await api_delete(f"/time-windows/{params.window_id}"),
                ensure_ascii=False, indent=2
            )
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="membership_levels_create",
              annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": False})
    async def membership_levels_create(params: MembershipLevelCreateIn) -> str:
        """
        Создать уровень абонемента (superadmin).

        Уровни определяют набор услуг:
        - group_access=false — тренажёрный зал, бассейн, сауна
        - group_access=true — плюс групповые занятия

        Returns:
            JSON MembershipLevelOut созданного уровня.
        """
        try:
            return json.dumps(await api_post("/membership-levels", params.model_dump()), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="membership_levels_update",
              annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": True})
    async def membership_levels_update(params: MembershipLevelUpdateIn) -> str:
        """
        Обновить уровень абонемента по ID (superadmin).

        Все поля кроме level_id необязательны.

        Returns:
            JSON обновлённого MembershipLevelOut.
        """
        try:
            body = params.model_dump(exclude={"level_id"}, exclude_none=True)
            return json.dumps(
                await api_patch(f"/membership-levels/{params.level_id}", body),
                ensure_ascii=False, indent=2
            )
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="membership_levels_delete",
              annotations={"readOnlyHint": False, "destructiveHint": True, "idempotentHint": False})
    async def membership_levels_delete(params: MembershipLevelDeleteIn) -> str:
        """
        Удалить уровень абонемента по ID (superadmin).

        ВНИМАНИЕ: нельзя удалить уровень, привязанный к активным абонементам.

        Returns:
            JSON {message: "Level deleted"} или ошибку.
        """
        try:
            return json.dumps(
                await api_delete(f"/membership-levels/{params.level_id}"),
                ensure_ascii=False, indent=2
            )
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="membership_durations_create",
              annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": False})
    async def membership_durations_create(params: MembershipDurationCreateIn) -> str:
        """
        Создать срок абонемента (superadmin).

        Примеры: 1 мес (period_count=1), 3 мес (period_count=3, discount_multiplier=0.95),
        12 мес (period_count=12, discount_multiplier=0.80).

        Returns:
            JSON MembershipDurationOut созданного срока.
        """
        try:
            return json.dumps(await api_post("/membership-durations", params.model_dump()), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="membership_durations_update",
              annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": True})
    async def membership_durations_update(params: MembershipDurationUpdateIn) -> str:
        """
        Обновить срок абонемента по ID (superadmin).

        Все поля кроме duration_id необязательны.

        Returns:
            JSON обновлённого MembershipDurationOut.
        """
        try:
            body = params.model_dump(exclude={"duration_id"}, exclude_none=True)
            return json.dumps(
                await api_patch(f"/membership-durations/{params.duration_id}", body),
                ensure_ascii=False, indent=2
            )
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="membership_durations_delete",
              annotations={"readOnlyHint": False, "destructiveHint": True, "idempotentHint": False})
    async def membership_durations_delete(params: MembershipDurationDeleteIn) -> str:
        """
        Удалить срок абонемента по ID (superadmin).

        ВНИМАНИЕ: нельзя удалить срок, привязанный к активным абонементам или шаблонам.

        Returns:
            JSON {message: "Duration deleted"} или ошибку.
        """
        try:
            return json.dumps(
                await api_delete(f"/membership-durations/{params.duration_id}"),
                ensure_ascii=False, indent=2
            )
        except Exception as e:
            return handle_error(e)

    # ── Base Prices ──

    @mcp.tool(name="base_prices_list",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def base_prices_list() -> str:
        """
        Получить список базовых цен (цена за 1 месяц для каждой комбинации уровень × окно).

        Базовая цена — основа для расчёта стоимости абонемента:
        итоговая цена = base_price × period_count × discount_multiplier.

        Если базовых цен нет — membership_options_list вернёт пустой массив.

        Returns:
            JSON BasePriceOut[]: id, level_id, level_name, window_id, window_name, price.
        """
        try:
            return json.dumps(await api_get("/base-prices"), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="base_prices_create",
              annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": False})
    async def base_prices_create(params: BasePriceCreateIn) -> str:
        """
        Создать базовую цену для комбинации уровень + окно (superadmin).

        Задаёт цену за 1 месяц. Для каждой пары уровень+окно может быть
        только одна базовая цена.

        Пример: Базовый + Утро = 2500₽/мес, Премиум + Полный день = 4500₽/мес.

        Returns:
            JSON BasePriceOut созданной записи.
        """
        try:
            return json.dumps(
                await api_post("/base-prices", params.model_dump()),
                ensure_ascii=False, indent=2
            )
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="base_prices_update",
              annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": True})
    async def base_prices_update(params: BasePriceUpdateIn) -> str:
        """
        Обновить базовую цену по ID (superadmin).

        Returns:
            JSON обновлённого BasePriceOut.
        """
        try:
            return json.dumps(
                await api_patch(f"/base-prices/{params.bp_id}", {"price": params.price}),
                ensure_ascii=False, indent=2
            )
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="base_prices_delete",
              annotations={"readOnlyHint": False, "destructiveHint": True, "idempotentHint": False})
    async def base_prices_delete(params: BasePriceDeleteIn) -> str:
        """
        Удалить базовую цену по ID (superadmin).

        ВНИМАНИЕ: нельзя удалить если есть активные абонементы с этой комбинацией.

        Returns:
            JSON {message: "Base price deleted"} или ошибку.
        """
        try:
            return json.dumps(
                await api_delete(f"/base-prices/{params.bp_id}"),
                ensure_ascii=False, indent=2
            )
        except Exception as e:
            return handle_error(e)

    # ── Price Overrides ──

    @mcp.tool(name="price_overrides_list",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def price_overrides_list() -> str:
        """
        Список переопределений цен (акции, кастомные цены).

        Переопределение задаёт custom_price и/или is_featured для конкретной
        комбинации уровень × окно × срок.

        Returns:
            JSON PriceOverrideOut[].
        """
        try:
            return json.dumps(await api_get("/price-overrides"), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="price_overrides_create",
              annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": False})
    async def price_overrides_create(params: PriceOverrideCreateIn) -> str:
        """
        Создать переопределение цены (superadmin).

        Задаёт custom_price и/или is_featured для комбинации уровень + окно + срок.
        Если custom_price не указан — используется расчётная цена из базовой.

        Returns:
            JSON PriceOverrideOut.
        """
        try:
            return json.dumps(await api_post("/price-overrides", params.model_dump()), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="price_overrides_update",
              annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": True})
    async def price_overrides_update(params: PriceOverrideUpdateIn) -> str:
        """
        Обновить переопределение цены по ID (superadmin).

        Все поля кроме override_id необязательны.

        Returns:
            JSON обновлённого PriceOverrideOut.
        """
        try:
            body = params.model_dump(exclude={"override_id"}, exclude_none=True)
            return json.dumps(
                await api_patch(f"/price-overrides/{params.override_id}", body),
                ensure_ascii=False, indent=2
            )
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="price_overrides_delete",
              annotations={"readOnlyHint": False, "destructiveHint": True, "idempotentHint": False})
    async def price_overrides_delete(params: PriceOverrideDeleteIn) -> str:
        """
        Удалить переопределение цены по ID (superadmin).

        Returns:
            JSON {message: "Price override deleted"} или ошибку.
        """
        try:
            return json.dumps(
                await api_delete(f"/price-overrides/{params.override_id}"),
                ensure_ascii=False, indent=2
            )
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="membership_levels_list",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def membership_levels_list() -> str:
        """
        Получить список уровней абонементов.

        Базовый (group_access=false) — тренажёрный зал, бассейн, сауна.
        Полный (group_access=true) — плюс групповые занятия.

        Returns:
            JSON MembershipLevelOut[].
        """
        try:
            return json.dumps(await api_get("/membership-levels"), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="time_windows_list",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def time_windows_list() -> str:
        """
        Получить список временных окон абонементов.

        Клиент может посещать клуб только в пределах своего окна
        (утренний, дневной, вечерний, полный день).

        Returns:
            JSON TimeWindowOut[]: id, name, start_time, end_time, is_full_day.
        """
        try:
            return json.dumps(await api_get("/time-windows"), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="membership_durations_list",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def membership_durations_list() -> str:
        """
        Получить список доступных сроков абонементов (1 мес, 3 мес, 12 мес).

        Returns:
            JSON MembershipDurationOut[]: id, name, period_count, discount_multiplier.
        """
        try:
            return json.dumps(await api_get("/membership-durations"), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="membership_options_list",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def membership_options_list() -> str:
        """
        Все доступные опции абонементов с рассчитанными ценами.

        Агрегированный эндпоинт: все комбинации уровень × окно × срок
        с итоговой ценой и скидкой. Используй для подбора абонемента клиенту.

        Returns:
            JSON MembershipOptionOut[]: total_price, discount, level_name, window_name.
        """
        try:
            return json.dumps(await api_get("/membership-options"), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="membership_get_my",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def membership_get_my() -> str:
        """
        Получить текущий абонемент авторизованного клиента.

        Returns:
            JSON MembershipOut или null если абонемента нет.
        """
        try:
            return json.dumps(await api_get("/memberships/my"), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="membership_list",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def membership_list(params: MembershipListIn) -> str:
        """
        Список всех абонементов (admin, superadmin).

        Returns:
            JSON PaginatedResponse[MembershipOut].
        """
        try:
            return json.dumps(await api_get("/memberships", params.model_dump()), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="membership_get",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def membership_get(params: MembershipGetIn) -> str:
        """
        Получить конкретный абонемент по ID (владелец, admin, superadmin).

        Returns:
            JSON MembershipOut.
        """
        try:
            return json.dumps(await api_get(f"/memberships/{params.membership_id}"), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="membership_purchase",
              annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": False})
    async def membership_purchase(params: MembershipPurchaseIn) -> str:
        """
        Купить абонемент (client — себе, admin — за клиента через user_id).

        Укажи level_id + window_id + duration_id.
        Мужской период = 30 дней, женский = 37 дней.

        Returns:
            JSON MembershipOut со статусом 'active'.
        """
        try:
            return json.dumps(await api_post("/memberships/purchase", params.model_dump()), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="membership_freeze",
              annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": False})
    async def membership_freeze(params: MembershipFreezeIn) -> str:
        """
        Заморозить абонемент на указанное количество дней (владелец или admin).

        Ограничения: минимум 7, максимум 30 дней, не более 2 заморозок в год.
        Дата окончания абонемента сдвигается на срок заморозки.
        Во время заморозки нельзя посещать клуб и записываться на занятия.

        Returns:
            JSON {message, freeze_id, end_date} с новой датой окончания.
        """
        try:
            return json.dumps(
                await api_post(f"/memberships/{params.membership_id}/freeze", {"days": params.days}),
                ensure_ascii=False, indent=2
            )
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="membership_unfreeze",
              annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": True})
    async def membership_unfreeze(params: MembershipIdIn) -> str:
        """
        Досрочно разморозить абонемент (владелец или admin).

        Returns:
            JSON MembershipOut со статусом 'active'.
        """
        try:
            return json.dumps(await api_post(f"/memberships/{params.membership_id}/unfreeze"), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="membership_cancel_preview",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def membership_cancel_preview(params: MembershipIdIn) -> str:
        """
        Предварительный расчёт возврата при отмене абонемента.

        ОБЯЗАТЕЛЬНО вызывай перед membership_cancel чтобы показать клиенту
        сумму возврата. Действие необратимо.

        Returns:
            JSON MembershipCancelPreviewOut: refund_amount, periods_used, retention_amount.
        """
        try:
            return json.dumps(
                await api_get(f"/memberships/{params.membership_id}/cancel-preview"),
                ensure_ascii=False, indent=2
            )
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="membership_cancel",
              annotations={"readOnlyHint": False, "destructiveHint": True, "idempotentHint": False})
    async def membership_cancel(params: MembershipIdIn) -> str:
        """
        Отменить абонемент с возвратом средств (владелец или admin).

        ВНИМАНИЕ: необратимо! Перед вызовом:
        1. Вызови membership_cancel_preview и покажи сумму возврата
        2. Получи явное подтверждение от пользователя

        Returns:
            JSON MembershipCancelPreviewOut с итогами возврата.
        """
        try:
            return json.dumps(
                await api_post(f"/memberships/{params.membership_id}/cancel"),
                ensure_ascii=False, indent=2
            )
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="membership_extend",
              annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": False})
    async def membership_extend(params: MembershipExtendIn) -> str:
        """
        Продлить абонемент на указанное количество дней (владелец или admin).

        Returns:
            JSON обновлённого MembershipOut с новой датой окончания.
        """
        try:
            body = {"days": params.days, "bonus_amount": params.bonus_amount}
            return json.dumps(
                await api_post(f"/memberships/{params.membership_id}/extend", body),
                ensure_ascii=False, indent=2
            )
        except Exception as e:
            return handle_error(e)
