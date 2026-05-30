/**
 * lib/chat-messages.ts
 *
 * Загрузка истории чата из API (PostgreSQL) и сборка её в формат UI.
 *
 * Сырая модель БД хранит каждое сообщение отдельной строкой и повторяет
 * формат Ollama: user → assistant(content+tool_calls) → tool(result) →
 * assistant(content) → … На стороне UI несколько таких подряд идущих
 * assistant/tool сообщений сливаются в одно display-сообщение со списком
 * content-частей (text + tool-call). tool-call привязывается к своему
 * tool-результату по id (через `tool_call_id` в `role:'tool'`, либо по
 * позиции в массиве как fallback для старых записей без id).
 */

import { listMessages, type MessageOut } from "./conversations-api";

// ── Types ────────────────────────────────────────────────────────────────────

export type ContentPart =
  | { type: "text"; text: string }
  | { type: "reasoning"; text: string }
  | {
      type: "tool-call";
      toolCallId: string;
      toolName: string;
      args: Record<string, unknown> | null;
      /** Сырой результат как пришёл с сервера. UI разберёт. */
      result?: string;
      isError?: boolean;
    };

export interface ChatMessage {
  id: string;
  chatId: string;
  role: "user" | "assistant";
  content: ContentPart[];
  createdAt: number;
}

// ── Internal: достать поля из сырого tool_call ──────────────────────────────

type RawToolCall = {
  id?: string;
  function?: { name?: string; arguments?: Record<string, unknown> };
};

function readToolCall(raw: unknown): { id: string; name: string; args: Record<string, unknown> } | null {
  if (typeof raw !== "object" || raw === null) return null;
  const tc = raw as RawToolCall;
  const id = typeof tc.id === "string" ? tc.id : "";
  const name = tc.function?.name ?? "";
  const args = tc.function?.arguments ?? {};
  if (!name) return null;
  return { id, name, args };
}

// ── Merge logic ──────────────────────────────────────────────────────────────

function mergeMessages(rawMessages: MessageOut[]): ChatMessage[] {
  const result: ChatMessage[] = [];
  let i = 0;
  // Счётчик для генерации стабильных id у tool_calls, у которых в БД нет своего
  // (legacy-записи до введения серверного uuid).
  let legacyToolCallSeq = 0;

  while (i < rawMessages.length) {
    const msg = rawMessages[i];

    if (msg.role === "user") {
      if (msg.content?.trim()) {
        result.push({
          id: msg.id,
          chatId: msg.conversation_id,
          role: "user",
          content: [{ type: "text", text: msg.content }],
          createdAt: new Date(msg.created_at).getTime(),
        });
      }
      i++;
      continue;
    }

    if (msg.role === "assistant") {
      const parts: ContentPart[] = [];
      // tool_use_id → индекс tool-call части в parts. Используем, чтобы
      // подцепить пришедший позже tool-result к нужной таблетке.
      const toolIdToPartIndex = new Map<string, number>();
      // Очередь tool-call'ов в том порядке, в котором их объявил ассистент.
      // Если у tool-сообщения нет id (legacy), берём следующий из очереди.
      const pendingByOrder: string[] = [];

      while (
        i < rawMessages.length &&
        (rawMessages[i].role === "assistant" || rawMessages[i].role === "tool")
      ) {
        const cur = rawMessages[i];

        if (cur.role === "assistant") {
          if (cur.content?.trim()) {
            parts.push({ type: "text", text: cur.content });
          }
          if (Array.isArray(cur.tool_calls)) {
            for (const raw of cur.tool_calls) {
              const tc = readToolCall(raw);
              if (!tc) continue;
              const id = tc.id || `tc-legacy-${legacyToolCallSeq++}`;
              const partIndex = parts.length;
              parts.push({
                type: "tool-call",
                toolCallId: id,
                toolName: tc.name,
                args: tc.args,
              });
              toolIdToPartIndex.set(id, partIndex);
              pendingByOrder.push(id);
            }
          }
        } else if (cur.role === "tool") {
          // Серверный формат role=tool: content — это сырой JSON-результат
          // (или строка). Привязываем к первому tool-call в очереди, у которого
          // ещё нет результата.
          const targetId = pendingByOrder.shift();
          if (targetId !== undefined) {
            const partIndex = toolIdToPartIndex.get(targetId);
            if (partIndex !== undefined) {
              const part = parts[partIndex];
              if (part.type === "tool-call") {
                part.result = cur.content;
                part.isError = looksLikeErrorResult(cur.content);
              }
            }
          }
        }

        i++;
      }

      if (parts.length > 0) {
        result.push({
          id: msg.id,
          chatId: msg.conversation_id,
          role: "assistant",
          content: parts,
          createdAt: new Date(msg.created_at).getTime(),
        });
      }
      continue;
    }

    // system и прочие роли — пропускаем
    i++;
  }

  return result;
}

/**
 * Серверный обработчик инструмента в route.ts при любой ошибке (MCP вернул
 * envelope.isError=true, исключение транспорта, MCP недоступен) сериализует
 * результат в `JSON.stringify({ error: <текст> })`. Эта функция — единая
 * точка распознавания такого формата для исторической загрузки.
 */
function looksLikeErrorResult(content: string): boolean {
  if (typeof content !== "string" || content.length === 0) return false;
  if (content.length > 4096) return false;
  try {
    const parsed = JSON.parse(content);
    return typeof parsed === "object" && parsed !== null && "error" in parsed;
  } catch {
    return false;
  }
}

// ── Public API ───────────────────────────────────────────────────────────────

export async function getChatMessages(chatId: string): Promise<ChatMessage[]> {
  try {
    const page1 = await listMessages(chatId, 1, 100);
    const allItems = [...page1.items];
    if (page1.pages > 1) {
      const page2 = await listMessages(chatId, 2, 100);
      allItems.push(...page2.items);
    }
    return mergeMessages(allItems);
  } catch (e: any) {
    if (!String(e?.message ?? "").includes("Conversation not found")) {
      console.error("[chat-messages] getChatMessages failed:", e);
    }
    return [];
  }
}
