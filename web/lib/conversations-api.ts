/**
 * lib/conversations-api.ts
 *
 * Browser-side API client for conversations.
 * Replaces localStorage-based chat storage.
 */

const API_URL = "/api";

// ── Types ────────────────────────────────────────────────────────────────────

export interface ConversationOut {
  id: string;
  user_id: string;
  title: string;
  is_pinned: boolean;
  created_at: string; // ISO 8601
  updated_at: string; // ISO 8601
}

export interface MessageOut {
  id: string;
  conversation_id: string;
  role: "user" | "assistant" | "system" | "tool";
  content: string;
  tool_calls: unknown[] | null;
  created_at: string;
}

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  per_page: number;
  pages: number;
}

// ── Internal helper ──────────────────────────────────────────────────────────

async function apiCall<T>(path: string, options?: RequestInit): Promise<T> {
  const { getValidToken } = await import("./token-manager");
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
    const err = await res.json().catch(() => ({}));
    throw new Error((err as any).message ?? `HTTP ${res.status}`);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

// ── Conversations ────────────────────────────────────────────────────────────

export async function listConversations(
  page = 1,
  per_page = 50,
): Promise<Paginated<ConversationOut>> {
  return apiCall(`/conversations?page=${page}&per_page=${per_page}`);
}

export async function createConversation(opts?: {
  id?: string;
  title?: string;
}): Promise<ConversationOut> {
  return apiCall("/conversations", {
    method: "POST",
    body: JSON.stringify({
      id: opts?.id ?? undefined,
      title: opts?.title ?? "Новый чат",
    }),
  });
}

export async function updateConversation(
  id: string,
  data: { title?: string; is_pinned?: boolean },
): Promise<ConversationOut> {
  return apiCall(`/conversations/${id}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export async function deleteConversation(id: string): Promise<void> {
  return apiCall(`/conversations/${id}`, { method: "DELETE" });
}

// ── Messages ─────────────────────────────────────────────────────────────────

export async function listMessages(
  conversationId: string,
  page = 1,
  per_page = 100,
): Promise<Paginated<MessageOut>> {
  return apiCall(
    `/conversations/${conversationId}/messages?page=${page}&per_page=${per_page}`,
  );
}
