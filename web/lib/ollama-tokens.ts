/**
 * Ollama host & API key management.
 *
 * AI config is read from data/ai-config.json (managed via Settings UI).
 * Falls back to env vars OLLAMA_HOST, OLLAMA_MODEL.
 *
 * For cloud: set OLLAMA_API_KEY_1, OLLAMA_API_KEY_2, ... in .env.local
 * Falls back to OLLAMA_API_KEY for single-key setups.
 */

import { getAiConfig } from "./ai-config";

export function getOllamaHost(): string {
  return getAiConfig().ollama_host;
}

export function getOllamaModel(): string {
  return getAiConfig().ollama_model;
}

export function isLocal(): boolean {
  return !getOllamaHost().includes("ollama.com");
}

const keys = Object.entries(process.env)
  .filter(([k]) => /^OLLAMA_API_KEY_\d+$/.test(k))
  .sort(([a], [b]) => {
    const n = (s: string) => parseInt(s.replace("OLLAMA_API_KEY_", ""), 10);
    return n(a) - n(b);
  })
  .map(([, v]) => v!.trim())
  .filter(Boolean);

if (keys.length === 0 && process.env.OLLAMA_API_KEY) {
  keys.push(process.env.OLLAMA_API_KEY.trim());
}

if (keys.length === 0) {
  console.warn("[ollama-tokens] No API keys configured — cloud mode will fail");
}

// Module-level counter — persists across requests in Next.js server process
let counter = 0;

/** Returns next key using round-robin */
export function nextOllamaKey(): string {
  if (keys.length === 0) return "";
  const key = keys[counter % keys.length];
  counter = (counter + 1) % keys.length;
  return key;
}

export const keyCount = keys.length;

/**
 * Calls fn(key) trying each key in order until one succeeds.
 * Retries on 429 / rate-limit errors, throws on other errors.
 */
export async function withKeyRotation<T>(fn: (key: string) => Promise<T>): Promise<T> {
  if (keys.length === 0) throw new Error("No Ollama API keys configured");

  const start = counter;
  let lastErr: unknown;

  for (let i = 0; i < keys.length; i++) {
    const key = keys[(start + i) % keys.length];
    try {
      const result = await fn(key);
      // advance counter so next request starts from the key after this one
      counter = (start + i + 1) % keys.length;
      return result;
    } catch (err: any) {
      const is429 =
        err?.status === 429 ||
        String(err?.message ?? "").includes("429") ||
        String(err?.message ?? "").toLowerCase().includes("rate limit") ||
        String(err?.message ?? "").toLowerCase().includes("rate_limit");

      if (is429) {
        console.warn(`[ollama-tokens] Key #${(start + i) % keys.length} rate-limited, trying next`);
        lastErr = err;
        continue;
      }
      throw err;
    }
  }

  throw lastErr ?? new Error("All Ollama API keys exhausted (rate limited)");
}
