/**
 * lib/api-client.ts
 *
 * Типобезопасный API-клиент для Zeus API.
 * Использует token-manager.ts для авто-рефреша JWT.
 */

import { getValidToken } from "./token-manager";
import type { ErrorResponse, PaginatedResponse } from "./types";

// Все запросы идут через Next.js прокси `/api/[...path]` → бэкенд.
// Браузер никогда не ходит на API напрямую — это убирает CORS как класс
// и позволяет в проде держать FastAPI закрытым от внешнего мира.
const API_URL = "/api";

export class ApiError extends Error {
  constructor(
    public status: number,
    public errorCode: string,
    public details?: Record<string, unknown> | string[] | null,
  ) {
    super(errorCode);
    this.name = "ApiError";
  }
}

async function request<T>(
  path: string,
  options?: RequestInit,
): Promise<T> {
  const token = await getValidToken();

  const res = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options?.headers ?? {}),
    },
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({} as Partial<ErrorResponse>));
    throw new ApiError(
      res.status,
      (body as ErrorResponse).error_code ?? `HTTP_${res.status}`,
      (body as ErrorResponse).details,
    );
  }

  if (res.status === 204) return undefined as T;
  return res.json();
}

export const api = {
  get: <T>(path: string) => request<T>(path),

  post: <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: "POST",
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),

  patch: <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: "PATCH",
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),

  put: <T>(path: string, body?: unknown) =>
    request<T>(path, {
      method: "PUT",
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),

  delete: <T = void>(path: string) =>
    request<T>(path, { method: "DELETE" }),

  paginated: <T>(path: string, page = 1, perPage = 20) =>
    request<PaginatedResponse<T>>(
      `${path}${path.includes("?") ? "&" : "?"}page=${page}&per_page=${perPage}`,
    ),
};
