import { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { isGenerating } from "@/lib/generation-store";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser(req);
  if (!user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const chatId = req.nextUrl.searchParams.get("chatId");
  if (!chatId) {
    return Response.json({ error: "chatId required" }, { status: 400 });
  }

  return Response.json({ isGenerating: isGenerating(chatId) });
}
