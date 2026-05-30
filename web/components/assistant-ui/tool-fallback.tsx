"use client";

import { useState } from "react";
import {
  AlertCircleIcon,
  CheckIcon,
  ChevronDownIcon,
  LoaderIcon,
} from "lucide-react";
import type { ToolCallMessagePartComponent } from "@assistant-ui/react";
import { cn } from "@/lib/utils";

/**
 * Человеческие лейблы для известных MCP-инструментов. Если имени нет в карте —
 * выводим snake_case в kebab-case как fallback. Карта поддерживается тут,
 * потому что описаний инструментов на клиенте нет (они живут в MCP-сервере).
 */
const TOOL_LABELS: Record<string, string> = {
  user_list: "Загружаю пользователей",
  user_get: "Получаю пользователя",
  user_create: "Создаю пользователя",
  user_update: "Обновляю пользователя",
  user_block: "Блокирую пользователя",
  user_delete: "Удаляю пользователя",
  classes_list: "Загружаю расписание",
  class_get: "Получаю занятие",
  class_create: "Создаю занятие",
  class_update: "Обновляю занятие",
  class_delete: "Удаляю занятие",
  class_types_list: "Загружаю типы занятий",
  class_types_create: "Создаю тип занятия",
  class_participants: "Загружаю участников",
  booking_create: "Записываю на занятие",
  booking_cancel: "Отменяю запись",
  bookings_my: "Загружаю записи",
  membership_list: "Загружаю абонементы",
  membership_get: "Получаю абонемент",
  membership_get_my: "Загружаю мои абонементы",
  membership_purchase: "Оформляю абонемент",
  membership_freeze: "Замораживаю абонемент",
  membership_cancel: "Отменяю абонемент",
  membership_extend: "Продлеваю абонемент",
  membership_options_list: "Загружаю варианты абонементов",
  time_windows_list: "Загружаю временные окна",
  time_windows_create: "Создаю временное окно",
  time_windows_update: "Обновляю временное окно",
  balance_my: "Загружаю баланс",
  balance_topup: "Пополняю баланс",
  balance_history: "Загружаю историю баланса",
  finance_revenue: "Загружаю выручку",
  finance_salary_calculate: "Считаю зарплату",
  finance_salaries: "Загружаю зарплаты",
  checkin_create: "Регистрирую посещение",
  checkin_today: "Загружаю посещения",
  settings_get: "Загружаю настройки",
  settings_update: "Обновляю настройки",
  audit_log_list: "Загружаю журнал аудита",
  report_attendance: "Формирую отчёт",
  report_summary: "Формирую сводку",
  trainers_list: "Загружаю тренеров",
};

/**
 * Имена инструментов, которые не должны попадать в UI. Это служебные вызовы,
 * которые модель делает «фоном» (переименование чата для sidebar и т.п.).
 * Пользователю они только шумят — особенно когда модель вызывает их в каждой
 * итерации tool-loop'а.
 */
const HIDDEN_TOOLS = new Set(["chat_rename"]);

function formatToolName(name: string): string {
  return TOOL_LABELS[name] ?? name.replace(/_/g, " ");
}

/**
 * Сериализация JSON-payload для предпросмотра в раскрытой таблетке. Pretty-print
 * с ограничением длины — если результат большой, обрезаем хвост и помечаем.
 */
function formatPayload(value: unknown): string {
  if (value === undefined || value === null) return "";
  if (typeof value === "string") {
    // Сервер часто отдаёт JSON-строку — попробуем красиво распарсить,
    // если не выйдет, оставим как есть.
    try {
      return JSON.stringify(JSON.parse(value), null, 2);
    } catch {
      return value;
    }
  }
  try {
    const s = JSON.stringify(value, null, 2);
    const MAX = 8000;
    return s.length > MAX ? `${s.slice(0, MAX)}\n… (обрезано)` : s;
  } catch {
    return String(value);
  }
}

function isEmpty(value: unknown): boolean {
  if (value === undefined || value === null) return true;
  if (typeof value === "string") return value.length === 0;
  if (typeof value === "object") return Object.keys(value as object).length === 0;
  return false;
}

/**
 * Таблетка вызова инструмента. Статус (running/complete/incomplete) приходит
 * от @assistant-ui — для tool-call он вычисляется так: пока у части нет
 * `result`, статус наследуется от статуса всего ассистентского сообщения
 * (running во время стрима); как только `result` появляется, часть автоматом
 * становится complete. Никаких внешних контекстов и таймеров мы не держим.
 */
const ToolFallback: ToolCallMessagePartComponent = ({
  toolName,
  args,
  argsText,
  result,
  isError,
  status,
}) => {
  // Служебные инструменты не показываем — они не несут смысла для
  // пользователя и захламляют сообщение (особенно когда модель дёргает их
  // в каждой итерации tool-loop'а).
  if (HIDDEN_TOOLS.has(toolName)) return null;

  const [open, setOpen] = useState(false);

  const isRunning = status?.type === "running";
  const isFailed = Boolean(isError) || status?.type === "incomplete";
  const label = formatToolName(toolName);

  const argsPretty = argsText && argsText.trim().length > 0
    ? argsText
    : formatPayload(args);
  const resultPretty = result !== undefined ? formatPayload(result) : "";

  const hasArgs = !isEmpty(args);
  const hasResult = !isEmpty(result);
  const canExpand = hasArgs || hasResult;

  return (
    <div className="my-1.5 w-fit max-w-full">
      <button
        type="button"
        onClick={canExpand ? () => setOpen((v) => !v) : undefined}
        disabled={!canExpand}
        aria-expanded={open}
        className={cn(
          "flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium",
          "transition-colors duration-150",
          isRunning && "border-border bg-muted/60 text-muted-foreground",
          !isRunning && !isFailed &&
            "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
          isFailed &&
            "border-destructive/30 bg-destructive/10 text-destructive",
          canExpand && "cursor-pointer hover:bg-muted/80",
          !canExpand && "cursor-default",
        )}
      >
        {isRunning ? (
          <LoaderIcon className="size-3 shrink-0 animate-spin" />
        ) : isFailed ? (
          <AlertCircleIcon className="size-3 shrink-0" />
        ) : (
          <CheckIcon className="size-3 shrink-0" />
        )}
        <span className="truncate">{label}</span>
        {canExpand && (
          <ChevronDownIcon
            className={cn(
              "size-3 shrink-0 opacity-60 transition-transform duration-150",
              open ? "rotate-180" : "rotate-0",
            )}
          />
        )}
      </button>

      {open && canExpand && (
        <div className="mt-2 ml-1 overflow-hidden rounded-md border border-border/70 bg-muted/30 text-xs">
          {hasArgs && (
            <ToolPanel title="Параметры" body={argsPretty} />
          )}
          {hasResult && (
            <ToolPanel
              title={isFailed ? "Ошибка" : "Результат"}
              body={resultPretty}
              tone={isFailed ? "error" : "default"}
              divided={hasArgs}
            />
          )}
        </div>
      )}
    </div>
  );
};

function ToolPanel({
  title,
  body,
  tone = "default",
  divided = false,
}: {
  title: string;
  body: string;
  tone?: "default" | "error";
  divided?: boolean;
}) {
  return (
    <div
      className={cn(
        "px-3 py-2",
        divided && "border-t border-dashed border-border/70",
      )}
    >
      <div
        className={cn(
          "mb-1 text-[10px] font-semibold uppercase tracking-wide",
          tone === "error" ? "text-destructive" : "text-muted-foreground",
        )}
      >
        {title}
      </div>
      <pre className="whitespace-pre-wrap break-words font-mono text-[11px] leading-snug text-foreground/90">
        {body}
      </pre>
    </div>
  );
}

ToolFallback.displayName = "ToolFallback";

export { ToolFallback };
