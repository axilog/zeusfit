/**
 * lib/format.ts
 *
 * Форматирование денег, дат, чисел для русской локали.
 * API хранит суммы в рублях (integer).
 */

/**
 * Форматирует сумму в рублях: 71400 → "71 400 ₽"
 * @param rubles сумма в рублях
 * @param showSign показать +/- перед суммой
 */
export function formatMoney(rubles: number, showSign = false): string {
  const formatted = new Intl.NumberFormat("ru-RU", {
    minimumFractionDigits: rubles % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(rubles));

  const sign = showSign && rubles > 0 ? "+" : rubles < 0 ? "−" : "";
  return `${sign}${formatted} ₽`;
}

/**
 * Форматирует бонусы: 1200 → "1 200 б."
 */
export function formatBonuses(amount: number, showSign = false): string {
  const formatted = new Intl.NumberFormat("ru-RU").format(Math.abs(amount));
  const sign = showSign && amount > 0 ? "+" : amount < 0 ? "−" : "";
  return `${sign}${formatted} б.`;
}

// Все форматтеры — в МСК. Время и даты в системе хранятся и трактуются в
// Europe/Moscow; без явного timeZone Intl использовал бы локальную зону
// браузера, что давало бы сдвиг дня/времени для клиентов вне МСК.
const MSK_TZ = "Europe/Moscow";

const DATE_FORMAT = new Intl.DateTimeFormat("ru-RU", {
  timeZone: MSK_TZ,
  day: "numeric",
  month: "long",
  year: "numeric",
});

const DATE_SHORT = new Intl.DateTimeFormat("ru-RU", {
  timeZone: MSK_TZ,
  day: "numeric",
  month: "short",
});

const DATE_TIME = new Intl.DateTimeFormat("ru-RU", {
  timeZone: MSK_TZ,
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
});

const TIME_FORMAT = new Intl.DateTimeFormat("ru-RU", {
  timeZone: MSK_TZ,
  hour: "2-digit",
  minute: "2-digit",
});

/**
 * "22 марта 2026"
 */
export function formatDate(date: string | Date): string {
  return DATE_FORMAT.format(new Date(date));
}

/**
 * "22 мар."
 */
export function formatDateShort(date: string | Date): string {
  return DATE_SHORT.format(new Date(date));
}

/**
 * "22 марта, 10:00"
 */
export function formatDateTime(date: string | Date): string {
  return DATE_TIME.format(new Date(date));
}

/**
 * "10:00"
 */
export function formatTime(date: string | Date): string {
  return TIME_FORMAT.format(new Date(date));
}

const MSK_DATE_FMT = new Intl.DateTimeFormat("sv", { timeZone: MSK_TZ }); // "YYYY-MM-DD"
const MSK_TIME_FMT = new Intl.DateTimeFormat("en", {
  timeZone: MSK_TZ,
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});
// day-of-week в МСК: 1 = Mon … 7 = Sun (стандарт ISO, как Intl с шведской локалью)
const MSK_WEEKDAY_FMT = new Intl.DateTimeFormat("en-US", {
  timeZone: MSK_TZ,
  weekday: "short",
});
const WEEKDAY_INDEX: Record<string, number> = {
  Mon: 0, Tue: 1, Wed: 2, Thu: 3, Fri: 4, Sat: 5, Sun: 6,
};

/**
 * Разбирает ISO-строку с любым UTC-offset и возвращает дату/время
 * в московском часовом поясе для подстановки в <input type="date/time">.
 */
export function toMoscowInputs(isoString: string): { date: string; time: string } {
  const d = new Date(isoString);
  return {
    date: MSK_DATE_FMT.format(d),           // "2024-01-01"
    time: MSK_TIME_FMT.format(d),            // "22:00"
  };
}

/**
 * Возвращает дату "YYYY-MM-DD" в московском часовом поясе.
 * Принимает Date или строку с временем (ISO либо что-то распарсиваемое new Date).
 */
export function toMoscowDateStr(input: Date | string): string {
  return MSK_DATE_FMT.format(input instanceof Date ? input : new Date(input));
}

/**
 * Индекс дня недели в МСК: 0 = Пн … 6 = Вс.
 * Нужен потому что Date.getDay() возвращает день в локальной зоне браузера.
 */
export function moscowWeekdayIndex(input: Date | string): number {
  const d = input instanceof Date ? input : new Date(input);
  return WEEKDAY_INDEX[MSK_WEEKDAY_FMT.format(d)] ?? 0;
}

/**
 * Возвращает массив из 7 дней (Пн—Вс) той недели, в которую попадает refInput,
 * в виде строк "YYYY-MM-DD" в МСК. Без Date-объектов — это просто календарь,
 * который не зависит от зоны браузера.
 */
export function mskWeekDates(refInput: Date | string): string[] {
  const refStr = toMoscowDateStr(refInput);
  const [y, m, d] = refStr.split("-").map(Number);
  // UTC-арифметика как чисто календарь: год/месяц/день без TZ-сдвигов.
  const utc = new Date(Date.UTC(y, m - 1, d));
  const weekday = moscowWeekdayIndex(refInput); // 0=Пн … 6=Вс
  utc.setUTCDate(utc.getUTCDate() - weekday);
  return Array.from({ length: 7 }, (_, i) => {
    const dt = new Date(utc);
    dt.setUTCDate(utc.getUTCDate() + i);
    return dt.toISOString().slice(0, 10);
  });
}

/**
 * Сдвиг строки даты на ±N дней (календарно, без TZ).
 * Принимает "YYYY-MM-DD", возвращает "YYYY-MM-DD".
 */
export function shiftDateStr(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  utc.setUTCDate(utc.getUTCDate() + deltaDays);
  return utc.toISOString().slice(0, 10);
}

/**
 * Относительная дата: "Сегодня", "Завтра", "Через 3 дня", "5 дней назад"
 */
export function formatRelativeDate(date: string | Date): string {
  const target = new Date(date);
  const now = new Date();
  const diffMs = target.getTime() - now.getTime();
  const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return "Сегодня";
  if (diffDays === 1) return "Завтра";
  if (diffDays === -1) return "Вчера";
  if (diffDays > 1 && diffDays <= 7) return `Через ${diffDays} ${pluralize(diffDays, "день", "дня", "дней")}`;
  if (diffDays < -1 && diffDays >= -7) return `${Math.abs(diffDays)} ${pluralize(Math.abs(diffDays), "день", "дня", "дней")} назад`;
  return formatDateShort(date);
}

/**
 * Русское склонение: pluralize(5, "день", "дня", "дней") → "дней"
 */
export function pluralize(n: number, one: string, few: string, many: string): string {
  const abs = Math.abs(n) % 100;
  const lastDigit = abs % 10;
  if (abs > 10 && abs < 20) return many;
  if (lastDigit > 1 && lastDigit < 5) return few;
  if (lastDigit === 1) return one;
  return many;
}
