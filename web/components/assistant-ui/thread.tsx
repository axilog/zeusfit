// /Users/sanaxis/Desktop/zeusfit/web/components/assistant-ui/thread.tsx

"use client";

import React, { useState, useEffect } from "react";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  BrainIcon,
  CheckIcon,
  ChevronDownIcon,
  CopyIcon,
  SquareIcon,
} from "lucide-react";
import {
  ActionBarPrimitive,
  AuiIf,
  ComposerPrimitive,
  ErrorPrimitive,
  MessagePrimitive,
  ThreadPrimitive,
  type ReasoningMessagePartComponent,
} from "@assistant-ui/react";
import { Button } from "@/components/ui/button";
import { TooltipIconButton } from "@/components/assistant-ui/tooltip-icon-button";
import { MarkdownText } from "@/components/assistant-ui/markdown-text";
import { ToolFallback } from "@/components/assistant-ui/tool-fallback";
import { ChatSkeleton } from "@/components/assistant-ui/chat-skeleton";
import {
  ContextMeter,
  CONTEXT_BLOCKING_PERCENT,
} from "@/components/assistant-ui/context-meter";
import { useContextUsage, useIsLoadingHistory } from "@/lib/assistant-runtime";
import { cn } from "@/lib/utils";

function getGreeting() {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return "Доброе утро";
  if (hour >= 12 && hour < 18) return "Добрый день";
  return "Добрый вечер";
}

const SUGGESTIONS = [
  { prompt: "Какие абонементы есть в клубе?", label: "Абонементы" },
  { prompt: "Покажи расписание занятий на сегодня", label: "Расписание" },
  { prompt: "Расскажи, что ты умеешь?", label: "Возможности" },
  { prompt: "Мой баланс и бонусы", label: "Баланс" },
];

export function Thread({ chatId }: { chatId: string | null }) {
  const [firstName, setFirstName] = useState("");
  const [greeting, setGreeting] = useState("");
  const isLoadingHistory = useIsLoadingHistory();

  useEffect(() => {
    setFirstName(localStorage.getItem("user_firstName") ?? "");
    setGreeting(getGreeting());
  }, [chatId]);

  const greetingText = firstName ? `${greeting}, ${firstName}` : greeting;

  return (
    <ThreadPrimitive.Root
      className="flex h-full flex-col bg-background text-sm"
      style={{
        "--thread-max-width": "44rem",
        "--accent-color": "var(--color-primary)",
        "--accent-foreground": "var(--color-primary-foreground)",
      } as React.CSSProperties}
    >
      {/* Пустой чат: приветствие по центру + инпут + чипы (только на /) */}
      {chatId === null && (
        <AuiIf condition={(s) => s.thread.isEmpty}>
          <div className="flex h-full flex-col items-center justify-center px-4">
            <div className="flex w-full max-w-[var(--thread-max-width)] flex-col gap-6">
              <p className="text-2xl font-semibold tracking-tight">{greetingText}</p>
              <Composer />
              <div className="flex flex-wrap gap-2">
                {SUGGESTIONS.map(({ prompt, label }) => (
                  <ThreadPrimitive.Suggestion key={prompt} prompt={prompt} asChild>
                    <button className="rounded-full border border-border bg-background px-4 py-1.5 text-sm text-foreground hover:bg-accent transition-colors cursor-pointer">
                      {label}
                    </button>
                  </ThreadPrimitive.Suggestion>
                ))}
              </div>
            </div>
          </div>
        </AuiIf>
      )}

      {/* Активный чат: сообщения (или скелет) + инпут внизу */}
      {chatId !== null ? (
        <ThreadPrimitive.Viewport
          className="relative flex flex-1 flex-col overflow-x-auto overflow-y-scroll scroll-smooth px-4 pt-4"
        >
          {isLoadingHistory ? (
            <ChatSkeleton />
          ) : (
            <ThreadPrimitive.Messages
              components={{ UserMessage, AssistantMessage }}
            />
          )}
          <ThreadPrimitive.ViewportFooter className="sticky bottom-0 mx-auto mt-auto flex w-full max-w-[var(--thread-max-width)] flex-col gap-4 overflow-visible rounded-t-3xl bg-background pb-4">
            <ThreadScrollToBottom />
            <Composer />
          </ThreadPrimitive.ViewportFooter>
        </ThreadPrimitive.Viewport>
      ) : (
        <AuiIf condition={(s) => !s.thread.isEmpty}>
          <ThreadPrimitive.Viewport
            className="relative flex flex-1 flex-col overflow-x-auto overflow-y-scroll scroll-smooth px-4 pt-4"
          >
            <ThreadPrimitive.Messages
              components={{ UserMessage, AssistantMessage }}
            />
            <ThreadPrimitive.ViewportFooter className="sticky bottom-0 mx-auto mt-auto flex w-full max-w-[var(--thread-max-width)] flex-col gap-4 overflow-visible rounded-t-3xl bg-background pb-4">
              <ThreadScrollToBottom />
              <Composer />
            </ThreadPrimitive.ViewportFooter>
          </ThreadPrimitive.Viewport>
        </AuiIf>
      )}
    </ThreadPrimitive.Root>
  );
}

function Composer() {
  const usage = useContextUsage();
  const isBlocked = isContextBlocked(usage);

  if (isBlocked) {
    return <ContextFullBanner />;
  }

  return (
    <ComposerPrimitive.Root className="relative flex w-full flex-col">
      <ComposerPrimitive.AttachmentDropzone className="flex w-full flex-col rounded-3xl border border-input bg-background px-1 pt-2 outline-none transition-shadow has-[textarea:focus-visible]:border-ring has-[textarea:focus-visible]:ring-2 has-[textarea:focus-visible]:ring-ring/20 data-[dragging=true]:border-ring data-[dragging=true]:border-dashed data-[dragging=true]:bg-accent/50">
        <ComposerPrimitive.Input
          placeholder="Написать сообщение..."
          className="mb-1 max-h-32 min-h-14 w-full resize-none bg-transparent px-4 pt-2 pb-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-0"
          rows={1}
          autoFocus
          aria-label="Message input"
        />
        <ComposerAction />
      </ComposerPrimitive.AttachmentDropzone>
    </ComposerPrimitive.Root>
  );
}

function ComposerAction() {
  return (
    <div className="relative mx-1 mb-2 flex items-center justify-between">
      {/* Кружок-индикатор контекста в нижнем-левом углу composer */}
      <ContextMeter className="ml-1" />

      <AuiIf condition={(s) => !s.thread.isRunning}>
        <ComposerPrimitive.Send asChild>
          <TooltipIconButton
            tooltip="Отправить"
            side="bottom"
            variant="default"
            size="icon"
            className="size-8 rounded-full"
            style={{
              backgroundColor: "var(--accent-color)",
              color: "var(--accent-foreground)",
            }}
            aria-label="Отправить сообщение"
          >
            <ArrowUpIcon className="size-4" />
          </TooltipIconButton>
        </ComposerPrimitive.Send>
      </AuiIf>

      <AuiIf condition={(s) => s.thread.isRunning}>
        <ComposerPrimitive.Cancel asChild>
          <Button
            type="button"
            variant="default"
            size="icon"
            className="size-8 rounded-full"
            style={{
              backgroundColor: "var(--accent-color)",
              color: "var(--accent-foreground)",
            }}
            aria-label="Остановить генерацию"
          >
            <SquareIcon className="size-3 fill-current" />
          </Button>
        </ComposerPrimitive.Cancel>
      </AuiIf>
    </div>
  );
}

/**
 * Проверка: достигли ли мы порога блокировки. Считаем процент использования
 * сами, чтобы UI не зависел от логики бэка. budget=0 (например, история ещё
 * не загружена) трактуем как «не заблокировано».
 */
function isContextBlocked(usage: ReturnType<typeof useContextUsage>): boolean {
  if (!usage || usage.budget <= 0) return false;
  return (usage.used / usage.budget) * 100 >= CONTEXT_BLOCKING_PERCENT;
}

/**
 * Замена composer'у, когда контекст переполнен: дальше слать сообщения
 * бессмысленно — сервер либо обрежет историю, либо модель не уложится в
 * ответ. Подсказываем начать новый чат.
 */
function ContextFullBanner() {
  return (
    <div className="flex w-full flex-col gap-2 rounded-3xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
      <div className="font-medium">Контекст почти заполнен</div>
      <p className="text-xs text-destructive/80">
        В этом чате не осталось места для новых сообщений. Чтобы продолжить,
        начните новый чат — старая история туда переноситься не будет.
      </p>
      <a
        href="/c"
        className="mt-1 inline-flex w-fit items-center rounded-full bg-destructive px-3 py-1.5 text-xs font-medium text-destructive-foreground hover:opacity-90"
      >
        Начать новый чат
      </a>
    </div>
  );
}

function ThreadScrollToBottom() {
  return (
    <ThreadPrimitive.ScrollToBottom asChild>
      <TooltipIconButton
        tooltip="Вниз"
        variant="outline"
        className="absolute -top-12 z-10 self-center rounded-full p-4 disabled:invisible"
      >
        <ArrowDownIcon />
      </TooltipIconButton>
    </ThreadPrimitive.ScrollToBottom>
  );
}

function UserMessage() {
  return (
    <MessagePrimitive.Root
      className="mx-auto grid w-full max-w-[var(--thread-max-width)] auto-rows-auto grid-cols-[minmax(72px,1fr)_auto] content-start gap-y-2 px-2 py-3 fade-in slide-in-from-bottom-1 animate-in duration-150"
      data-role="user"
    >
      <div className="relative col-start-2 min-w-0">
        <div className="rounded-3xl bg-primary/10 px-4 py-2.5 break-words text-foreground border border-primary/10">
          <MessagePrimitive.Parts />
        </div>
      </div>
    </MessagePrimitive.Root>
  );
}

function AssistantMessage() {
  return (
    <MessagePrimitive.Root
      className="relative mx-auto w-full max-w-[var(--thread-max-width)] py-3 fade-in slide-in-from-bottom-1 animate-in duration-150"
      data-role="assistant"
    >
      <div className="break-words px-2 leading-relaxed text-foreground">
        <MessagePrimitive.Parts
          components={{
            Text: MarkdownText,
            Reasoning: ReasoningPart,
            tools: { Fallback: ToolFallback },
          }}
        />
        <MessageError />

        {/* Пустой ассистент в начале хода — три прыгающие точки, чтобы было
            ясно, что запрос принят и мы ждём первой дельты. */}
        <AuiIf condition={(s) => s.thread.isRunning && s.message.content.length === 0}>
          <div className="flex items-center gap-1.5 py-1 text-muted-foreground">
            <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground/60 [animation-delay:0ms]" />
            <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground/60 [animation-delay:150ms]" />
            <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground/60 [animation-delay:300ms]" />
          </div>
        </AuiIf>
      </div>

      <div className="mt-1 ml-2 flex min-h-6 items-center">
        <AssistantActionBar />
      </div>
    </MessagePrimitive.Root>
  );
}

/**
 * Reasoning-блок («мысли модели»). Свёрнут по умолчанию — это служебный канал,
 * чтобы пользователь мог при желании заглянуть в логику ответа, но не отвлекался
 * от самого ответа.
 */
const ReasoningPart: ReasoningMessagePartComponent = ({ text, status }) => {
  const [open, setOpen] = useState(false);
  const isRunning = status?.type === "running";

  if (!text || text.trim().length === 0) return null;

  return (
    <div className="my-2 rounded-lg border border-border/60 bg-muted/30 text-muted-foreground">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs font-medium hover:bg-muted/50"
      >
        <BrainIcon className={cn("size-3 shrink-0", isRunning && "animate-pulse")} />
        <span className="flex-1">{isRunning ? "Думаю…" : "Размышления"}</span>
        <ChevronDownIcon
          className={cn(
            "size-3 shrink-0 opacity-60 transition-transform duration-150",
            open ? "rotate-180" : "rotate-0",
          )}
        />
      </button>
      {open && (
        <div className="border-t border-border/60 px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap">
          {text}
        </div>
      )}
    </div>
  );
};

function MessageError() {
  return (
    <MessagePrimitive.Error>
      <ErrorPrimitive.Root className="mt-2 rounded-md border border-destructive bg-destructive/10 p-3 text-destructive text-sm dark:bg-destructive/5 dark:text-red-200">
        <ErrorPrimitive.Message className="line-clamp-2" />
      </ErrorPrimitive.Root>
    </MessagePrimitive.Error>
  );
}

function AssistantActionBar() {
  return (
    <ActionBarPrimitive.Root
      hideWhenRunning
      autohide="not-last"
      className="-ml-1 flex gap-1 text-muted-foreground"
    >
      <ActionBarPrimitive.Copy asChild>
        <TooltipIconButton tooltip="Копировать">
          <AuiIf condition={(s) => s.message.isCopied}>
            <CheckIcon />
          </AuiIf>
          <AuiIf condition={(s) => !s.message.isCopied}>
            <CopyIcon />
          </AuiIf>
        </TooltipIconButton>
      </ActionBarPrimitive.Copy>
    </ActionBarPrimitive.Root>
  );
}