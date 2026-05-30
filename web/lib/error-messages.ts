/**
 * lib/error-messages.ts
 *
 * Маппинг бизнес-кодов ошибок API → русские сообщения для UI.
 * Источник: UX_FLOWS.md (ERROR_MESSAGES map)
 */

import { ApiError } from "./api-client";

const ERROR_MESSAGES: Record<string, string> = {
  NOT_FOUND: "Запрашиваемый ресурс не найден",
  ALREADY_EXISTS: "Такая запись уже существует",
  INVALID_CREDENTIALS: "Неверный номер телефона или пароль",
  USER_BLOCKED: "Аккаунт заблокирован. Обратитесь к администратору",
  FORBIDDEN: "Недостаточно прав для этого действия",
  VALIDATION_ERROR: "Проверьте правильность заполнения полей",
  INSUFFICIENT_BALANCE: "Недостаточно средств на балансе. Пополните на рецепции",
  INSUFFICIENT_BONUSES: "Недостаточно бонусов",
  MEMBERSHIP_REQUIRED: "Для этого действия необходим активный абонемент",
  MEMBERSHIP_LEVEL_INSUFFICIENT: "Ваш уровень абонемента не включает эту возможность",
  OUTSIDE_TIME_WINDOW: "Действие вне разрешённого временного окна вашего абонемента",
  CLASS_FULL: "Все места заняты. Попробуйте другое время",
  ALREADY_BOOKED: "Вы уже записаны на это занятие",
  BOOKING_NOT_ALLOWED: "Запись на это занятие недоступна",
  CANCELLATION_NOT_ALLOWED: "Отмена невозможна для этой записи",
  MEMBERSHIP_ALREADY_ACTIVE: "У вас уже есть активный абонемент",
  MEMBERSHIP_NOT_ACTIVE: "Абонемент неактивен",
  FREEZE_LIMIT_REACHED: "Исчерпан лимит заморозок на этот год (максимум 2)",
  FREEZE_DURATION_INVALID: "Длительность заморозки: от 7 до 30 дней",
  MEMBERSHIP_FROZEN: "Абонемент заморожен. Действие недоступно",
  MEMBERSHIP_NOT_FROZEN: "Абонемент не заморожен",
  PACKAGE_EXHAUSTED: "В пакете не осталось сессий",
  PACKAGE_EXPIRED: "Срок действия пакета истёк",
  SESSION_NOT_SCHEDULED: "Действие возможно только для запланированных сессий",
  TRAINER_CONFLICT: "Тренер занят в выбранное время",
  CLIENT_CONFLICT: "У вас уже есть занятие в это время",
  RATE_LIMITED: "Слишком много попыток. Подождите минуту",
  SALARY_ALREADY_CALCULATED: "Зарплата за этот период уже рассчитана",
  SALARY_ALREADY_PAID: "Зарплата уже выплачена",
  DUPLICATE_CHECK_IN: "Check-in уже выполнен",
  OUT_OF_STOCK: "Товара нет в наличии",
  BASE_PRICE_EXISTS: "Цена для этой комбинации уже задана",
  TOKEN_EXPIRED: "Сессия истекла. Войдите заново",
};

/**
 * Возвращает русское сообщение для бизнес-кода ошибки.
 * Для неизвестных кодов — дефолтное сообщение.
 */
export function getErrorMessage(code: string): string {
  return ERROR_MESSAGES[code] ?? "Произошла ошибка. Попробуйте позже";
}

/**
 * Извлекает русское сообщение из ApiError.
 */
export function getApiErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return getErrorMessage(error.errorCode);
  }
  if (error instanceof Error) {
    return error.message;
  }
  return "Произошла ошибка. Попробуйте позже";
}
