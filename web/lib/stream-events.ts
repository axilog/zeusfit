/**
 * lib/stream-events.ts
 *
 * Типизированный протокол SSE-стрима между /api/agent/chat/stream и клиентом.
 *
 * Концептуально повторяет схему Anthropic streaming: ассистентское сообщение
 * состоит из упорядоченных content-блоков (text / thinking / tool_use), каждый
 * блок имеет стабильный index и проходит через start → delta → stop. Результат
 * выполнения инструмента приходит отдельным событием tool_result и сшивается
 * с tool_use по tool_use_id.
 *
 * Зачем нужно:
 * - Клиент знает, в какой блок (по index) лить очередную delta — нет
 *   склейки thinking-токенов с текстом ответа.
 * - tool_use_id — серверный, стабильный: статусы пилюль инструментов и их
 *   результаты привязываются однозначно, даже при параллельных вызовах.
 * - args и result доходят до UI — можно показывать «что именно искали» и «что
 *   получили», а не просто spinner.
 */

// ── Content-блоки ассистентского сообщения ───────────────────────────────────

export type AssistantBlockKind = "text" | "thinking" | "tool_use";

export type AssistantBlock =
  | { type: "text" }
  | { type: "thinking" }
  | {
      type: "tool_use";
      tool_use_id: string;
      name: string;
      /** Аргументы вызова. Могут прийти null, если модель шлёт их позже delta'ми. */
      args: Record<string, unknown> | null;
    };

// ── События стрима ──────────────────────────────────────────────────────────

/** Старт ответа модели на текущей итерации. */
export interface ReqStartEvent {
  type: "request_start";
  /** Номер итерации в цикле tool-calling (0 — первый ответ модели). */
  iteration: number;
}

/** Открытие нового content-блока в ассистентском сообщении. */
export interface BlockStartEvent {
  type: "block_start";
  index: number;
  block: AssistantBlock;
}

/** Прирост текста в блоке type=text. */
export interface TextDeltaEvent {
  type: "text_delta";
  index: number;
  text: string;
}

/** Прирост мышления (qwen3/gpt-oss). */
export interface ThinkingDeltaEvent {
  type: "thinking_delta";
  index: number;
  thinking: string;
}

/** Закрытие блока. */
export interface BlockStopEvent {
  type: "block_stop";
  index: number;
}

/**
 * Результат выполнения инструмента. Эмитится отдельно от блока tool_use,
 * чтобы UI мог показать «работаю → готово» без перерисовки самого блока.
 */
export interface ToolResultEvent {
  type: "tool_result";
  tool_use_id: string;
  /** Сырой результат (обычно JSON-строка). */
  content: string;
  is_error: boolean;
}

/** Метаданные хода — стоп-причина, токены. Эмитится перед block_stop последнего хода. */
export interface MessageDeltaEvent {
  type: "message_delta";
  stop_reason: "end_turn" | "tool_use" | "max_iterations" | "error";
  /** Грубая оценка input/output токенов на этой итерации, если доступна. */
  usage?: { input_tokens?: number; output_tokens?: number };
}

/** Серверная переименовала чат (локальный tool rename_chat). */
export interface ChatRenamedEvent {
  type: "chat_renamed";
  title: string;
}

/**
 * Использование контекстного окна модели. Шлётся всегда в начале генерации
 * (чтобы UI сразу отрисовал индикатор) и после ассистентского хода, если
 * значение изменилось. UI считает процент сам — это даёт ему гибкость
 * показывать «свободно k токенов» и т.п.
 */
export interface ContextUsageEvent {
  type: "context_usage";
  /** Сколько токенов из бюджета уже занято историей чата. */
  used: number;
  /** Максимум — серверный бюджет (обычно эквивалент окна модели). */
  budget: number;
}

/** Ошибка генерации (отображается как assistant error). */
export interface ErrorEvent {
  type: "error";
  message: string;
}

/** Финальный маркер — генерация завершена. */
export interface DoneEvent {
  type: "done";
}

export type StreamEvent =
  | ReqStartEvent
  | BlockStartEvent
  | TextDeltaEvent
  | ThinkingDeltaEvent
  | BlockStopEvent
  | ToolResultEvent
  | MessageDeltaEvent
  | ChatRenamedEvent
  | ContextUsageEvent
  | ErrorEvent
  | DoneEvent;

// ── Сериализация ────────────────────────────────────────────────────────────

/** Сериализовать событие для строки `data: ...` в SSE. */
export function encodeStreamEvent(ev: StreamEvent): string {
  return JSON.stringify(ev);
}

/**
 * Распарсить одну `data:`-строку. Возвращает событие или null при ошибке —
 * клиент должен спокойно пропускать невалидные строки, чтобы не падать
 * на возможных переходных событиях из старого протокола.
 */
export function decodeStreamEvent(data: string): StreamEvent | null {
  try {
    const parsed = JSON.parse(data);
    if (typeof parsed !== "object" || parsed === null || typeof parsed.type !== "string") {
      return null;
    }
    return parsed as StreamEvent;
  } catch {
    return null;
  }
}
