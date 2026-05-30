// /Users/sanaxis/Desktop/zeusfit/web/app/api/agent/chat/route.ts

import { NextRequest } from "next/server";
import { Ollama } from "ollama";
import { randomUUID } from "node:crypto";
import { getCurrentUser, type User } from "@/lib/auth";
import { buildSystemPrompt } from "@/lib/agent-prompt";
import { nextOllamaKey, keyCount, getOllamaHost, getOllamaModel, isLocal } from "@/lib/ollama-tokens";
import { McpClient } from "@/lib/mcp-client";
import {
  ensureConversation,
  fetchHistoryForLLM,
  persistMessage,
  persistMessagesBatch,
  type OllamaMessage,
} from "@/lib/conversations-server";
import {
  createGeneration,
  isGenerating,
  pushEvent,
  completeGeneration,
  updatePersistedCount,
  getGeneration,
} from "@/lib/generation-store";
import { encodeStreamEvent, type StreamEvent } from "@/lib/stream-events";
import {
  estimateJsonTokens,
  estimateTextTokens,
  MCP_TOOLS_FALLBACK_TOKENS,
} from "@/lib/token-estimate";

const MCP_SERVER_URL = process.env.MCP_URL ?? process.env.MCP_SERVER_URL ?? "http://localhost:8001/mcp";

// Имя MCP-инструмента, отвечающего за переименование текущего чата.
const RENAME_TOOL_NAME = "chat_rename";

/**
 * Умная обрезка tool results.
 * Всегда возвращает валидный JSON. Никогда не режет строку посередине.
 * Порядок стратегий: оригинал → slim (без FK/timestamps) → ultraSlim (только ключевые поля) → ultraSlim с обрезкой хвоста.
 */
function truncateToolResult(content: string, maxLen = 16000): string {
  if (content.length <= maxLen) return content;

  try {
    const parsed = JSON.parse(content);

    const DROP_FIELDS = new Set([
      "level_id", "window_id", "duration_id",
      "class_type_id", "trainer_id", "user_id",
      "updated_at", "created_at", "conversation_id",
    ]);

    const ULTRA_FIELDS = new Set([
      "id",
      "name", "first_name", "last_name",
      "role", "status", "type", "slug",
      "phone", "email",
      "balance", "price", "amount", "total_price",
      "start_time", "end_time",
      "level_name", "window_name", "duration_name",
      "description",
    ]);

    function slimObject(obj: any): any {
      if (typeof obj !== "object" || obj === null) return obj;
      if (Array.isArray(obj)) return obj.map(slimObject);
      const out: Record<string, any> = {};
      for (const [k, v] of Object.entries(obj)) {
        if (!DROP_FIELDS.has(k)) out[k] = v;
      }
      return out;
    }

    function ultraSlimItem(item: any): Record<string, any> {
      const out: Record<string, any> = {};
      for (const key of ULTRA_FIELDS) {
        if (!(key in item) || item[key] === null || item[key] === undefined) continue;
        if (key === "balance" && item[key] === 0) continue;
        if (key === "description" && typeof item[key] === "string") {
          out[key] = item[key].length > 50 ? item[key].slice(0, 50) + "…" : item[key];
        } else {
          out[key] = item[key];
        }
      }
      return out;
    }

    const paginationMeta: Record<string, any> = {};
    if (typeof parsed === "object" && !Array.isArray(parsed)) {
      for (const key of ["total", "page", "pages", "per_page"]) {
        if (key in parsed) paginationMeta[key] = parsed[key];
      }
    }
    const hasPagination = Object.keys(paginationMeta).length > 0;

    let items: any[];
    if (Array.isArray(parsed)) {
      items = parsed;
    } else if (Array.isArray(parsed?.items)) {
      items = parsed.items;
    } else if (Array.isArray(parsed?.data)) {
      items = parsed.data;
    } else if (Array.isArray(parsed?.results)) {
      items = parsed.results;
    } else {
      const slim = slimObject(parsed);
      const r = JSON.stringify(slim);
      return r.length <= maxLen ? r : content.slice(0, maxLen) + "…";
    }

    const realTotal = paginationMeta.total ?? items.length;

    function buildResult(arr: any[], truncated: boolean): string {
      const base: Record<string, any> = hasPagination ? { ...paginationMeta } : {};
      if (truncated) {
        base._truncated = true;
        base._showing = arr.length;
        if (!hasPagination) base._total = realTotal;
      }
      base.items = arr;
      return JSON.stringify(base);
    }

    const slimItems = items.map(slimObject);
    const r1 = buildResult(slimItems, false);
    if (r1.length <= maxLen) return r1;

    const ultraItems = items.map(ultraSlimItem);
    const r2 = buildResult(ultraItems, false);
    if (r2.length <= maxLen) return r2;

    let lo = 1, hi = ultraItems.length;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (buildResult(ultraItems.slice(0, mid), true).length <= maxLen) lo = mid;
      else hi = mid - 1;
    }
    return buildResult(ultraItems.slice(0, lo), true);

  } catch {
    return content;
  }
}

const MAX_TOOL_ITERATIONS = 30;

function makeOllamaClient(apiKey: string) {
  const host = getOllamaHost();
  return new Ollama({
    host,
    ...(isLocal() ? {} : { headers: { Authorization: `Bearer ${apiKey}` } }),
  });
}

/**
 * Прикрепить стабильный tool_use_id к каждому tool_call от модели.
 * Ollama не гарантирует стабильный id между чанками/итерациями, поэтому
 * присваиваем серверный uuid один раз и используем его во всех stream-events
 * и в персисте, чтобы клиент мог надёжно сшить tool_use ↔ tool_result.
 */
function stampToolCallIds(rawToolCalls: any[]): any[] {
  return rawToolCalls.map((tc) => {
    const existingId =
      (typeof tc?.id === "string" && tc.id) ||
      (typeof tc?.function?.id === "string" && tc.function.id) ||
      null;
    return existingId ? tc : { ...tc, id: `tc_${randomUUID()}` };
  });
}

// ── Concurrency для tool-calls ──────────────────────────────────────────────
//
// Идея взята из подхода lefry-cli / Anthropic StreamingToolExecutor: подряд
// идущие read-only инструменты можно выполнять параллельно (Promise.all),
// write-операции — строго серийно, чтобы избежать гонок данных. Эвристика
// «read-only» строится по имени инструмента, потому что MCP не отдаёт нам
// флага концентричной безопасности.

const READ_ONLY_PREFIXES = ["list_", "get_", "search_"];
const READ_ONLY_SUFFIXES = ["_list", "_get", "_my", "_today", "_history"];
// Точные read-only имена, не подпадающие под суффиксы выше.
const READ_ONLY_EXACT = new Set([
  "finance_revenue",
  "finance_salaries",
  "finance_salary_calculate",
  "report_attendance",
  "report_summary",
  "trainers_list",
  "audit_log_list",
  "settings_get",
]);

function isReadOnlyTool(name: string): boolean {
  if (READ_ONLY_EXACT.has(name)) return true;
  for (const p of READ_ONLY_PREFIXES) if (name.startsWith(p)) return true;
  for (const s of READ_ONLY_SUFFIXES) if (name.endsWith(s)) return true;
  return false;
}

type ToolBatch = { calls: any[]; parallel: boolean };

/**
 * Разбить вызовы на батчи в исходном порядке. Подряд идущие read-only
 * вызовы группируются в один параллельный батч; любой write — отдельный
 * серийный батч. Порядок сохраняется, чтобы tool_result в `messages` для
 * следующей итерации модели соответствовал её tool_calls по позиции.
 */
function partitionByConcurrency(calls: any[]): ToolBatch[] {
  const batches: ToolBatch[] = [];
  for (const call of calls) {
    const name: string = call.function?.name ?? "";
    const safe = isReadOnlyTool(name);
    const last = batches[batches.length - 1];
    if (safe && last && last.parallel) {
      last.calls.push(call);
    } else {
      batches.push({ calls: [call], parallel: safe });
    }
  }
  return batches;
}

// ── POST handler: starts background generation, returns immediately ─────────

export async function POST(req: NextRequest) {
  const user = await getCurrentUser(req);
  if (!user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { message, chatId } = await req.json();
  const authHeader = req.headers.get("authorization") ?? "";

  if (!chatId || typeof chatId !== "string") {
    return Response.json({ error: "chatId is required" }, { status: 400 });
  }

  if (!message?.trim()) {
    return Response.json({ error: "Empty message" }, { status: 400 });
  }

  if (isGenerating(chatId)) {
    return Response.json({ error: "Generation already in progress" }, { status: 409 });
  }

  await ensureConversation(chatId, authHeader);
  await persistMessage(chatId, authHeader, "user", message);

  const { messages: dbHistory, tokensUsed, tokenBudget } = await fetchHistoryForLLM(
    chatId,
    authHeader,
  );

  createGeneration(chatId);

  void runGeneration(chatId, authHeader, user, dbHistory, tokensUsed, tokenBudget).catch(
    (err) => {
      console.error("[chat] runGeneration unhandled error:", err);
      completeGeneration(chatId, err instanceof Error ? err.message : "Generation failed");
    },
  );

  return Response.json({ chatId, status: "generating" });
}

// ── Background generation task ──────────────────────────────────────────────

async function runGeneration(
  chatId: string,
  authHeader: string,
  user: User,
  dbHistory: OllamaMessage[],
  tokensUsed: number,
  tokenBudget: number,
): Promise<void> {
  const gen = getGeneration(chatId);
  if (!gen) return;

  // Низкоуровневый эмиттер. Один источник правды для отправки SSE-событий.
  const emit = (event: StreamEvent) => pushEvent(chatId, encodeStreamEvent(event));

  // Сквозной счётчик индексов content-блоков. Сбрасывать между итерациями не
  // нужно — UI собирает блоки в один ассистентский месседж по этим индексам.
  let blockIndex = 0;

  // Initialize MCP and fetch tools. Делаем это ДО первого context_usage,
  // чтобы клиенту улетел overhead с реальным размером tools schema, а не с
  // запасным числом — иначе индикатор «прыгнет» на новой итерации.
  let ollamaTools: ReturnType<McpClient["toOllamaTools"]> = [];
  try {
    const mcp = new McpClient(MCP_SERVER_URL, authHeader);
    await mcp.initialize();
    const tools = await mcp.listTools();
    ollamaTools = mcp.toOllamaTools(tools);
  } catch (e) {
    console.warn("[chat] MCP init failed, running without tools:", e);
  }

  const systemPrompt = buildSystemPrompt({
    id: user.id,
    role: user.role,
    firstName: user.firstName,
    lastName: user.lastName,
    conversationId: chatId,
    currentTime: new Date().toLocaleString("ru-RU", {
      timeZone: "Europe/Moscow",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      weekday: "long",
    }),
  });

  // Накладные расходы, которых нет в БД, но они физически попадают в каждый
  // запрос к Ollama: system prompt и JSON-schema всех MCP-инструментов. Без
  // их учёта индикатор показывает кратно меньше реального использования.
  const overheadTokens =
    estimateTextTokens(systemPrompt) +
    (ollamaTools.length > 0
      ? estimateJsonTokens(ollamaTools)
      : MCP_TOOLS_FALLBACK_TOKENS);

  if (tokenBudget > 0) {
    emit({
      type: "context_usage",
      used: tokensUsed + overheadTokens,
      budget: tokenBudget,
    });
  }

  /**
   * Перечитать историю из БД и отправить актуальный usage клиенту. Вызывается
   * перед closeGeneration на каждом success-пути — без этого индикатор
   * замораживался на стартовой цифре и обновлялся только после refresh.
   */
  const emitFinalUsage = async () => {
    try {
      const fresh = await fetchHistoryForLLM(chatId, authHeader);
      if (fresh.tokenBudget > 0) {
        emit({
          type: "context_usage",
          used: fresh.tokensUsed + overheadTokens,
          budget: fresh.tokenBudget,
        });
      }
    } catch (e) {
      // не критично — UI просто оставит прошлое значение
      console.warn("[chat] emitFinalUsage failed:", e);
    }
  };

  const historySnapshot: OllamaMessage[] = [
    { role: "system", content: systemPrompt },
    ...dbHistory,
  ];

  const dynamicNumCtx = Math.max(8192, Math.ceil(tokensUsed * 1.5));

  let lastErr: unknown;
  for (let attempt = 0; attempt < Math.max(keyCount, 1); attempt++) {
    if (gen.abortController.signal.aborted) return;

    const apiKey = nextOllamaKey();
    const ollama = makeOllamaClient(apiKey);

    try {
      const messages: OllamaMessage[] = [...historySnapshot];

      for (let iter = 0; iter < MAX_TOOL_ITERATIONS; iter++) {
        if (gen.abortController.signal.aborted) return;

        emit({ type: "request_start", iteration: iter });

        const truncatedMessages = messages.map((m) => {
          if (m.role === "tool" && typeof m.content === "string") {
            return { ...m, content: truncateToolResult(m.content) };
          }
          return m;
        });

        const approxTokens = JSON.stringify(truncatedMessages).length / 4;
        console.log(
          `[chat] iter=${iter} messages=${truncatedMessages.length} ~tokens=${Math.round(approxTokens)}`,
        );

        // Retry Ollama call on transient 5xx errors
        let streamResponse: any;
        for (let ollamaAttempt = 0; ollamaAttempt < 3; ollamaAttempt++) {
          if (gen.abortController.signal.aborted) return;
          try {
            streamResponse = await (ollama.chat as any)({
              model: getOllamaModel(),
              messages: truncatedMessages,
              tools: ollamaTools.length > 0 ? ollamaTools : undefined,
              stream: true,
              options: { num_ctx: dynamicNumCtx },
            });
            break;
          } catch (e: any) {
            const msg = String(e?.message ?? "").toLowerCase();
            const is5xx =
              (e?.status != null && e.status >= 500) ||
              msg.includes("internal server error") ||
              msg.includes("service temporarily unavailable") ||
              msg.includes("503") ||
              msg.includes("502") ||
              msg.includes("500");
            if (is5xx && ollamaAttempt < 2) {
              const delay = (ollamaAttempt + 1) * 3000;
              console.warn(
                `[chat] Ollama ${e?.status ?? "5xx"} on attempt ${ollamaAttempt + 1}, retrying in ${delay}ms...`,
                { status: e?.status, message: e?.message },
              );
              await new Promise((r) => setTimeout(r, delay));
              continue;
            }
            throw e;
          }
        }

        // ── Чтение streamResponse: разворачивание чанков в типизированные события ──
        //
        // Ollama в одном чанке может прислать одновременно `content`, `thinking`
        // и/или `tool_calls`. Для каждого из трёх каналов поддерживаем
        // отдельный «открытый» индекс блока и закрываем его, когда заканчиваются
        // дельты этого типа. Tool_calls приходят атомарно (целым объектом),
        // поэтому им block_start + block_stop эмитируем сразу подряд.

        let textIdx: number | null = null;
        let thinkingIdx: number | null = null;
        let iterationContent = "";
        let iterationThinking = "";
        // tool_calls собираются по индексу (Ollama шлёт partial); финальное
        // состояние — последний пришедший массив.
        let rawToolCalls: any[] | undefined;
        // Идентификаторы уже опубликованных tool_use блоков — чтобы не
        // дублировать block_start при повторных чанках с тем же tool_call.
        const announcedToolIds = new Set<string>();
        // tool_calls с присвоенными стабильными id (для персиста).
        let stampedToolCalls: any[] = [];

        const closeTextIfOpen = () => {
          if (textIdx !== null) {
            emit({ type: "block_stop", index: textIdx });
            textIdx = null;
          }
        };
        const closeThinkingIfOpen = () => {
          if (thinkingIdx !== null) {
            emit({ type: "block_stop", index: thinkingIdx });
            thinkingIdx = null;
          }
        };

        for await (const chunk of streamResponse) {
          if (gen.abortController.signal.aborted) return;

          // Thinking-канал (qwen3 reasoning, gpt-oss reasoning). У Ollama он
          // приходит как chunk.message.thinking.
          const partialThinking: string = chunk.message?.thinking ?? "";
          if (partialThinking) {
            if (thinkingIdx === null) {
              closeTextIfOpen();
              thinkingIdx = blockIndex++;
              emit({
                type: "block_start",
                index: thinkingIdx,
                block: { type: "thinking" },
              });
            }
            iterationThinking += partialThinking;
            emit({ type: "thinking_delta", index: thinkingIdx, thinking: partialThinking });
          }

          // Text-канал.
          const partialContent: string = chunk.message?.content ?? "";
          if (partialContent) {
            if (textIdx === null) {
              closeThinkingIfOpen();
              textIdx = blockIndex++;
              emit({ type: "block_start", index: textIdx, block: { type: "text" } });
            }
            iterationContent += partialContent;
            emit({ type: "text_delta", index: textIdx, text: partialContent });
          }

          // tool_calls. Ollama шлёт их целым массивом (не дельтами по полям),
          // обычно одним чанком в конце ответа. Эмитим block_start/block_stop
          // для каждого нового вызова, который ещё не объявлен.
          const rawCalls = chunk.message?.tool_calls;
          if (Array.isArray(rawCalls) && rawCalls.length > 0) {
            rawToolCalls = rawCalls as any[];
            const stamped = stampToolCallIds(rawCalls as any[]);
            stampedToolCalls = stamped;
            for (const tc of stamped) {
              const id = tc.id as string;
              if (announcedToolIds.has(id)) continue;
              announcedToolIds.add(id);
              closeTextIfOpen();
              closeThinkingIfOpen();
              const toolBlockIdx = blockIndex++;
              const name: string = tc.function?.name ?? "";
              const args: Record<string, unknown> = tc.function?.arguments ?? {};
              emit({
                type: "block_start",
                index: toolBlockIdx,
                block: { type: "tool_use", tool_use_id: id, name, args },
              });
              emit({ type: "block_stop", index: toolBlockIdx });
            }
          }
        }

        // Закрываем последние открытые text/thinking блоки этой итерации.
        closeTextIfOpen();
        closeThinkingIfOpen();

        // ── Конец генерации модели на этой итерации ──
        if (!rawToolCalls || rawToolCalls.length === 0) {
          emit({ type: "message_delta", stop_reason: "end_turn" });
          // Persist ассистентский ответ. iterationThinking не сохраняем — Ollama
          // его в истории не использует, а в БД он шумит.
          await persistMessage(chatId, authHeader, "assistant", iterationContent);
          await emitFinalUsage();
          // `done` уйдёт клиенту автоматически из completeGeneration.
          completeGeneration(chatId);
          return;
        }

        emit({ type: "message_delta", stop_reason: "tool_use" });

        // ── Выполнение tool_calls ──
        const assistantMsg: OllamaMessage = {
          role: "assistant",
          content: iterationContent,
          tool_calls: stampedToolCalls,
        };
        messages.push(assistantMsg);

        let mcpSession: McpClient | null = null;
        try {
          mcpSession = new McpClient(MCP_SERVER_URL, authHeader);
          await mcpSession.initialize();
        } catch (e) {
          console.warn("[chat] MCP tool session failed:", e);
        }

        // Выполняем один tool-call: дёргаем MCP, эмитим tool_result клиенту,
        // отдельно обрабатываем chat_rename. Возвращаем сырое содержимое
        // (для отправки в Ollama) и флаг ошибки.
        const executeCall = async (call: any) => {
          const toolUseId: string = call.id;
          const toolName: string = call.function?.name ?? "";
          const toolArgs: Record<string, unknown> = call.function?.arguments ?? {};

          let content: string;
          let isError = false;
          if (mcpSession) {
            try {
              const result = await mcpSession.callTool(toolName, toolArgs);
              if (result.isError) {
                content = JSON.stringify({ error: result.content });
                isError = true;
              } else {
                content = result.content;
              }
            } catch (e: any) {
              content = JSON.stringify({ error: e?.message ?? "Tool call failed" });
              isError = true;
            }
          } else {
            content = JSON.stringify({ error: "MCP unavailable" });
            isError = true;
          }

          emit({
            type: "tool_result",
            tool_use_id: toolUseId,
            content,
            is_error: isError,
          });

          if (toolName === RENAME_TOOL_NAME && !isError) {
            try {
              const parsed = JSON.parse(content);
              if (parsed?.ok && typeof parsed.title === "string") {
                emit({ type: "chat_renamed", title: parsed.title });
              }
            } catch {
              // не JSON — пропускаем
            }
          }

          return { toolUseId, content };
        };

        // Партиционируем по концентричной безопасности и проходим батчами.
        // Read-only батч — параллельно (Promise.all), write — серийно.
        const resultByCallId = new Map<string, string>();
        const batches = partitionByConcurrency(stampedToolCalls);
        for (const batch of batches) {
          if (gen.abortController.signal.aborted) return;

          if (batch.parallel && batch.calls.length > 1) {
            const settled = await Promise.all(batch.calls.map(executeCall));
            for (const { toolUseId, content } of settled) {
              resultByCallId.set(toolUseId, content);
            }
          } else {
            for (const call of batch.calls) {
              if (gen.abortController.signal.aborted) return;
              const { toolUseId, content } = await executeCall(call);
              resultByCallId.set(toolUseId, content);
            }
          }
        }

        // Складываем tool-сообщения в исходном порядке tool_calls —
        // Ollama ожидает соответствие позиций при следующем запросе.
        const toolResultMessages: OllamaMessage[] = stampedToolCalls.map((call) => ({
          role: "tool",
          content:
            resultByCallId.get(call.id) ??
            JSON.stringify({ error: "Tool result missing" }),
        }));
        messages.push(...toolResultMessages);

        // Persist ассистентский ход (с stamped tool_calls — id попадут в БД)
        // и все tool-результаты одной пачкой.
        await persistMessagesBatch(chatId, authHeader, [
          { role: "assistant", content: iterationContent, tool_calls: stampedToolCalls },
          ...toolResultMessages.map((m) => ({ role: m.role, content: m.content })),
        ]);

        updatePersistedCount(chatId, gen.events.length);
      }

      // Превышен лимит шагов.
      const limitMsg = "\n\nПревышен лимит шагов при выполнении запроса.";
      // Эмитим как обычный текстовый блок, чтобы UI отрисовал предупреждение.
      const idx = blockIndex++;
      emit({ type: "block_start", index: idx, block: { type: "text" } });
      emit({ type: "text_delta", index: idx, text: limitMsg });
      emit({ type: "block_stop", index: idx });
      emit({ type: "message_delta", stop_reason: "max_iterations" });
      await persistMessage(chatId, authHeader, "assistant", limitMsg);
      await emitFinalUsage();
      completeGeneration(chatId);
      return;
    } catch (err: any) {
      const is429 =
        err?.status === 429 ||
        String(err?.message ?? "").includes("429") ||
        String(err?.message ?? "").toLowerCase().includes("rate limit");

      if (is429 && attempt < Math.max(keyCount, 1) - 1) {
        console.warn(`[chat] Key #${attempt} rate-limited, rotating`);
        lastErr = err;
        continue;
      }
      lastErr = err;
      break;
    }
  }

  // error + done уходят клиенту автоматически из completeGeneration.
  const errorMsg = lastErr instanceof Error ? lastErr.message : "Ошибка агента";
  completeGeneration(chatId, errorMsg);
}
