/**
 * API-клиент для лендинга.
 * Загружает публичные данные через Next.js API proxy (обход CORS).
 */

// ─── Types ───────────────────────────────────────────────────────────────────

export interface MembershipLevel {
  id: string;
  name: string;
  description: string;
  group_access: boolean;
  is_active: boolean;
  sort_order: number;
}

export interface TimeWindow {
  id: string;
  name: string;
  start_time: string | null;
  end_time: string | null;
  is_full_day: boolean;
  is_active: boolean;
  sort_order: number;
}

export interface MembershipDuration {
  id: string;
  name: string;
  period_count: number;
  discount_multiplier: number;
  is_active: boolean;
  sort_order: number;
}

export interface BasePrice {
  id: string;
  level_id: string;
  window_id: string;
  level_name: string;
  window_name: string;
  price: number;
}

export interface Trainer {
  id: string;
  first_name: string;
  last_name: string;
  photo_url: string | null;
  bio: string | null;
  specializations: string[] | null;
}

export interface ClassType {
  id: string;
  name: string;
  description: string | null;
  color: string | null;
  icon: string | null;
  is_active: boolean;
}

// ─── Fetch helpers ───────────────────────────────────────────────────────────

async function fetchJson<T>(path: string): Promise<T> {
  // Публичные эндпоинты бэкенда живут под /api/public/* — идём туда через
  // общий catch-all прокси `/api/[...path]`, авторизация не нужна.
  const res = await fetch(`/api/public${path}`, {
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`API error: ${res.status}`);
  return res.json();
}

// ─── API functions ───────────────────────────────────────────────────────────

export async function getMembershipLevels() {
  return fetchJson<MembershipLevel[]>("/membership-levels");
}

export async function getTimeWindows() {
  return fetchJson<TimeWindow[]>("/time-windows");
}

export async function getMembershipDurations() {
  return fetchJson<MembershipDuration[]>("/membership-durations");
}

export async function getBasePrices() {
  return fetchJson<BasePrice[]>("/base-prices");
}

export async function getTrainers() {
  return fetchJson<Trainer[]>("/trainers");
}

export async function getClassTypes() {
  return fetchJson<ClassType[]>("/class-types");
}

// ─── Price calculation ──────────────────────────────────────────────────────

export function calcPrice(
  basePrice: number,
  duration: MembershipDuration,
): {
  withoutDiscount: number;
  total: number;
  discount: number;
  perPeriod: number;
} {
  const withoutDiscount = basePrice * duration.period_count;
  const total = Math.round(withoutDiscount * duration.discount_multiplier);
  const discount = withoutDiscount - total;
  const perPeriod = Math.round(total / duration.period_count);
  return { withoutDiscount, total, discount, perPeriod };
}

// ─── Format helpers ──────────────────────────────────────────────────────────

export function formatPrice(amount: number): string {
  return new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    maximumFractionDigits: 0,
  }).format(amount);
}
