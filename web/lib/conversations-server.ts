/**
 * lib/conversations-server.ts
 *
 * Server-side helper for Next.js route handlers.
 * Does NOT use browser APIs (no localStorage, no token-manager).
 * All persist functions are fire-and-forget: errors are logged but never thrown
 * so an API failure never interrupts the SSE stream.
 */

const API_URL =
  process.env.API_URL ?? "http://localhost:8000/api";

const TOKEN_BUDGET = 200_000; // temporary: no limit

/** Shape that Ollama's chat() expects */
export interface OllamaMessage {
  role: "user" | "assistant" | "system" | "tool";
  content: string;
  tool_calls?: unknown[];
}

export interface HistoryResult {
  messages: OllamaMessage[];
  tokensUsed: number;
  tokenBudget: number;
}

interface MessageOut {
  id: string;
  conversation_id: string;
  role: string;
  content: string;
  tool_calls: unknown[] | null;
  created_at: string;
}

interface TokenBudgetResponse {
  messages: MessageOut[];
  tokens_used: number;
  token_budget: number;
}

// ── Internal helper ──────────────────────────────────────────────────────────

async function apiPost(path: string, body: unknown, authHeader: string): Promise<Response> {
  return fetch(`${API_URL}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: authHeader,
    },
    body: JSON.stringify(body),
  });
}

// ── Public API ───────────────────────────────────────────────────────────────

/**
 * Idempotent: creates the conversation if it doesn't exist.
 * Called at the start of every chat request.
 */
export async function ensureConversation(
  convId: string,
  authHeader: string,
  title = "Новый чат",
): Promise<void> {
  try {
    await apiPost("/conversations", { id: convId, title }, authHeader);
  } catch (e) {
    console.error("[conversations-server] ensureConversation failed:", e);
  }
}

/**
 * Persist a single message. Fire-and-forget on error.
 */
export async function persistMessage(
  convId: string,
  authHeader: string,
  role: string,
  content: string,
  toolCalls?: unknown[],
): Promise<void> {
  try {
    await apiPost(
      `/conversations/${convId}/messages`,
      { role, content, tool_calls: toolCalls ?? null },
      authHeader,
    );
  } catch (e) {
    console.error("[conversations-server] persistMessage failed:", e);
  }
}

/**
 * Persist multiple messages in one request (for tool-call iterations).
 * Fire-and-forget on error.
 */
export async function persistMessagesBatch(
  convId: string,
  authHeader: string,
  messages: Array<{ role: string; content: string; tool_calls?: unknown[] | null }>,
): Promise<void> {
  try {
    await apiPost(
      `/conversations/${convId}/messages/batch`,
      { messages: messages.map((m) => ({ ...m, tool_calls: m.tool_calls ?? null })) },
      authHeader,
    );
  } catch (e) {
    console.error("[conversations-server] persistMessagesBatch failed:", e);
  }
}

/**
 * Fetch conversation history within the token budget.
 * Returns {messages, tokensUsed, tokenBudget} — used to rebuild LLM context.
 * On error, returns empty history so the chat still works (without context).
 */
export async function fetchHistoryForLLM(
  convId: string,
  authHeader: string,
): Promise<HistoryResult> {
  try {
    const res = await fetch(
      `${API_URL}/conversations/${convId}/messages/token-budget`,
      { headers: { Authorization: authHeader } },
    );
    if (!res.ok) {
      console.error("[conversations-server] fetchHistoryForLLM HTTP", res.status);
      return { messages: [], tokensUsed: 0, tokenBudget: TOKEN_BUDGET };
    }
    const data: TokenBudgetResponse = await res.json();
    const messages: OllamaMessage[] = data.messages.map((m) => ({
      role: m.role as OllamaMessage["role"],
      content: m.content,
      ...(m.tool_calls ? { tool_calls: m.tool_calls } : {}),
    }));
    return {
      messages,
      tokensUsed: data.tokens_used,
      tokenBudget: data.token_budget,
    };
  } catch (e) {
    console.error("[conversations-server] fetchHistoryForLLM failed:", e);
    return { messages: [], tokensUsed: 0, tokenBudget: TOKEN_BUDGET };
  }
}
