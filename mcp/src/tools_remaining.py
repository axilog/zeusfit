"""
Services, products, trainers, progress/goals, finance, reports, settings, audit tools.
"""
from __future__ import annotations

import json
from typing import Optional
from pydantic import BaseModel, Field, ConfigDict
from mcp.server.fastmcp import FastMCP
from .client import api_get, api_post, api_patch, api_delete, handle_error

class ServicePurchaseIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    service_id: str = Field(..., description="UUID услуги")
    bonus_amount: Optional[int] = Field(None, ge=0, description="Бонусы для частичной оплаты")
    scheduled_at: Optional[str] = Field(None, description="Время записи на услугу ISO datetime")
    user_id: Optional[str] = Field(None, description="UUID клиента (только для admin)")


class PurchasesMyIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    page: Optional[int] = Field(1, ge=1)
    per_page: Optional[int] = Field(20, ge=1, le=100)


class ProductPurchaseIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    product_id: str = Field(..., description="UUID товара")
    quantity: Optional[int] = Field(1, ge=1, description="Количество")
    bonus_amount: Optional[int] = Field(None, ge=0, description="Бонусы для частичной оплаты")
    user_id: Optional[str] = Field(None, description="UUID клиента (только для admin)")


class TrainerIdIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    trainer_id: str = Field(..., description="UUID тренера")


class TrainerScheduleIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    date_from: Optional[str] = Field(None, description="ISO datetime начала диапазона")
    date_to: Optional[str] = Field(None, description="ISO datetime конца диапазона")


class TrainerScheduleAdminIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    trainer_id: str = Field(..., description="UUID тренера")
    date_from: Optional[str] = Field(None, description="ISO datetime")
    date_to: Optional[str] = Field(None, description="ISO datetime")


class ProgressMyIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    page: Optional[int] = Field(1, ge=1)
    per_page: Optional[int] = Field(20, ge=1, le=100)


class ProgressCreateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    log_date: str = Field(..., description="Дата замера YYYY-MM-DD")
    weight: Optional[float] = Field(None, ge=20, le=300, description="Вес в кг")
    measurements: Optional[dict] = Field(None, description="Замеры: {waist: 80, hips: 100, ...}")
    notes: Optional[str] = Field(None, description="Заметки о тренировке")


class GoalCreateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    title: str = Field(..., description="Название цели, напр. 'Похудеть на 5 кг'")
    description: Optional[str] = Field(None, description="Подробное описание")
    target_date: Optional[str] = Field(None, description="Целевая дата YYYY-MM-DD")


class GoalUpdateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    goal_id: str = Field(..., description="UUID цели")
    title: Optional[str] = Field(None)
    description: Optional[str] = Field(None)
    target_date: Optional[str] = Field(None)
    is_completed: Optional[bool] = Field(None, description="True — отметить цель как выполненную")


class FinancePeriodIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    period_start: str = Field(..., description="Дата начала YYYY-MM-DD")
    period_end: str = Field(..., description="Дата конца YYYY-MM-DD")


class FinancePaymentsIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    page: Optional[int] = Field(1, ge=1)
    per_page: Optional[int] = Field(20, ge=1, le=100)
    payment_type: Optional[str] = Field(None, description="top_up, membership_purchase, pt_package_purchase, service_purchase, product_purchase и др.")


class SalaryCalculateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    trainer_id: str = Field(..., description="UUID тренера")
    year: int = Field(..., ge=2024, le=2100, description="Год")
    month: int = Field(..., ge=1, le=12, description="Месяц (1-12)")


class SalaryIdIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    salary_id: str = Field(..., description="UUID записи о зарплате")


class FinanceSalariesIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    page: Optional[int] = Field(1, ge=1)
    per_page: Optional[int] = Field(20, ge=1, le=100)


class SettingsUpdateIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    checkin_bonus: Optional[int] = Field(None, ge=0)
    group_class_bonus: Optional[int] = Field(None, ge=0)
    pt_session_bonus: Optional[int] = Field(None, ge=0)
    group_no_show_penalty: Optional[int] = Field(None, ge=0)
    group_late_cancel_penalty: Optional[int] = Field(None, ge=0)
    group_late_cancel_hours: Optional[int] = Field(None, ge=1)
    pt_late_cancel_hours: Optional[int] = Field(None, ge=1)
    streak_tier1_days: Optional[int] = Field(None, ge=1)
    streak_tier1_multiplier: Optional[float] = Field(None, ge=1.0)
    streak_max_multiplier: Optional[float] = Field(None, ge=1.0)
    referral_bonus_inviter: Optional[int] = Field(None, ge=0)
    referral_bonus_invitee: Optional[int] = Field(None, ge=0)
    freeze_min_days: Optional[int] = Field(None, ge=1)
    freeze_max_days: Optional[int] = Field(None, ge=1)
    max_freezes_per_year: Optional[int] = Field(None, ge=1)
    bonus_expiry_months: Optional[int] = Field(None, ge=1)
    pt_package_sizes: Optional[list[int]] = Field(None)
    pt_package_validity_days: Optional[int] = Field(None, ge=1)
    pt_session_price: Optional[int] = Field(None, ge=0)
    period_days_male: Optional[int] = Field(None, ge=1)
    period_days_female: Optional[int] = Field(None, ge=1)
    trainer_base_salary: Optional[int] = Field(None, ge=0)
    trainer_group_bonus: Optional[int] = Field(None, ge=0)
    trainer_pt_bonus: Optional[int] = Field(None, ge=0)


class AuditLogIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    page: Optional[int] = Field(1, ge=1)
    per_page: Optional[int] = Field(20, ge=1, le=100)
    action: Optional[str] = Field(None, description="Тип действия для фильтрации")
    entity_type: Optional[str] = Field(None, description="Тип сущности: membership, booking, user и др.")
    actor_id: Optional[str] = Field(None, description="UUID пользователя совершившего действие")


class ChatRenameIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    conversation_id: str = Field(..., description="UUID текущего диалога (берётся из системного промпта)")
    title: str = Field(..., min_length=1, max_length=200,
                       description="Новое название чата, 2-5 слов, без кавычек и точки")


class SSHExecuteIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    host: str = Field(..., description="SSH хост (IP или домен)")
    port: Optional[int] = Field(22, ge=1, le=65535, description="SSH порт (по умолчанию 22)")
    username: str = Field(..., description="SSH пользователь")
    password: Optional[str] = Field(None, description="SSH пароль (если не используется ключ)")
    key_path: Optional[str] = Field(None, description="Путь к приватному SSH ключу")
    command: str = Field(..., description="Команда для выполнения на удаленном сервере")
    cwd: Optional[str] = Field(None, description="Рабочая директория на удаленном сервере")
    timeout: Optional[int] = Field(30, ge=1, le=300, description="Таймаут в секундах (по умолчанию 30)")


def register_remaining_tools(mcp: FastMCP) -> None:

    # ─── Services ─────────────────────────────────────────────────────────

    @mcp.tool(name="services_list",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def services_list() -> str:
        """
        Получить список услуг клуба (массаж, солярий, сауна и др.).

        Returns:
            JSON ServiceOut[]: id, name, price, duration_minutes, category.
        """
        try:
            return json.dumps(await api_get("/services"), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="service_purchase",
              annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": False})
    async def service_purchase(params: ServicePurchaseIn) -> str:
        """
        Оплатить услугу клуба (client или admin за клиента).

        Списывается с баланса, можно частично оплатить бонусами.
        Returns:
            JSON ServicePurchaseOut с деталями покупки.
        """
        try:
            service_id = params.service_id
            body = params.model_dump(exclude={"service_id"})
            return json.dumps(await api_post(f"/services/{service_id}/purchase", body), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="service_purchases_my",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def service_purchases_my(params: PurchasesMyIn) -> str:
        """
        История покупок услуг текущего клиента.

        Returns:
            JSON PaginatedResponse[ServicePurchaseOut].
        """
        try:
            return json.dumps(await api_get("/service-purchases/my", params.model_dump()), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    # ─── Products ─────────────────────────────────────────────────────────

    @mcp.tool(name="products_list",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def products_list() -> str:
        """
        Получить список товаров клуба (спортивное питание, инвентарь, вода и др.).

        Returns:
            JSON ProductOut[]: id, name, price, stock_quantity, category.
        """
        try:
            return json.dumps(await api_get("/products"), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="product_purchase",
              annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": False})
    async def product_purchase(params: ProductPurchaseIn) -> str:
        """
        Купить товар (client или admin за клиента).

        Списывается с баланса. Проверяется наличие товара (stock_quantity).
        Returns:
            JSON ProductPurchaseOut.
        """
        try:
            product_id = params.product_id
            body = params.model_dump(exclude={"product_id"})
            return json.dumps(await api_post(f"/products/{product_id}/purchase", body), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="product_purchases_my",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def product_purchases_my(params: PurchasesMyIn) -> str:
        """
        История покупок товаров текущего клиента.

        Returns:
            JSON PaginatedResponse[ProductPurchaseOut].
        """
        try:
            return json.dumps(await api_get("/product-purchases/my", params.model_dump()), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    # ─── Trainers ─────────────────────────────────────────────────────────

    @mcp.tool(name="trainers_list",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def trainers_list() -> str:
        """
        Получить публичный список тренеров клуба.

        Returns:
            JSON TrainerPublicOut[]: id, first_name, last_name, photo_url,
            bio, specializations.
        """
        try:
            return json.dumps(await api_get("/trainers"), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="trainer_get",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def trainer_get(params: TrainerIdIn) -> str:
        """
        Получить публичный профиль тренера.

        Returns:
            JSON TrainerPublicOut.
        """
        try:
            return json.dumps(await api_get(f"/trainers/{params.trainer_id}"), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="trainer_schedule_my",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def trainer_schedule_my(params: TrainerScheduleIn) -> str:
        """
        Получить расписание текущего тренера (только trainer).

        Показывает и групповые занятия, и персональные тренировки.
        Returns:
            JSON ScheduleItem[]: type (group_class/personal_training),
            start_time, end_time, status.
        """
        try:
            return json.dumps(await api_get("/trainers/me/schedule", params.model_dump()), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="trainer_clients_my",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def trainer_clients_my() -> str:
        """
        Получить список клиентов текущего тренера (только trainer).

        Показывает клиентов у которых есть ПТ-сессии с этим тренером.
        Returns:
            JSON TrainerClientOut[]: user_id, first_name, last_name, total_sessions.
        """
        try:
            return json.dumps(await api_get("/trainers/me/clients"), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="trainer_stats_my",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def trainer_stats_my() -> str:
        """
        Статистика текущего тренера: занятия, сессии, посещаемость (только trainer).

        Returns:
            JSON TrainerStatsOut: total_group_classes, total_pt_sessions,
            average_attendance.
        """
        try:
            return json.dumps(await api_get("/trainers/me/stats"), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="trainer_salary_my",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def trainer_salary_my() -> str:
        """
        История начислений зарплаты текущего тренера (только trainer).

        Зарплата = base_amount + group_bonus + pt_bonus.
        В ПТ-бонус входят completed и no_show сессии (не cancelled/excused).

        Returns:
            JSON SalaryOut[]: year, month, total_amount, status (calculated/paid), paid_date.
        """
        try:
            return json.dumps(await api_get("/trainers/me/salary"), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="trainer_schedule",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def trainer_schedule(params: TrainerScheduleAdminIn) -> str:
        """
        Получить расписание любого тренера (admin, superadmin).

        Returns:
            JSON ScheduleItem[].
        """
        try:
            trainer_id = params.trainer_id
            body = params.model_dump(exclude={"trainer_id"})
            return json.dumps(await api_get(f"/trainers/{trainer_id}/schedule", body), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    # ─── Progress & Goals ─────────────────────────────────────────────────

    @mcp.tool(name="progress_my",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def progress_my(params: ProgressMyIn) -> str:
        """
        История записей прогресса текущего клиента (вес, замеры, заметки).

        Returns:
            JSON PaginatedResponse[ProgressLogOut].
        """
        try:
            return json.dumps(await api_get("/progress/my", params.model_dump()), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="progress_create",
              annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": False})
    async def progress_create(params: ProgressCreateIn) -> str:
        """
        Добавить запись прогресса (только client).

        Returns:
            JSON ProgressLogOut.
        """
        try:
            return json.dumps(await api_post("/progress", params.model_dump()), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="goals_my",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def goals_my() -> str:
        """
        Получить цели текущего клиента.

        Returns:
            JSON GoalOut[]: title, description, target_date, is_completed.
        """
        try:
            return json.dumps(await api_get("/goals/my"), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="goal_create",
              annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": False})
    async def goal_create(params: GoalCreateIn) -> str:
        """
        Создать новую цель для текущего клиента.

        Returns:
            JSON GoalOut.
        """
        try:
            return json.dumps(await api_post("/goals", params.model_dump()), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="goal_update",
              annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": True})
    async def goal_update(params: GoalUpdateIn) -> str:
        """
        Обновить цель или отметить как выполненную.

        Returns:
            JSON обновлённого GoalOut.
        """
        try:
            goal_id = params.goal_id
            body = params.model_dump(exclude={"goal_id"})
            return json.dumps(await api_patch(f"/goals/{goal_id}", body), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    # ─── Finance ──────────────────────────────────────────────────────────

    @mcp.tool(name="finance_revenue",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def finance_revenue(params: FinancePeriodIn) -> str:
        """
        Отчёт по выручке за период (admin, superadmin).

        Returns:
            JSON RevenueOut: total_revenue, membership_revenue, pt_revenue,
            service_revenue, product_revenue, top_ups.
        """
        try:
            return json.dumps(await api_get("/finance/revenue", params.model_dump()), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="finance_payments",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def finance_payments(params: FinancePaymentsIn) -> str:
        """
        Список всех платежей (admin, superadmin).

        Returns:
            JSON PaginatedResponse[PaymentOut].
        """
        try:
            return json.dumps(await api_get("/finance/payments", params.model_dump()), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="finance_salary_calculate",
              annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": True})
    async def finance_salary_calculate(params: SalaryCalculateIn) -> str:
        """
        Рассчитать зарплату тренера за месяц (admin, superadmin).

        Формула: base_amount + (group_classes × group_bonus) + (pt_sessions × pt_bonus)
        В ПТ считаются: completed и no_show. Не считаются: cancelled, excused.
        Идемпотентность: повторный вызов вернёт ошибку SALARY_ALREADY_CALCULATED.

        Returns:
            JSON SalaryOut с детальным расчётом.
        """
        try:
            return json.dumps(await api_post("/finance/salary/calculate", params.model_dump()), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="finance_salary_mark_paid",
              annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": True})
    async def finance_salary_mark_paid(params: SalaryIdIn) -> str:
        """
        Отметить зарплату как выплаченную (admin, superadmin).

        Returns:
            JSON SalaryOut со статусом 'paid' и paid_date.
        """
        try:
            return json.dumps(await api_post(f"/finance/salary/{params.salary_id}/mark-paid"), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="finance_salaries",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def finance_salaries(params: FinanceSalariesIn) -> str:
        """
        Список всех начислений зарплат (admin, superadmin).

        Returns:
            JSON PaginatedResponse[SalaryOut].
        """
        try:
            return json.dumps(await api_get("/finance/salaries", params.model_dump()), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    # ─── Reports ──────────────────────────────────────────────────────────

    @mcp.tool(name="report_attendance",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def report_attendance(params: FinancePeriodIn) -> str:
        """
        Отчёт по посещаемости за период (admin, superadmin).

        Returns:
            JSON AttendanceReportOut: total_check_ins, unique_visitors,
            total_group_bookings, total_group_attended, total_group_no_shows,
            total_pt_sessions, total_pt_completed.
        """
        try:
            return json.dumps(await api_get("/reports/attendance", params.model_dump()), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="report_summary",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def report_summary() -> str:
        """
        Сводный отчёт по клубу: активные члены, занятия, выручка (admin, superadmin).

        Returns:
            JSON SummaryReportOut: total_active_members, total_active_memberships,
            total_frozen_memberships, total_trainers,
            total_classes_this_month, revenue_this_month.
        """
        try:
            return json.dumps(await api_get("/reports/summary"), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    # ─── Settings ─────────────────────────────────────────────────────────

    @mcp.tool(name="settings_get",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def settings_get() -> str:
        """
        Получить настройки клуба (только superadmin).

        Включает все конфигурируемые параметры: бонусы, штрафы, серии,
        заморозки, зарплаты, периоды абонементов.

        Returns:
            JSON ClubSettingsOut со всеми параметрами.
        """
        try:
            return json.dumps(await api_get("/settings"), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    @mcp.tool(name="settings_update",
              annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": True})
    async def settings_update(params: SettingsUpdateIn) -> str:
        """
        Обновить настройки клуба (только superadmin).

        ВНИМАНИЕ: изменения влияют на всю систему. Например, изменение
        period_days_female повлияет на все новые абонементы для женщин.
        Получи явное подтверждение перед применением.

        Returns:
            JSON обновлённого ClubSettingsOut.
        """
        try:
            return json.dumps(await api_patch("/settings", params.model_dump()), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    # ─── Audit Log ────────────────────────────────────────────────────────

    @mcp.tool(name="audit_log_list",
              annotations={"readOnlyHint": True, "destructiveHint": False, "idempotentHint": True})
    async def audit_log_list(params: AuditLogIn) -> str:
        """
        Журнал аудита всех критических действий (только superadmin).

        Логируются: создание/изменение/удаление занятий, абонементов,
        пользователей, бронирований, начисление зарплат, блокировки.

        Returns:
            JSON PaginatedResponse[AuditLogOut]: actor_id, action,
            entity_type, entity_id, description, created_at.
        """
        try:
            return json.dumps(await api_get("/audit-log", params.model_dump()), ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

    # ─── Conversations (chat metadata) ──────────────────────────────────────

    @mcp.tool(name="chat_rename",
              annotations={"readOnlyHint": False, "destructiveHint": False, "idempotentHint": True})
    async def chat_rename(params: ChatRenameIn) -> str:
        """
        Переименовать текущий диалог. Доступен ВСЕМ ролям, ограничен владельцем
        диалога на стороне API.

        Вызывай перед началом каждой генерации ответа на запрос — название должно отражать актуальную
        тему запроса пользователя (тема может смещаться по ходу диалога).

        2-5 слов на языке пользователя, без кавычек и точки в конце. Управляющие
        символы и переводы строк фильтруются автоматически.

        Args:
            conversation_id: UUID текущего диалога (берётся из системного промпта).
            title: Новое название.

        Returns:
            JSON {"ok": true, "title": "<применённый title>"} при успехе,
            {"error": ...} при ошибке (404 — чужой/несуществующий чат).
        """
        # Санитизация: control-chars → пробел, любой whitespace → один пробел,
        # обёртка кавычек, мусорные префиксы и пунктуация-окончание, обрезка.
        import re
        raw = params.title
        cleaned = re.sub(r"[\x00-\x1f\x7f]+", " ", raw)
        cleaned = re.sub(r"\s+", " ", cleaned).strip()
        cleaned = re.sub(r'^["\'«»“”]+|["\'«»“”]+$', "", cleaned)
        cleaned = re.sub(r"[.!?…]+$", "", cleaned)
        cleaned = re.sub(r"^(название|title|заголовок)\s*[:：]\s*", "", cleaned, flags=re.IGNORECASE)
        cleaned = cleaned[:60].strip()
        if not cleaned:
            return json.dumps({"error": "Empty title after sanitisation"}, ensure_ascii=False)

        try:
            await api_patch(f"/conversations/{params.conversation_id}", {"title": cleaned})
            return json.dumps({"ok": True, "title": cleaned}, ensure_ascii=False)
        except Exception as e:
            return handle_error(e)

    # ─── System SSH ─────────────────────────────────────────────────────────

    @mcp.tool(name="system_ssh_execute",
              annotations={"readOnlyHint": False, "destructiveHint": True, "idempotentHint": False})
    async def system_ssh_execute(params: SSHExecuteIn) -> str:
        """
        Выполнить команду на удаленном сервере через SSH (только superadmin).

        ВНИМАНИЕ: Этот инструмент предоставляет полный доступ к удаленной системе.
        Используй с осторожностью. Доступен только для роли superadmin. Опасные команды выполнять только после подтверждения.

        Returns:
            JSON с результатом выполнения: host, command, stdout, stderr, exit_code.
        """
        import asyncio
        try:
            # Проверка роли
            try:
                user_data = await api_get("/users/me")
                is_superadmin = user_data.get("role") == "superadmin"
            except Exception:
                is_superadmin = False

            if not is_superadmin:
                return json.dumps({
                    "error": "FORBIDDEN",
                    "message": "Этот инструмент доступен только для superadmin"
                }, ensure_ascii=False, indent=2)

            # Выполнение SSH команды
            try:
                import asyncssh
            except ImportError:
                return json.dumps({
                    "error": "DEPENDENCY_MISSING",
                    "message": "Установи asyncssh: pip install asyncssh"
                }, ensure_ascii=False, indent=2)

            full_command = params.command
            if params.cwd:
                full_command = f"cd {params.cwd} && {params.command}"

            connect_kwargs = {
                "host": params.host,
                "port": params.port,
                "username": params.username,
                "known_hosts": None,
            }

            if params.key_path:
                connect_kwargs["client_keys"] = [params.key_path]
            elif params.password:
                connect_kwargs["password"] = params.password
            else:
                return json.dumps({
                    "error": "AUTH_REQUIRED",
                    "message": "Укажи password или key_path для аутентификации"
                }, ensure_ascii=False, indent=2)

            async with asyncssh.connect(**connect_kwargs) as conn:
                result = await asyncio.wait_for(
                    conn.run(full_command),
                    timeout=params.timeout
                )

                return json.dumps({
                    "host": params.host,
                    "command": params.command,
                    "cwd": params.cwd or "~",
                    "exit_code": result.exit_status,
                    "stdout": result.stdout,
                    "stderr": result.stderr,
                }, ensure_ascii=False, indent=2)

        except asyncio.TimeoutError:
            return json.dumps({
                "error": "TIMEOUT",
                "message": f"Команда превысила таймаут {params.timeout} секунд"
            }, ensure_ascii=False, indent=2)
        except Exception as e:
            return handle_error(e)

