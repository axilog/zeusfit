import { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { cancelGeneration } from "@/lib/generation-store";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser(req);
  if (!user) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { chatId } = await req.json();
  if (!chatId) {
    return Response.json({ error: "chatId required" }, { status: 400 });
  }

  cancelGeneration(chatId);
  return Response.json({ status: "cancelled" });
}
