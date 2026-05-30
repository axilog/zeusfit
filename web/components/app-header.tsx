"use client";

import { useTheme } from "next-themes";
import { useRouter, useParams, usePathname } from "next/navigation";
import { Sun, Moon, Bell } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { useChat } from "@/lib/chat-store";
import { useUnreadCount } from "@/hooks/use-notifications";

const PAGE_TITLES: Record<string, string> = {
  "/dashboard": "Главная",
  "/schedule": "Расписание",
  "/membership": "Мой абонемент",
  "/memberships": "Абонементы",
  "/training": "Тренировки",
  "/progress": "Прогресс",
  "/shop/services": "Магазин — Услуги",
  "/shop/products": "Магазин — Товары",
  "/shop/purchases": "Магазин — Продажи",
  "/transactions": "Операции",
  "/clients": "Мои клиенты",
  "/salary": "Зарплата",
  "/reception": "Рецепция",
  "/users": "Пользователи",
  "/pt": "Перс. тренировки",
  "/finance": "Финансы",
  "/config": "Конфигурация",
  "/settings": "Настройки клуба",
  "/audit": "Аудит",
  "/notifications": "Уведомления",
  "/profile": "Профиль",
  "/c": "AI",
};

export function AppHeader() {
  const { theme, setTheme } = useTheme();
  const router = useRouter();
  const params = useParams();
  const pathname = usePathname();
  const { count: unreadCount } = useUnreadCount();
  const chatId = typeof params.chatId === "string" ? params.chatId : null;
  const chat = useChat(chatId);

  // Найти заголовок страницы по pathname (точное совпадение или начало пути)
  const pageTitle =
    PAGE_TITLES[pathname] ??
    Object.entries(PAGE_TITLES).find(([key]) => key !== "/" && pathname.startsWith(key + "/"))?.[1] ??
    "";

  return (
    <header className="flex items-center h-12 px-3 border-b border-border bg-card shrink-0 gap-2">
      <Breadcrumb className="flex-1 min-w-0">
        <BreadcrumbList className="flex-nowrap overflow-hidden">
          {chatId ? (
            <>
              <BreadcrumbItem>
                <button
                  onClick={() => router.push("/c")}
                  className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                >
                  AI
                </button>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage className="truncate max-w-[200px] text-sm">
                  {chat?.name ?? "Новый чат"}
                </BreadcrumbPage>
              </BreadcrumbItem>
            </>
          ) : pageTitle ? (
            <BreadcrumbItem>
              <BreadcrumbPage className="text-sm">{pageTitle}</BreadcrumbPage>
            </BreadcrumbItem>
          ) : null}
        </BreadcrumbList>
      </Breadcrumb>

      {/* Right: actions */}
      <div className="flex items-center gap-1">
        {/* Theme toggle */}
        <Tooltip delayDuration={120}>
          <TooltipTrigger asChild>
            <button
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              className="size-8 flex items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors"
            >
              <Sun className="size-4 rotate-0 scale-100 transition-transform dark:-rotate-90 dark:scale-0" />
              <Moon className="absolute size-4 rotate-90 scale-0 transition-transform dark:rotate-0 dark:scale-100" />
              <span className="sr-only">Сменить тему</span>
            </button>
          </TooltipTrigger>
          <TooltipContent>Сменить тему</TooltipContent>
        </Tooltip>

        {/* Notifications */}
        <Tooltip delayDuration={120}>
          <TooltipTrigger asChild>
            <button
              onClick={() => router.push("/notifications")}
              className="relative size-8 flex items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors"
            >
              <Bell className="size-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-1 min-w-[16px] h-4 px-1 flex items-center justify-center rounded-full bg-destructive text-destructive-foreground text-[10px] font-medium leading-none">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
              <span className="sr-only">
                Уведомления{unreadCount > 0 ? ` (${unreadCount})` : ""}
              </span>
            </button>
          </TooltipTrigger>
          <TooltipContent>Уведомления</TooltipContent>
        </Tooltip>
      </div>
    </header>
  );
}
