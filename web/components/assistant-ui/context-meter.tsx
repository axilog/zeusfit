"use client";

import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { useContextUsage } from "@/lib/assistant-runtime";

// Пороги повторяют подход lefry-cli, но огрублены до процентов — наш
// серверный бюджет ровно равен «окну», поэтому буфер под ответ модели
// мы оставляем простым процентом, а не фиксированным числом токенов.
export const CONTEXT_WARNING_PERCENT = 75;
export const CONTEXT_ERROR_PERCENT = 90;
export const CONTEXT_BLOCKING_PERCENT = 95;

type Tone = "idle" | "warning" | "error" | "blocking";

function pickTone(percent: number): Tone {
  if (percent >= CONTEXT_BLOCKING_PERCENT) return "blocking";
  if (percent >= CONTEXT_ERROR_PERCENT) return "error";
  if (percent >= CONTEXT_WARNING_PERCENT) return "warning";
  return "idle";
}

function formatTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}k`;
  return String(n);
}

const SIZE = 22;
const STROKE = 2.5;
const RADIUS = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/**
 * Маленький кружок-индикатор в нижнем-левом углу composer'а. Показывает,
 * какая доля контекстного окна занята историей разговора. По наведению
 * раскрывается в подсказку с конкретными цифрами.
 *
 * Пока usage ещё не загружен (новый чат / первый рендер) мы НЕ возвращаем
 * null — это сломало бы flex-layout composer'а (`justify-between` сместил бы
 * кнопку отправки влево). Вместо этого рендерим заглушку того же размера.
 *
 * Уровни:
 *  - <75%   — приглушённый, без акцента
 *  - ≥75%   — жёлтый
 *  - ≥90%   — оранжевый
 *  - ≥95%   — красный, отправка блокируется в Composer
 */
export function ContextMeter({ className }: { className?: string }) {
  const usage = useContextUsage();
  const [hovered, setHovered] = useState(false);

  const view = useMemo(() => {
    if (!usage || usage.budget <= 0) return null;
    const percent = Math.min(100, Math.max(0, (usage.used / usage.budget) * 100));
    return {
      percent,
      tone: pickTone(percent),
      used: usage.used,
      budget: usage.budget,
    };
  }, [usage]);

  if (!view) {
    // Размер совпадает с реальным кружком (SIZE + 8 = 30) — место в
    // flex-контейнере сохраняется, кнопка отправки остаётся справа.
    return (
      <div
        aria-hidden
        className={cn("inline-block", className)}
        style={{ width: SIZE + 8, height: SIZE + 8 }}
      />
    );
  }

  const dashOffset = CIRCUMFERENCE * (1 - view.percent / 100);

  const colorByTone: Record<Tone, string> = {
    idle: "text-muted-foreground/70",
    warning: "text-amber-500",
    error: "text-orange-500",
    blocking: "text-destructive",
  };

  return (
    <div
      className={cn("relative inline-flex items-center", className)}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <button
        type="button"
        aria-label={`Контекст: ${Math.round(view.percent)}%`}
        className={cn(
          "inline-flex items-center justify-center rounded-full transition-colors",
          "hover:bg-muted/60",
          colorByTone[view.tone],
        )}
        style={{ width: SIZE + 8, height: SIZE + 8 }}
      >
        <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
          {/* Дорожка */}
          <circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS}
            fill="none"
            stroke="currentColor"
            strokeOpacity={0.2}
            strokeWidth={STROKE}
          />
          {/* Заполнение по проценту, начинается сверху */}
          <circle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={RADIUS}
            fill="none"
            stroke="currentColor"
            strokeWidth={STROKE}
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={dashOffset}
            transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
            style={{ transition: "stroke-dashoffset 300ms ease" }}
          />
        </svg>
      </button>
      {hovered && (
        <div
          role="tooltip"
          className={cn(
            "pointer-events-none absolute top-1/2 -translate-y-1/2 left-full ml-1 whitespace-nowrap",
            "rounded-md border border-border bg-popover px-2 py-1 text-xs text-popover-foreground shadow-md",
          )}
        >
          Контекст:{" "}
          <span className="font-medium">{Math.round(view.percent)}%</span>
          <span className="text-muted-foreground">
            {" • "}
            {formatTokens(view.used)} / {formatTokens(view.budget)}
          </span>
        </div>
      )}
    </div>
  );
}
