import { readFileSync, writeFileSync, renameSync, mkdirSync } from "fs";
import { join, dirname } from "path";

export interface AiConfig {
  ollama_host: string;
  ollama_model: string;
}

const CONFIG_PATH = join(process.cwd(), "data", "ai-config.json");

const DEFAULTS: AiConfig = {
  ollama_host: process.env.OLLAMA_HOST ?? "https://ollama.com",
  ollama_model: process.env.OLLAMA_MODEL ?? "qwen3.5:397b-cloud",
};

let cached: AiConfig | null = null;
let cachedAt = 0;
const CACHE_TTL_MS = 5_000;

export function getAiConfig(): AiConfig {
  const now = Date.now();
  if (cached && now - cachedAt < CACHE_TTL_MS) return cached;

  try {
    const raw = readFileSync(CONFIG_PATH, "utf-8");
    const data = JSON.parse(raw);
    cached = { ...DEFAULTS, ...data };
  } catch {
    cached = { ...DEFAULTS };
  }
  cachedAt = now;
  return cached!;
}

export function updateAiConfig(patch: Partial<AiConfig>): AiConfig {
  const current = getAiConfig();
  const updated = { ...current, ...patch };

  // Atomic write: write to temp file, then rename
  const dir = dirname(CONFIG_PATH);
  mkdirSync(dir, { recursive: true });
  const tmp = CONFIG_PATH + ".tmp";
  writeFileSync(tmp, JSON.stringify(updated, null, 2) + "\n", "utf-8");
  renameSync(tmp, CONFIG_PATH);

  // Invalidate cache
  cached = updated;
  cachedAt = Date.now();
  return updated;
}
