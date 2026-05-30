// /Users/sanaxis/Desktop/zeusfit/web/lib/assistant-runtime.tsx
"use client";

import {
  AssistantRuntimeProvider,
  ExportedMessageRepository,
  useLocalRuntime,
  type ChatModelAdapter,
  type ChatModelRunResult,
  type ReasoningMessagePart,
  type TextMessagePart,
  type ToolCallMessagePart,
} from "@assistant-ui/react";
import type { ReadonlyJSONObject } from "assistant-stream/utils";
import {
  type ReactNode,
  createContext,
  useContext,
  useState,
  useEffect,
  useRef,
} from "react";
import { useRouter } from "next/navigation";
import { getValidToken } from "@/lib/token-manager";
import { getChatMessages, type ContentPart } from "@/lib/chat-messages";
import { setChatTitleLocal, refreshChats } from "@/lib/chat-store";
import { decodeStreamEvent, type StreamEvent } from "@/lib/stream-events";

function generateUUIDv4(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0"));
  return `${hex.slice(0, 4).join("")}-${hex.slice(4, 6).join("")}-${hex.slice(6, 8).join("")}-${hex.slice(8, 10).join("")}-${hex.slice(10, 16).join("")}`;
}

// ─── Контексты UI-состояния, общего на уровень Thread ───────────────────────
//
// Раньше тут жил HistoricalMessagesContext (нужен был, чтобы для исторических
// сообщений отрендерить «без анимации»). После того как мы заменили
// посимвольную анимацию на стабильный курсор у незавершённого ассистента,
// различать historical/live на уровне рендера больше не нужно.

export type ContextUsage = {
  /** Сколько токенов из бюджета уже занято. */
  used: number;
  /** Полный бюджет (≈ окно модели). */
  budget: number;
};

const ContextUsageContext = createContext<ContextUsage | null>(null);
/** Текущее использование контекстного окна. null — ещё не загружено. */
export const useContextUsage = () => useContext(ContextUsageContext);

const LoadingHistoryContext = createContext<boolean>(false);
export const useIsLoadingHistory = () => useContext(LoadingHistoryContext);

// ─── Адаптер ────────────────────────────────────────────────────────────────
//
// Стрим-протокол с сервером описан в lib/stream-events.ts:
//   request_start → (block_start → *_delta → block_stop)+ → message_delta →
//   (tool_result | block_start tool_use ...)* → done
//
// Локально для каждой ассистентской итерации поддерживаем массив content-частей
// формата @assistant-ui (text | reasoning | tool-call). По block_start
// добавляем новую часть, дельты дописывают её текст; tool_result заменяет
// tool-call по tool_use_id, прикрепляя `result`/`isError`. После каждой
// мутации yield-им свежий ChatModelRunResult — библиотека сама вычислит
// статус (running/complete) на основе наличия `result` у tool-call частей.

type AdapterCallbacks = {
  onContextUsage: (usage: ContextUsage) => void;
};

type BlockRef =
  | { kind: "text"; partIndex: number }
  | { kind: "reasoning"; partIndex: number }
  | { kind: "tool_use"; partIndex: number; toolCallId: string };

type AssistantPart = TextMessagePart | ReasoningMessagePart | ToolCallMessagePart;

function createOllamaAdapter(
  getChatId: () => string | null,
  setChatIdCallback: (id: string) => void,
  callbacks: AdapterCallbacks,
  getReconnectMode: () => boolean,
  setReconnectMode: (v: boolean) => void,
  navigateTo: (path: string, chatId: string) => void,
): ChatModelAdapter {
  return {
    async *run({ messages, abortSignal }) {
      const token = await getValidToken();
      const isReconnect = getReconnectMode();
      setReconnectMode(false);

      let chatId = getChatId();
      if (!chatId) {
        const newId = generateUUIDv4();
        navigateTo(`/c/${newId}`, newId);
        setChatIdCallback(newId);
        chatId = newId;
      }

      if (!token) {
        if (typeof window !== "undefined") window.location.href = "/c";
        throw new Error("Сессия истекла. Пожалуйста, войдите снова.");
      }

      if (!isReconnect) {
        const lastUserMessage = [...messages].reverse().find((m) => m.role === "user");
        const userText =
          lastUserMessage?.content
            ?.filter((p) => p.type === "text")
            .map((p) => (p as { type: "text"; text: string }).text)
            .join("") ?? "";

        const response = await fetch("/api/agent/chat", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ message: userText, chatId }),
          signal: abortSignal,
        });

        if (!response.ok) {
          const err = await response.json().catch(() => ({ error: "Request failed" }));
          if (response.status === 401 && typeof window !== "undefined") {
            window.location.href = "/c";
          }
          throw new Error(err.error || `HTTP ${response.status}`);
        }

        refreshChats();
      }

      // Отмена со стороны клиента: дергаем серверную отмену, только если
      // пользователь всё ещё на этом чате (Stop), а не уходил вкладкой.
      const runChatId = chatId;
      const cancelHandler = () => {
        if (runChatId && getChatId() === runChatId) {
          fetch("/api/agent/chat/cancel", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ chatId: runChatId }),
          }).catch(() => {});
        }
      };
      abortSignal.addEventListener("abort", cancelHandler);

      const streamUrl = isReconnect
        ? `/api/agent/chat/stream?chatId=${chatId}&fromPersisted=true`
        : `/api/agent/chat/stream?chatId=${chatId}`;

      const streamResponse = await fetch(streamUrl, {
        headers: { Authorization: `Bearer ${token}` },
        signal: abortSignal,
      });

      if (!streamResponse.ok) {
        throw new Error(`Stream failed: HTTP ${streamResponse.status}`);
      }

      // ── Внутреннее состояние парсера ──
      const parts: AssistantPart[] = [];
      const blocksByIndex = new Map<number, BlockRef>();
      const toolUseIdToPartIndex = new Map<string, number>();
      const toolFingerprintToPartIndex = new Map<string, number>();
      let errorMessage: string | null = null;

      const emit = (): ChatModelRunResult => ({ content: parts.slice() });

      // ── SSE reader ──
      const reader = streamResponse.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      try {
        outer: while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            const data = line.slice(6);
            const ev = decodeStreamEvent(data);
            if (!ev) continue;

            const update = applyStreamEvent(ev, {
              parts,
              blocksByIndex,
              toolUseIdToPartIndex,
              toolFingerprintToPartIndex,
              callbacks,
              chatId,
            });

            if (update.error) errorMessage = update.error;
            if (update.shouldYield) yield emit();
            if (update.terminate) break outer;
          }
        }
      } finally {
        abortSignal.removeEventListener("abort", cancelHandler);
        refreshChats();
      }

      if (errorMessage) {
        throw new Error(errorMessage);
      }
    },
  };
}

// ─── Один шаг применения StreamEvent к локальному состоянию ─────────────────

type ApplyState = {
  parts: AssistantPart[];
  blocksByIndex: Map<number, BlockRef>;
  toolUseIdToPartIndex: Map<string, number>;
  /**
   * fingerprint(toolName, args) → индекс уже отрисованной tool-call части.
   * Используется, чтобы дедуплицировать повторные вызовы одного и того же
   * инструмента с теми же аргументами: модель часто зовёт `balance_my` в
   * каждой итерации tool-loop'а — пользователю это не надо видеть N раз.
   */
  toolFingerprintToPartIndex: Map<string, number>;
  callbacks: AdapterCallbacks;
  chatId: string | null;
};

type ApplyResult = {
  shouldYield: boolean;
  terminate: boolean;
  error?: string;
};

function applyStreamEvent(ev: StreamEvent, s: ApplyState): ApplyResult {
  switch (ev.type) {
    case "request_start":
      // Маркер новой итерации tool-loop'а. В UI ничего отдельного не
      // показываем: ассистент часто делает много итераций (по одному
      // tool-call'у на ход), и любой разделитель / отбивка между ними
      // превращается в визуальный шум.
      return { shouldYield: false, terminate: false };

    case "block_start": {
      const { block, index } = ev;
      if (block.type === "text") {
        const partIndex = s.parts.length;
        s.parts.push({ type: "text", text: "" });
        s.blocksByIndex.set(index, { kind: "text", partIndex });
      } else if (block.type === "thinking") {
        const partIndex = s.parts.length;
        s.parts.push({ type: "reasoning", text: "" });
        s.blocksByIndex.set(index, { kind: "reasoning", partIndex });
      } else {
        // tool_use. Дедуплицируем по name+args: если такой вызов уже
        // отрисован, переиспользуем существующую часть — новый tool_use_id
        // указывает на тот же partIndex, и tool_result обновит ту же
        // таблетку. Без этого повторные итерации модели плодят дубли.
        const args = (block.args ?? {}) as ReadonlyJSONObject;
        const fingerprint = makeToolFingerprint(block.name, args);
        const existing = s.toolFingerprintToPartIndex.get(fingerprint);
        let partIndex: number;
        if (existing !== undefined) {
          partIndex = existing;
        } else {
          partIndex = s.parts.length;
          s.parts.push({
            type: "tool-call",
            toolCallId: block.tool_use_id,
            toolName: block.name,
            args,
            argsText: safeStringifyArgs(args),
          });
          s.toolFingerprintToPartIndex.set(fingerprint, partIndex);
        }
        s.blocksByIndex.set(index, {
          kind: "tool_use",
          partIndex,
          toolCallId: block.tool_use_id,
        });
        s.toolUseIdToPartIndex.set(block.tool_use_id, partIndex);
      }
      return { shouldYield: true, terminate: false };
    }

    case "text_delta": {
      const ref = s.blocksByIndex.get(ev.index);
      if (!ref || ref.kind !== "text") return { shouldYield: false, terminate: false };
      const part = s.parts[ref.partIndex] as TextMessagePart;
      s.parts[ref.partIndex] = { ...part, text: part.text + ev.text };
      return { shouldYield: true, terminate: false };
    }

    case "thinking_delta": {
      const ref = s.blocksByIndex.get(ev.index);
      if (!ref || ref.kind !== "reasoning") return { shouldYield: false, terminate: false };
      const part = s.parts[ref.partIndex] as ReasoningMessagePart;
      s.parts[ref.partIndex] = { ...part, text: part.text + ev.thinking };
      return { shouldYield: true, terminate: false };
    }

    case "block_stop":
      // Маркер закрытия блока. Состояние не меняем — статус каждого блока
      // вычисляется библиотекой по наличию контента/результата.
      return { shouldYield: false, terminate: false };

    case "tool_result": {
      const partIndex = s.toolUseIdToPartIndex.get(ev.tool_use_id);
      if (partIndex === undefined) return { shouldYield: false, terminate: false };
      const part = s.parts[partIndex] as ToolCallMessagePart;
      s.parts[partIndex] = {
        ...part,
        result: safeParseResult(ev.content),
        isError: ev.is_error,
      };
      return { shouldYield: true, terminate: false };
    }

    case "message_delta":
      // Метаданные итерации (stop_reason / usage). Не влияют на content.
      return { shouldYield: false, terminate: false };

    case "chat_renamed":
      if (s.chatId) setChatTitleLocal(s.chatId, ev.title);
      return { shouldYield: false, terminate: false };

    case "context_usage":
      s.callbacks.onContextUsage({ used: ev.used, budget: ev.budget });
      return { shouldYield: false, terminate: false };

    case "error":
      return { shouldYield: false, terminate: true, error: ev.message };

    case "done":
      return { shouldYield: false, terminate: true };

    default:
      return { shouldYield: false, terminate: false };
  }
}

// ─── Сериализация args / результата для UI ─────────────────────────────────

/**
 * Стабильный отпечаток вызова инструмента: имя + аргументы с отсортированными
 * ключами. Используется как ключ дедупликации повторных вызовов одного и того
 * же инструмента в одном ассистентском сообщении.
 */
function makeToolFingerprint(name: string, args: ReadonlyJSONObject): string {
  return `${name}::${stableStringify(args)}`;
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(obj[k])}`).join(",")}}`;
}

function safeStringifyArgs(args: unknown): string {
  if (args === null || args === undefined) return "";
  if (typeof args === "string") return args;
  try {
    return JSON.stringify(args, null, 2);
  } catch {
    return "";
  }
}

/**
 * Тулрезалт приходит JSON-строкой; если можно распарсить — отдаём как объект,
 * чтобы UI смог красиво отрендерить. Иначе — строка как есть.
 */
function safeParseResult(content: string): unknown {
  if (!content) return "";
  try {
    return JSON.parse(content);
  } catch {
    return content;
  }
}

// ─── Helper: ContentPart[] из БД → assistant-ui импорт-формат ───────────────
//
// Применяем ту же дедупликацию tool-call'ов, что и в live-стриме: если
// предыдущая итерация и текущая зовут один инструмент с теми же args,
// показываем одну таблетку. Без этого live ↔ historical расходятся.

function contentPartsToImport(parts: ContentPart[]): AssistantPart[] {
  const out: AssistantPart[] = [];
  const fingerprintToIndex = new Map<string, number>();

  for (const part of parts) {
    if (part.type === "text") {
      out.push({ type: "text", text: part.text });
      continue;
    }
    if (part.type === "reasoning") {
      out.push({ type: "reasoning", text: part.text });
      continue;
    }
    const args = (part.args ?? {}) as ReadonlyJSONObject;
    const fingerprint = makeToolFingerprint(part.toolName, args);
    const existing = fingerprintToIndex.get(fingerprint);
    const next: AssistantPart = {
      type: "tool-call",
      toolCallId: part.toolCallId,
      toolName: part.toolName,
      args,
      argsText: safeStringifyArgs(args),
      result: part.result !== undefined ? safeParseResult(part.result) : "completed",
      isError: part.isError,
    };
    if (existing !== undefined) {
      // Перезаписываем существующую часть — у последнего вызова обычно
      // самый актуальный результат (модель повторила вызов, потому что
      // первый не отработал).
      out[existing] = next;
    } else {
      fingerprintToIndex.set(fingerprint, out.length);
      out.push(next);
    }
  }

  return out;
}

// ─── Provider ───────────────────────────────────────────────────────────────

export function MyRuntimeProvider({
  children,
  chatId,
}: {
  children: ReactNode;
  chatId: string | null;
}) {
  const router = useRouter();
  const routerRef = useRef(router);
  routerRef.current = router;

  const chatIdRef = useRef<string | null>(chatId);
  const [contextUsage, setContextUsage] = useState<ContextUsage | null>(null);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);

  const reconnectModeRef = useRef(false);
  // Set перед router.replace, чтобы useEffect загрузки истории не дёргал
  // импорт для только что созданного чата (адаптер уже генерит ответ).
  const skipHistoryLoadRef = useRef<string | null>(null);

  const contextUsageRef = useRef(setContextUsage);
  contextUsageRef.current = setContextUsage;

  useEffect(() => {
    chatIdRef.current = chatId;
    setContextUsage(null);
    reconnectModeRef.current = false;
  }, [chatId]);

  const adapterRef = useRef<ChatModelAdapter | null>(null);
  if (!adapterRef.current) {
    adapterRef.current = createOllamaAdapter(
      () => chatIdRef.current,
      (id) => {
        chatIdRef.current = id;
      },
      {
        onContextUsage: (usage) => contextUsageRef.current(usage),
      },
      () => reconnectModeRef.current,
      (v) => {
        reconnectModeRef.current = v;
      },
      (path, newChatId) => {
        skipHistoryLoadRef.current = newChatId;
        routerRef.current.replace(path);
      },
    );
  }

  const runtime = useLocalRuntime(adapterRef.current);

  useEffect(() => {
    const thread = runtime.thread;

    if (!chatId) {
      setIsLoadingHistory(false);
      if (thread && "import" in thread) {
        (thread as any).import(ExportedMessageRepository.fromArray([]));
      }
      return;
    }

    if (skipHistoryLoadRef.current === chatId) {
      skipHistoryLoadRef.current = null;
      return;
    }

    let cancelled = false;
    setIsLoadingHistory(true);

    (async () => {
      const messages = await getChatMessages(chatId);
      if (cancelled) return;

      // Проверка: есть ли активная генерация для этого чата + первичный
      // снимок использования контекста, чтобы индикатор появился сразу,
      // ещё до того как пользователь отправит новое сообщение.
      let generationActive = false;
      try {
        const token = await getValidToken();
        if (token) {
          const [statusRes, usageRes] = await Promise.all([
            fetch(`/api/agent/chat/status?chatId=${chatId}`, {
              headers: { Authorization: `Bearer ${token}` },
            }),
            fetch(`/api/agent/chat/usage?chatId=${chatId}`, {
              headers: { Authorization: `Bearer ${token}` },
            }),
          ]);
          if (statusRes.ok) {
            const statusData = await statusRes.json();
            generationActive = statusData.isGenerating === true;
          }
          if (usageRes.ok) {
            const usageData = (await usageRes.json()) as {
              used?: number;
              budget?: number;
            };
            if (
              !cancelled &&
              typeof usageData.used === "number" &&
              typeof usageData.budget === "number" &&
              usageData.budget > 0
            ) {
              setContextUsage({ used: usageData.used, budget: usageData.budget });
            }
          }
        }
      } catch {
        // Не удалось — индикатор будет null до первой генерации
      }

      if (cancelled) return;

      if (generationActive && messages.length > 0) {
        // Reconnect: импортируем всё КРОМЕ последнего user-сообщения, потом
        // программно «отправляем» его — это запустит adapter.run(), который
        // подцепится к стриму по chatId.
        const lastUserIdx = messages.findLastIndex((m) => m.role === "user");

        if (lastUserIdx >= 0) {
          const historyBeforeLastUser = messages.slice(0, lastUserIdx);
          const lastUserMsg = messages[lastUserIdx];

          if (thread && "import" in thread) {
            const importMsgs = historyBeforeLastUser.map((m) => ({
              id: m.id,
              role: m.role as "user" | "assistant",
              content: contentPartsToImport(m.content),
            }));
            (thread as any).import(ExportedMessageRepository.fromArray(importMsgs));
          }

          reconnectModeRef.current = true;

          if (thread && "append" in thread) {
            const textParts = lastUserMsg.content
              .filter((p) => p.type === "text")
              .map((p) => ({
                type: "text" as const,
                text: (p as { type: "text"; text: string }).text,
              }));
            (thread as any).append({ role: "user", content: textParts });
          }

          setIsLoadingHistory(false);
          return;
        }
      }

      // Обычная загрузка истории.
      if (thread && "import" in thread) {
        const importMessages = messages.map((m) => ({
          id: m.id,
          role: m.role as "user" | "assistant",
          content: contentPartsToImport(m.content),
        }));
        (thread as any).import(ExportedMessageRepository.fromArray(importMessages));
      }
      setIsLoadingHistory(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [chatId, runtime]);

  return (
    <LoadingHistoryContext.Provider value={isLoadingHistory}>
      <ContextUsageContext.Provider value={contextUsage}>
        <AssistantRuntimeProvider runtime={runtime}>{children}</AssistantRuntimeProvider>
      </ContextUsageContext.Provider>
    </LoadingHistoryContext.Provider>
  );
}
