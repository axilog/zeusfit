/**
 * lib/chat-store.ts
 *
 * Управление списком чатов через API (PostgreSQL).
 * Заменяет предыдущую реализацию на основе localStorage.
 */

import { useState, useEffect } from "react";
import {
  listConversations,
  createConversation,
  updateConversation,
  deleteConversation,
  type ConversationOut,
} from "./conversations-api";

// ── Chat type (mapped from ConversationOut) ──────────────────────────────────

export interface Chat {
  id: string;
  name: string;        // ← ConversationOut.title
  createdAt: number;   // epoch ms
  updatedAt: number;   // epoch ms
  isPinned: boolean;   // ← ConversationOut.is_pinned
}

export function toChat(c: ConversationOut): Chat {
  return {
    id: c.id,
    name: c.title,
    createdAt: new Date(c.created_at).getTime(),
    updatedAt: new Date(c.updated_at).getTime(),
    isPinned: c.is_pinned,
  };
}

// ── Module-level cache + listeners for cross-component reactivity ─────────────

let _chats: Chat[] = [];
let _isLoading = true;
const _listeners = new Set<() => void>();

function _notify() {
  for (const l of _listeners) l();
}

function _setChats(chats: Chat[]) {
  _chats = chats;
  _isLoading = false;
  _notify();
}

// ── Public async refresh ─────────────────────────────────────────────────────

/** Clears the cache (call on logout to prevent showing another user's chats). */
export function clearChatsCache(): void {
  _chats = [];
  _isLoading = true;
  _notify();
}

export function logout(): void {
  localStorage.removeItem("access_token");
  localStorage.removeItem("refresh_token");
  localStorage.removeItem("user_id");
  localStorage.removeItem("user_role");
  localStorage.removeItem("user_firstName");
  localStorage.removeItem("user_lastName");
  clearChatsCache();
  window.location.href = "/c";
}

/** Sync lookup from the in-memory cache (populated by useChats). */
export function getChat(id: string): Chat | undefined {
  return _chats.find((c) => c.id === id);
}

export async function refreshChats(): Promise<void> {
  try {
    const page1 = await listConversations(1, 100);
    let items = page1.items;
    if (page1.pages > 1) {
      const page2 = await listConversations(2, 100);
      items = [...items, ...page2.items];
    }
    _setChats(items.map(toChat));
  } catch (e) {
    console.error("[chat-store] refreshChats failed:", e);
    _isLoading = false;
    _notify();
  }
}

// ── CRUD operations ───────────────────────────────────────────────────────────

export async function createChat(name?: string): Promise<Chat> {
  const conv = await createConversation({ title: name ?? "Новый чат" });
  await refreshChats();
  return toChat(conv);
}

/**
 * Idempotent — creates a conversation with the given id if it doesn't exist.
 * The backend POST /conversations accepts an optional id field.
 */
export async function ensureChat(id: string, name?: string): Promise<Chat> {
  const conv = await createConversation({ id, title: name ?? "Новый чат" });
  return toChat(conv);
}

export function renameChat(id: string, name: string): void {
  _chats = _chats.map((c) => (c.id === id ? { ...c, name } : c));
  _notify();
  updateConversation(id, { title: name }).catch(() => refreshChats());
}

/**
 * Обновить название чата ТОЛЬКО в локальном сторе — без PATCH в API.
 * Используется, когда сервер уже сам переименовал чат (например, агент
 * вызвал MCP-инструмент chat_rename), и мы не хотим дублировать запись.
 */
export function setChatTitleLocal(id: string, name: string): void {
  _chats = _chats.map((c) => (c.id === id ? { ...c, name } : c));
  _notify();
}

export function deleteChat(id: string): void {
  _chats = _chats.filter((c) => c.id !== id);
  _notify();
  deleteConversation(id).catch(() => refreshChats());
}

export function togglePinChat(id: string, currentPinned: boolean): void {
  const newPinned = !currentPinned;
  _chats = _chats.map((c) =>
    c.id === id ? { ...c, isPinned: newPinned, updatedAt: Date.now() } : c,
  );
  _notify();
  updateConversation(id, { is_pinned: newPinned }).catch(() => refreshChats());
}

// ── React hook ────────────────────────────────────────────────────────────────

export function useChats(): {
  chats: Chat[];
  isLoading: boolean;
  refreshChats: () => Promise<void>;
} {
  const [, forceUpdate] = useState(0);

  useEffect(() => {
    const listener = () => forceUpdate((n) => n + 1);
    _listeners.add(listener);
    if (_isLoading) {
      refreshChats();
    }
    return () => {
      _listeners.delete(listener);
    };
  }, []);

  return { chats: _chats, isLoading: _isLoading, refreshChats };
}

/** Reactive hook to get a single chat by id — re-renders on rename/delete */
export function useChat(id: string | null): Chat | undefined {
  const [, forceUpdate] = useState(0);

  useEffect(() => {
    const listener = () => forceUpdate((n) => n + 1);
    _listeners.add(listener);
    return () => { _listeners.delete(listener); };
  }, []);

  return id ? _chats.find((c) => c.id === id) : undefined;
}

// ── Grouping (pure, unchanged) ────────────────────────────────────────────────

export interface GroupedChats {
  pinned: Chat[];
  today: Chat[];
  yesterday: Chat[];
  thisWeek: Chat[];
  older: Chat[];
}

export function groupChats(chats: Chat[]): GroupedChats {
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const yesterdayStart = todayStart - 86400000;
  const weekStart = todayStart - 7 * 86400000;

  const pinned: Chat[] = [];
  const today: Chat[] = [];
  const yesterday: Chat[] = [];
  const thisWeek: Chat[] = [];
  const older: Chat[] = [];

  const sorted = [...chats].sort((a, b) => b.updatedAt - a.updatedAt);

  for (const chat of sorted) {
    if (chat.isPinned) {
      pinned.push(chat);
      continue;
    }
    if (chat.updatedAt >= todayStart) {
      today.push(chat);
    } else if (chat.updatedAt >= yesterdayStart) {
      yesterday.push(chat);
    } else if (chat.updatedAt >= weekStart) {
      thisWeek.push(chat);
    } else {
      older.push(chat);
    }
  }

  return { pinned, today, yesterday, thisWeek, older };
}
