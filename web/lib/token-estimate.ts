/**
 * lib/token-estimate.ts
 *
 * Грубая оценка количества токенов в произвольном тексте/JSON. Используется
 * для индикатора заполненности контекста — для UI нужна стабильная цифра
 * «в одном порядке», точность по токену не требуется. Когда понадобится
 * точно — подключим серверный tokenizer (tiktoken или countTokens API).
 *
 * Подход взят из lefry-cli (`src/services/tokenEstimation.ts:203-208`):
 *   roughTokenCountEstimation(content, bytesPerToken = 4)
 * Для JSON используется меньший делитель — JSON-синтаксис «дешевле»
 * по токенам на символ, чем естественный текст.
 */

const BYTES_PER_TOKEN_TEXT = 4;
const BYTES_PER_TOKEN_JSON = 3;

export function estimateTextTokens(text: string): number {
  if (!text) return 0;
  return Math.ceil(text.length / BYTES_PER_TOKEN_TEXT);
}

export function estimateJsonTokens(value: unknown): number {
  if (value === null || value === undefined) return 0;
  try {
    const s = typeof value === "string" ? value : JSON.stringify(value);
    return Math.ceil(s.length / BYTES_PER_TOKEN_JSON);
  } catch {
    return 0;
  }
}

/**
 * Запасной размер MCP tools schema, когда нам не дали реальный список
 * (например, при первом GET /usage до старта генерации). В zeusfit MCP
 * экспортирует ~70 инструментов, каждый с JSON-schema на 200-400 байт —
 * это даёт ≈18-25k токенов оверхеда. Берём середину с небольшим запасом.
 *
 * Когда генерация фактически запустится и мы получим реальный список tools,
 * UI получит новый context_usage и цифра корректно обновится.
 */
export const MCP_TOOLS_FALLBACK_TOKENS = 20_000;
