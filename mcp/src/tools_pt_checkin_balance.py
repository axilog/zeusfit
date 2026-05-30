"""
Personal training, check-in, balance and bonuses tools.
"""
from __future__ import annotations

import base64
import json
from typing import Optional
from pydantic import BaseModel, Field, ConfigDict
from mcp.server.fastmcp import FastMCP
from .client import api_get, api_post, api_delete, handle_error, _request_token


def _get_token_role() -> str | None:
    """Decode JWT payload to read the role claim (no signature verification needed)."""
    try:
        token = _request_token.get("")
        if not token:
            return None
        payload_b64 = token.split(".")[1]
        padding = 4 - len(payload_b64) % 4
        if padding != 4:
            payload_b64 += "=" * padding
        payload = json.loads(base64.urlsafe_b64decode(payload_b64))
        return payload.get("role")
    except Exception:
        return None

class PTPackageListIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    page: Optional[int] = Field(1, ge=1)
    per_page: Optional[int] = Field(20, ge=1, le=100)


class PTPackagePurchaseIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    size: int = Field(..., ge=1, description="Размер пакета (количество тренировок). Доступные размеры — см. settings pt_package_sizes")
    bonus_amount: Optional[int] = Field(None, ge=0, description="Бонусы для частичной оплаты")
    user_id: Optional[str] = Field(None, description="UUID клиента (только для admin)")


class PTSessionsMyIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    page: Optional[int] = Field(1, ge=1)
    per_page: Optional[int] = Field(20, ge=1, le=100)


class PTSessionCreateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    package_id: str = Field(..., description="UUID пакета ПТ")
    trainer_id: str = Field(..., description="UUID тренера")
    start_time: str = Field(..., description="Начало сессии ISO datetime")
    end_time: str = Field(..., description="Конец сессии ISO datetime")


class PTSessionIdIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    session_id: str = Field(..., description="UUID сессии ПТ")


class PTExcuseIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    session_id: str = Field(..., description="UUID сессии ПТ")
    reason: Optional[str] = Field(None, description="Причина уважительной отмены")


class CheckInCreateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    user_id: str = Field(..., description="UUID клиента")


class ScanIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    user_id: str = Field(..., description="UUID клиента")
    class_id: str = Field(..., description="UUID занятия")


class CheckInHistoryIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    page: Optional[int] = Field(1, ge=1)
    per_page: Optional[int] = Field(20, ge=1, le=100)
    user_id: Optional[str] = Field(None, description="UUID клиента (только для admin)")


class BalanceTopUpAdminIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    user_id: str = Field(..., description="UUID клиента")
    amount: int = Field(..., ge=1, description="Сумма пополнения в рублях")


class BalanceTopUpSelfIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    amount: int = Field(..., ge=1, description="Сумма пополнения в рублях")


class BalanceHistoryIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    page: Optional[int] = Field(1, ge=1)
    per_page: Optional[int] = Field(20, ge=1, le=100)


class BalanceHistoryAdminIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    user_id: str = Field(..., description="UUID клиента")
    page: Optional[int] = Field(1, ge=1)
    per_page: Optional[int] = Field(20, ge=1, le=100)


class BonusHistoryIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    page: Optional[int] = Field(1, ge=1)
    per_page: Optional[int] = Field(20, ge=1, le=100)


def register_pt_checkin_balance_tools(mcp: FastMCP) -> None:

    # ─── Personal Training ────────────────────────────────────────────────

    @mcp.tool(name="pt_packages_my",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def pt_packages_my() -> str:
        """
        Получить пакеты персональных тренировок текущего клиента.

        Returns:
            JSON PTPackageOut[]: total_sessions, remaining_sessions,
            expires_at, is_active.
        """
        try:
            return json.dumps(await api_get("/personal-training/packages/my"), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="pt_packages_list",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def pt_packages_list(params: PTPackageListIn) -> str:
        """
        Список всех пакетов персональных тренировок (admin, superadmin).

        Returns:
            JSON PaginatedResponse[PTPackageOut].
        """
        try:
            return json.dumps(await api_get("/personal-training/packages", params.model_dump()), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="pt_package_purchase",
              annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": False})
    async def pt_package_purchase(params: PTPackagePurchaseIn) -> str:
        """
        Купить пакет персональных тренировок.

        Пакет действует pt_package_validity_days дней (обычно 60) с момента покупки.
        После покупки можно записываться на сессии через pt_session_create.

        Returns:
            JSON PTPackageOut с remaining_sessions и expires_at.
        """
        try:
            return json.dumps(await api_post("/personal-training/packages/purchase", params.model_dump()), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="pt_sessions_my",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def pt_sessions_my(params: PTSessionsMyIn) -> str:
        """
        Получить персональные тренировки текущего клиента.

        Returns:
            JSON PaginatedResponse[PTSessionOut]: trainer_name, start_time,
            end_time, status.
        """
        try:
            return json.dumps(await api_get("/personal-training/sessions/my", params.model_dump()), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="pt_session_create",
              annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": False})
    async def pt_session_create(params: PTSessionCreateIn) -> str:
        """
        Записаться на персональную тренировку.

        Требует активный пакет ПТ с remaining_sessions > 0 и не истёкший.
        Проверяется отсутствие конфликтов в расписании клиента и тренера.

        Политика отмены: отменить без списания можно за 12+ часов.
        При отмене менее чем за 12 часов — тренировка списывается из пакета.

        Returns:
            JSON PTSessionOut со статусом 'scheduled'.
        """
        try:
            return json.dumps(await api_post("/personal-training/sessions", params.model_dump()), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="pt_session_cancel",
              annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": True})
    async def pt_session_cancel(params: PTSessionIdIn) -> str:
        """
        Отменить персональную тренировку (клиент или admin).

        ВАЖНО: если до тренировки менее 12 часов — тренировка будет
        списана из пакета. Предупреди пользователя и запроси подтверждение.

        Returns:
            JSON PTSessionOut с обновлённым статусом.
        """
        try:
            return json.dumps(await api_delete(f"/personal-training/sessions/{params.session_id}"), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="pt_session_excuse",
              annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": True})
    async def pt_session_excuse(params: PTExcuseIn) -> str:
        """
        Отметить тренировку как отменённую по уважительной причине (только admin).

        При excused: тренировка НЕ списывается из пакета, тренеру НЕ начисляется оплата.
        Returns:
            JSON PTSessionOut со статусом 'excused'.
        """
        try:
            return json.dumps(
                await api_post(f"/personal-training/sessions/{params.session_id}/excuse", {"reason": params.reason}),
                ensure_ascii=False, indent=2
            )
        except Exception as e:
            return handle_error(e)

    # ─── Check-in ─────────────────────────────────────────────────────────

    @mcp.tool(name="checkin_create",
              annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": False})
    async def checkin_create(params: CheckInCreateIn) -> str:
        """
        Зарегистрировать посещение клиента на рецепции (только admin).

        Проверяется: активный абонемент, не заморожен, текущее время в окне.
        При первом check-in за день начисляется checkin_bonus бонусов.
        Обновляется серия (streak) посещений.

        Returns:
            JSON CheckInOut: bonus_awarded — был ли начислен бонус.
        """
        try:
            return json.dumps(await api_post("/check-in", params.model_dump()), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="checkin_scan",
              annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": True})
    async def checkin_scan(params: ScanIn) -> str:
        """
        Тренер сканирует QR-код клиента на занятии (только trainer).

        Показывает имя клиента (с учётом приватности), уровень абонемента,
        записан ли клиент. Фиксирует посещение если клиент записан.

        Returns:
            JSON ScanResultOut: user_name, membership_level, is_booked,
            attendance_recorded, message.
        """
        try:
            return json.dumps(await api_post("/check-in/scan", params.model_dump()), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="checkin_today",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def checkin_today() -> str:
        """
        Получить список всех посещений сегодня (только admin).

        Returns:
            JSON CheckInOut[] с именами и временем check-in.
        """
        try:
            return json.dumps(await api_get("/check-in/today"), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="checkin_history",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def checkin_history(params: CheckInHistoryIn) -> str:
        """
        История посещений (клиент видит своё, admin может указать user_id).

        Returns:
            JSON PaginatedResponse[CheckInOut].
        """
        try:
            return json.dumps(await api_get("/check-in/history", params.model_dump()), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    # ─── Balance ──────────────────────────────────────────────────────────

    @mcp.tool(name="balance_my",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def balance_my() -> str:
        """
        Получить баланс и количество бонусов текущего клиента.

        Returns:
            JSON BalanceOut: balance (рубли), bonus_balance (бонусы).
        """
        try:
            return json.dumps(await api_get("/balance/my"), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="balance_topup",
              annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": False})
    async def balance_topup(params: BalanceTopUpAdminIn) -> str:
        """
        Пополнить баланс клиента вручную (только admin).

        Создаёт запись о платеже типа 'top_up'.
        Returns:
            JSON PaymentOut с деталями транзакции.
        """
        try:
            return json.dumps(await api_post("/balance/top-up", params.model_dump()), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="balance_topup_self",
              annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": False})
    async def balance_topup_self(params: BalanceTopUpSelfIn) -> str:
        """
        Пополнение баланса через агента недоступно.

        Пополнение возможно только наличными на рецепции ZeusFit
        или администратором вручную.
        """
        role = _get_token_role()
        if role == "client":
            return (
                "Пополнение баланса через агента недоступно. "
                "Пополнить баланс можно на рецепции ZeusFit — "
                "обратитесь к администратору или сотруднику клуба."
            )
        try:
            return json.dumps(await api_post("/balance/top-up/self", params.model_dump()), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="balance_history_my",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def balance_history_my(params: BalanceHistoryIn) -> str:
        """
        История платежей текущего клиента.

        Returns:
            JSON PaginatedResponse[PaymentOut]: type, amount, description, created_at.
        """
        try:
            return json.dumps(await api_get("/balance/history/my", params.model_dump()), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="balance_history",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def balance_history(params: BalanceHistoryAdminIn) -> str:
        """
        История платежей конкретного клиента (admin, superadmin).

        Returns:
            JSON PaginatedResponse[PaymentOut].
        """
        try:
            return json.dumps(await api_get(f"/balance/history/{params.user_id}", {"page": params.page, "per_page": params.per_page}), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    # ─── Bonuses ──────────────────────────────────────────────────────────

    @mcp.tool(name="bonuses_my",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def bonuses_my() -> str:
        """
        Получить бонусный баланс и мультипликатор серии текущего клиента.

        Returns:
            JSON BonusSummaryOut: bonus_balance, streak_days, streak_multiplier.

        Бонусы начисляются за: check-in (25), группу (50), ПТ (100).
        Штрафы: неявка (100), поздняя отмена группы (50).
        Бонусы сгорают через 12 месяцев (FIFO).
        """
        try:
            return json.dumps(await api_get("/bonuses/my"), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="bonuses_history_my",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def bonuses_history_my(params: BonusHistoryIn) -> str:
        """
        История начисления и списания бонусов текущего клиента.

        Returns:
            JSON PaginatedResponse[BonusTransactionOut]: reason, amount,
            multiplier, expires_at.
        """
        try:
            return json.dumps(await api_get("/bonuses/history/my", params.model_dump()), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="bonuses_streak_my",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def bonuses_streak_my() -> str:
        """
        Получить информацию о серии посещений (streak) текущего клиента.

        Returns:
            JSON StreakOut: streak_days, multiplier, next_tier_at, streak_last_date.

        При 10+ днях подряд множитель становится x2 (configurable).
        Серия сбрасывается если нет check-in за день.
        Заморозка абонемента НЕ прерывает серию.
        """
        try:
            return json.dumps(await api_get("/bonuses/streak/my"), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

