/**
 * lib/generation-store.ts
 *
 * Module-level singleton for managing active LLM generations.
 * Decouples generation lifecycle from HTTP connections so that
 * page refreshes don't kill ongoing generations.
 *
 * Pattern: same as ollama-tokens.ts — module-level state persists
 * across requests in the Next.js server process.
 */

import { encodeStreamEvent } from "@/lib/stream-events";

// Маркер завершения — типизированное событие done из общего протокола.
// Хранится строкой, чтобы можно было сравнивать дёшево в hot-path.
const DONE_EVENT = encodeStreamEvent({ type: "done" });
const encodeError = (message: string) =>
  encodeStreamEvent({ type: "error", message });

export interface GenerationState {
  chatId: string;
  events: string[];
  persistedEventCount: number;
  isComplete: boolean;
  error: string | null;
  listeners: Set<(data: string) => void>;
  abortController: AbortController;
  createdAt: number;
}

// Pin state to globalThis so it survives:
//  1. Next.js bundling each route handler separately (POST and GET routes
//     would otherwise each get their own module instance + their own Map)
//  2. HMR module reloads in dev mode
const GLOBAL_KEY = Symbol.for("zeusfit.generation-store");
type GlobalStore = {
  generations: Map<string, GenerationState>;
  cleanupStarted: boolean;
};
const g = globalThis as unknown as { [GLOBAL_KEY]?: GlobalStore };
if (!g[GLOBAL_KEY]) {
  g[GLOBAL_KEY] = { generations: new Map(), cleanupStarted: false };
}
const store = g[GLOBAL_KEY]!;
const generations = store.generations;

// ── Public API ──────────────────────────────────────────────────────────────

export function createGeneration(chatId: string): GenerationState {
  // Clean up any stale completed generation for the same chat
  const existing = generations.get(chatId);
  if (existing && !existing.isComplete) {
    throw new Error("Generation already in progress for this chat");
  }
  if (existing) generations.delete(chatId);

  const state: GenerationState = {
    chatId,
    events: [],
    persistedEventCount: 0,
    isComplete: false,
    error: null,
    listeners: new Set(),
    abortController: new AbortController(),
    createdAt: Date.now(),
  };
  generations.set(chatId, state);
  return state;
}

export function getGeneration(chatId: string): GenerationState | undefined {
  return generations.get(chatId);
}

export function isGenerating(chatId: string): boolean {
  const gen = generations.get(chatId);
  return gen != null && !gen.isComplete;
}

export function pushEvent(chatId: string, data: string): void {
  const gen = generations.get(chatId);
  if (!gen || gen.isComplete) return;
  gen.events.push(data);
  for (const listener of gen.listeners) {
    try {
      listener(data);
    } catch {
      // Listener threw (e.g. stream closed) — will be cleaned up on unsubscribe
    }
  }
}

/**
 * Subscribe to a generation's events.
 * Replays buffered events starting from `fromIndex`, then subscribes to live events.
 * Returns an unsubscribe function.
 */
export function subscribe(
  chatId: string,
  fromIndex: number,
  callback: (data: string) => void,
): () => void {
  const gen = generations.get(chatId);
  if (!gen) {
    callback(DONE_EVENT);
    return () => {};
  }

  // Replay buffered events from the requested index
  for (let i = fromIndex; i < gen.events.length; i++) {
    callback(gen.events[i]);
  }

  // If already complete, send DONE and don't subscribe
  if (gen.isComplete) {
    if (gen.error) {
      callback(encodeError(gen.error));
    }
    callback(DONE_EVENT);
    return () => {};
  }

  // Subscribe to live events
  gen.listeners.add(callback);
  return () => {
    gen.listeners.delete(callback);
  };
}

export function completeGeneration(chatId: string, error?: string): void {
  const gen = generations.get(chatId);
  if (!gen || gen.isComplete) return;

  gen.isComplete = true;
  gen.error = error ?? null;

  // Notify all listeners
  if (error) {
    const errorEvent = encodeError(error);
    for (const listener of gen.listeners) {
      try {
        listener(errorEvent);
      } catch {}
    }
  }
  for (const listener of gen.listeners) {
    try {
      listener(DONE_EVENT);
    } catch {}
  }
  gen.listeners.clear();
}

export function cancelGeneration(chatId: string): void {
  const gen = generations.get(chatId);
  if (!gen || gen.isComplete) return;
  gen.abortController.abort();
  completeGeneration(chatId, "cancelled");
}

export function updatePersistedCount(chatId: string, count: number): void {
  const gen = generations.get(chatId);
  if (gen) gen.persistedEventCount = count;
}

// ── Auto-cleanup ────────────────────────────────────────────────────────────

const CLEANUP_INTERVAL = 30_000; // 30 seconds
const MAX_AGE_AFTER_COMPLETE = 60_000; // 60 seconds

function cleanup() {
  const now = Date.now();
  for (const [chatId, gen] of generations) {
    if (gen.isComplete && now - gen.createdAt > MAX_AGE_AFTER_COMPLETE) {
      generations.delete(chatId);
    }
  }
  setTimeout(cleanup, CLEANUP_INTERVAL);
}

// Start cleanup timer once per process (guarded against module re-instantiation)
if (!store.cleanupStarted) {
  store.cleanupStarted = true;
  setTimeout(cleanup, CLEANUP_INTERVAL);
}
