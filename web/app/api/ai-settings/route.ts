import { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getAiConfig, updateAiConfig } from "@/lib/ai-config";

function json(data: unknown, status = 200) {
  return Response.json(data, { status });
}

export async function GET(req: NextRequest) {
  const user = await getCurrentUser(req);
  if (!user || user.role !== "superadmin") {
    return json({ error: "Forbidden" }, 403);
  }
  return json(getAiConfig());
}

export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser(req);
  if (!user || user.role !== "superadmin") {
    return json({ error: "Forbidden" }, 403);
  }

  const body = await req.json();

  const allowed = ["ollama_host", "ollama_model"] as const;
  const patch: Record<string, string> = {};
  for (const key of allowed) {
    if (typeof body[key] === "string" && body[key].trim()) {
      patch[key] = body[key].trim();
    }
  }

  if (Object.keys(patch).length === 0) {
    return json({ error: "No valid fields" }, 400);
  }

  const updated = updateAiConfig(patch);
  return json(updated);
}
