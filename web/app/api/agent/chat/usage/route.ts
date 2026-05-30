import { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { buildSystemPrompt } from "@/lib/agent-prompt";
import { fetchHistoryForLLM } from "@/lib/conversations-server";
import {
  estimateTextTokens,
  MCP_TOOLS_FALLBACK_TOKENS,
} from "@/lib/token-estimate";

/**
 * Возвращает текущее использование контекстного окна для чата без запуска
 * генерации. Нужен для индикатора над composer: при открытии чата UI должен
 * сразу показать «занято X% / N токенов», даже если новых сообщений ещё нет.
 *
 * Источник истории — тот же что и в runGeneration: серверный
 * `/conversations/{id}/messages/token-budget` через fetchHistoryForLLM. Но в
 * реальный запрос к Ollama идут ещё system prompt и schemas всех MCP-tools,
 * которых нет в БД, — без их учёта индикатор недосчитывал десятки тысяч
 * токенов. System prompt пересобираем тут же; MCP-tools оцениваем константой
 * MCP_TOOLS_FALLBACK_TOKENS (точное число прилетит позже из стрима
 * генерации, когда мы реально получим список инструментов).
 */
export async function GET(req: NextRequest) {
  const user = await getCurrentUser(req);
  if (!user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const chatId = req.nextUrl.searchParams.get("chatId");
  if (!chatId) {
    return Response.json({ error: "chatId required" }, { status: 400 });
  }

  const authHeader = req.headers.get("authorization") ?? "";
  const { tokensUsed, tokenBudget } = await fetchHistoryForLLM(chatId, authHeader);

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

  const overhead = estimateTextTokens(systemPrompt) + MCP_TOOLS_FALLBACK_TOKENS;

  return Response.json({
    used: tokensUsed + overhead,
    budget: tokenBudget,
  });
}
