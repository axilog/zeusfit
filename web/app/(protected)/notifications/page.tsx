"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  BellOff,
  CheckCheck,
  Trash2,
  Calendar,
  CreditCard,
  Dumbbell,
  Wallet,
  Flame,
  UserPlus,
  AlertTriangle,
  Info,
  Clock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/empty-state";
import { useNotifications } from "@/hooks/use-notifications";
import { formatRelativeDate, formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { NotificationOut, NotificationType, NotificationPriority } from "@/lib/types";

// ── Deep link mapping ────────────────────────────────────────────────────────
function getDeepLink(n: NotificationOut): string | null {
  if (!n.entity_type || !n.entity_id) return null;
  const map: Record<string, (id: string) => string> = {
    booking: (id) => `/schedule/${id}`,
    membership: () => `/membership`,
    pt_session: () => `/training`,
    salary: () => `/salary`,
    check_in: () => `/transactions`,
    user: (id) => `/reception/${id}`,
  };
  return map[n.entity_type]?.(n.entity_id) ?? null;
}

// ── Icons per notification type ──────────────────────────────────────────────
const TYPE_ICONS: Record<NotificationType, typeof Bell> = {
  booking_confirmed: Calendar,
  booking_cancelled: Calendar,
  class_cancelled: Calendar,
  membership_expired: CreditCard,
  membership_expiring: CreditCard,
  membership_frozen: CreditCard,
  membership_unfrozen: CreditCard,
  pt_expiring: Dumbbell,
  pt_reminder: Dumbbell,
  new_booking_trainer: Calendar,
  balance_topup: Wallet,
  bonus_earned: Flame,
  bonus_penalty: Flame,
  streak_milestone: Flame,
  streak_reset: Flame,
  checkin_done: Clock,
  salary_calculated: CreditCard,
  salary_paid: CreditCard,
  new_registration: UserPlus,
};

const PRIORITY_STYLES: Record<NotificationPriority, string> = {
  urgent: "bg-destructive",
  important: "bg-orange-500",
  info: "bg-transparent",
};

// ── Filter Toggle ────────────────────────────────────────────────────────────
type Filter = "all" | "unread";

export default function NotificationsPage() {
  const [filter, setFilter] = useState<Filter>("all");
  const isReadFilter = filter === "unread" ? false : null;
  const {
    notifications,
    loading,
    hasMore,
    loadMore,
    markRead,
    markAllRead,
    deleteNotification,
    refetch,
  } = useNotifications(isReadFilter);
  const router = useRouter();

  const handleClick = useCallback(
    (n: NotificationOut) => {
      if (!n.is_read) markRead(n.id);
      const link = getDeepLink(n);
      if (link) router.push(link);
    },
    [markRead, router]
  );

  const handleMarkAllRead = useCallback(async () => {
    await markAllRead();
    refetch();
  }, [markAllRead, refetch]);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <div className="p-4 md:p-6 max-w-2xl mx-auto space-y-4">
      {/* Toolbar */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          <Button
            variant={filter === "all" ? "default" : "outline"}
            size="sm"
            onClick={() => setFilter("all")}
          >
            Все
          </Button>
          <Button
            variant={filter === "unread" ? "default" : "outline"}
            size="sm"
            onClick={() => setFilter("unread")}
          >
            Непрочитанные
            {unreadCount > 0 && (
              <Badge variant="secondary" className="ml-1.5 text-xs">
                {unreadCount}
              </Badge>
            )}
          </Button>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={handleMarkAllRead}
          disabled={unreadCount === 0}
          aria-label="Отметить все как прочитанные"
        >
          <CheckCheck className="size-4 mr-1.5" />
          <span className="hidden sm:inline">Прочитать все</span>
        </Button>
      </div>

      {/* List */}
      {loading && notifications.length === 0 ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex gap-3 p-3">
              <Skeleton className="size-9 rounded-full shrink-0" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="Нет уведомлений"
          description="Здесь будут появляться уведомления о записях, бонусах и абонементах"
        />
      ) : (
        <div className="divide-y divide-border rounded-lg border border-border bg-card">
          {notifications.map((n) => (
            <NotificationItem
              key={n.id}
              notification={n}
              onClick={() => handleClick(n)}
              onDelete={() => deleteNotification(n.id)}
            />
          ))}
        </div>
      )}

      {/* Load more */}
      {hasMore && notifications.length > 0 && (
        <div className="flex justify-center pt-2">
          <Button
            variant="outline"
            size="sm"
            onClick={loadMore}
            disabled={loading}
          >
            {loading ? "Загрузка…" : "Показать ещё"}
          </Button>
        </div>
      )}
    </div>
  );
}

// ── Notification Item ────────────────────────────────────────────────────────

function NotificationItem({
  notification: n,
  onClick,
  onDelete,
}: {
  notification: NotificationOut;
  onClick: () => void;
  onDelete: () => void;
}) {
  const Icon = TYPE_ICONS[n.type] ?? Info;
  const hasLink = !!getDeepLink(n);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onClick();
        }
      }}
      className={cn(
        "group flex items-start gap-3 p-3 transition-colors",
        hasLink && "cursor-pointer hover:bg-accent/50",
        !n.is_read && "bg-accent/30"
      )}
    >
      {/* Priority dot + Icon */}
      <div className="relative shrink-0">
        <div className="size-9 rounded-full bg-muted flex items-center justify-center">
          <Icon className="size-4 text-muted-foreground" />
        </div>
        {!n.is_read && (
          <span
            className={cn(
              "absolute -top-0.5 -right-0.5 size-2.5 rounded-full border-2 border-card",
              PRIORITY_STYLES[n.priority]
            )}
          />
        )}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <p className={cn("text-sm leading-snug", !n.is_read && "font-medium")}>
          {n.title}
        </p>
        <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
          {n.body}
        </p>
        <p className="text-xs text-muted-foreground/70 mt-1">
          {formatRelativeDate(n.created_at)}
          {" · "}
          {formatDateTime(n.created_at)}
        </p>
      </div>

      {/* Delete */}
      <button
        onClick={(e) => {
          e.stopPropagation();
          onDelete();
        }}
        className="shrink-0 size-7 flex items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors opacity-0 group-hover:opacity-100 focus:opacity-100"
        aria-label="Удалить уведомление"
      >
        <Trash2 className="size-3.5" />
      </button>
    </div>
  );
}
