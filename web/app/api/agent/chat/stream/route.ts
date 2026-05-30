import { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getGeneration, subscribe } from "@/lib/generation-store";
import { encodeStreamEvent } from "@/lib/stream-events";

const SSE_HEADERS = {
  "Content-Type": "text/event-stream",
  "Cache-Control": "no-cache",
  Connection: "keep-alive",
  // Отключает буферизацию ответа в Nginx — иначе на проде SSE-события
  // копятся в буфере прокси и приходят разом после завершения генерации.
  "X-Accel-Buffering": "no",
};

const DONE_EVENT = encodeStreamEvent({ type: "done" });

export async function GET(req: NextRequest) {
  const user = await getCurrentUser(req);
  if (!user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const chatId = req.nextUrl.searchParams.get("chatId");
  if (!chatId) {
    return Response.json({ error: "chatId required" }, { status: 400 });
  }

  const fromPersisted = req.nextUrl.searchParams.get("fromPersisted") === "true";
  const gen = getGeneration(chatId);

  const encoder = new TextEncoder();

  // Нет активной генерации — сразу отправляем done и закрываем поток.
  if (!gen) {
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode(`data: ${DONE_EVENT}\n\n`));
        controller.close();
      },
    });
    return new Response(stream, { headers: SSE_HEADERS });
  }

  // Determine replay start index
  // For fromPersisted=true (reconnect): skip already-persisted events
  // Otherwise (fresh connection): replay from beginning, even if generation already completed
  // (handles race where fast generations finish before client connects to stream)
  const fromIndex = fromPersisted ? gen.persistedEventCount : 0;

  const stream = new ReadableStream({
    start(controller) {
      const send = (data: string) => {
        try {
          controller.enqueue(encoder.encode(`data: ${data}\n\n`));
        } catch {
          // Stream closed by client
        }
      };

      // subscribe() replays events[fromIndex..] then adds listener for live events
      const unsubscribe = subscribe(chatId, fromIndex, (data) => {
        send(data);
        if (data === DONE_EVENT) {
          try {
            controller.close();
          } catch {}
        }
      });

      // On client disconnect — unsubscribe but do NOT cancel generation
      req.signal.addEventListener("abort", () => {
        unsubscribe();
      });
    },
  });

  return new Response(stream, { headers: SSE_HEADERS });
}
