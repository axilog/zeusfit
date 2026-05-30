"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CreditCard,
  Snowflake,
  CalendarPlus,
  X,
  ChevronDown,
  Loader2,
  ArrowRight,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { EmptyState } from "@/components/empty-state";
import { MoneyDisplay } from "@/components/money-display";
import { useAuth } from "@/components/auth-guard";
import { ChatEntryButton } from "@/components/chat-entry-button";
import { useApiData } from "@/hooks/use-api-data";
import { api, ApiError } from "@/lib/api-client";
import { formatMoney, formatDateShort, formatBonuses, pluralize } from "@/lib/format";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import type { MembershipOut, MembershipCancelPreviewOut } from "@/lib/types";

// ── Helpers ───────────────────────────────────────────────────────────────

const STATUS_MAP: Record<string, { label: string; color: string; dot: string }> = {
  active: {
    label: "Активен",
    color: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400",
    dot: "bg-emerald-500",
  },
  frozen: {
    label: "Заморожен",
    color: "bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-400",
    dot: "bg-sky-500",
  },
  expired: {
    label: "Истёк",
    color: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800/40 dark:text-zinc-400",
    dot: "bg-zinc-400",
  },
  cancelled: {
    label: "Отменён",
    color: "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-400",
    dot: "bg-red-500",
  },
};

function daysRemaining(endDate: string): number {
  const end = new Date(endDate + "T23:59:59");
  const now = new Date();
  return Math.max(0, Math.ceil((end.getTime() - now.getTime()) / 86_400_000));
}

function daysTotal(startDate: string, endDate: string): number {
  const start = new Date(startDate);
  const end = new Date(endDate);
  return Math.max(1, Math.ceil((end.getTime() - start.getTime()) / 86_400_000));
}

function discountPercent(multiplier: string | number): number {
  const m = typeof multiplier === "string" ? parseFloat(multiplier) : multiplier;
  if (m >= 1) return 0;
  return Math.round((1 - m) * 100);
}

// ── Page ──────────────────────────────────────────────────────────────────

export default function MembershipPage() {
  const router = useRouter();
  const { role } = useAuth();

  useEffect(() => {
    if (role === "admin" || role === "superadmin" || role === "trainer") {
      router.replace("/dashboard");
    }
  }, [role, router]);

  const membership = useApiData(() => api.get<MembershipOut | null>("/memberships/my"));

  /* --- dialog state --- */
  const [freezeOpen, setFreezeOpen] = useState(false);
  const [freezeDays, setFreezeDays] = useState(7);
  const [freezeLoading, setFreezeLoading] = useState(false);

  const [unfreezeOpen, setUnfreezeOpen] = useState(false);
  const [unfreezeLoading, setUnfreezeLoading] = useState(false);

  const [extendOpen, setExtendOpen] = useState(false);
  const [extendDays, setExtendDays] = useState(30);
  const [extendLoading, setExtendLoading] = useState(false);

  const [cancelPreview, setCancelPreview] = useState<MembershipCancelPreviewOut | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelLoading, setCancelLoading] = useState(false);
  const [cancelPreviewLoading, setCancelPreviewLoading] = useState(false);

  const [detailsOpen, setDetailsOpen] = useState(false);

  const m = membership.data;

  /* --- actions --- */

  async function handleFreeze() {
    if (!m) return;
    setFreezeLoading(true);
    try {
      await api.post(`/memberships/${m.id}/freeze`, { days: freezeDays });
      toast.success(
        `Абонемент заморожен на ${freezeDays} ${pluralize(freezeDays, "день", "дня", "дней")}`
      );
      setFreezeOpen(false);
      membership.refetch();
    } catch (e) {
      const code = e instanceof ApiError ? e.errorCode : null;
      if (code === "FREEZE_LIMIT_REACHED") toast.error("Все доступные заморозки использованы");
      else if (code === "FREEZE_DURATION_INVALID") toast.error("Недопустимый срок заморозки");
      else toast.error("Ошибка заморозки абонемента");
    } finally {
      setFreezeLoading(false);
    }
  }

  async function handleUnfreeze() {
    if (!m) return;
    setUnfreezeLoading(true);
    try {
      await api.post(`/memberships/${m.id}/unfreeze`);
      toast.success("Абонемент разморожен");
      setUnfreezeOpen(false);
      membership.refetch();
    } catch {
      toast.error("Ошибка разморозки");
    } finally {
      setUnfreezeLoading(false);
    }
  }

  async function handleExtend() {
    if (!m) return;
    setExtendLoading(true);
    try {
      await api.post(`/memberships/${m.id}/extend`, {
        days: extendDays,
        bonus_amount: 0,
      });
      toast.success(
        `Абонемент продлён на ${extendDays} ${pluralize(extendDays, "день", "дня", "дней")}`
      );
      setExtendOpen(false);
      membership.refetch();
    } catch (e) {
      if (e instanceof ApiError && e.errorCode === "INSUFFICIENT_BALANCE")
        toast.error("Недостаточно средств на балансе");
      else toast.error("Ошибка продления");
    } finally {
      setExtendLoading(false);
    }
  }

  async function loadCancelPreview() {
    if (!m) return;
    setCancelPreviewLoading(true);
    try {
      const preview = await api.get<MembershipCancelPreviewOut>(
        `/memberships/${m.id}/cancel-preview`
      );
      setCancelPreview(preview);
      setCancelOpen(true);
    } catch {
      toast.error("Ошибка загрузки данных отмены");
    } finally {
      setCancelPreviewLoading(false);
    }
  }

  async function handleCancel() {
    if (!m) return;
    setCancelLoading(true);
    try {
      await api.post(`/memberships/${m.id}/cancel`);
      toast.success("Абонемент отменён, средства возвращены");
      setCancelOpen(false);
      membership.refetch();
    } catch {
      toast.error("Ошибка отмены");
    } finally {
      setCancelLoading(false);
    }
  }

  /* --- loading --- */

  if (membership.loading) {
    return (
      <div className="p-4 md:p-6 max-w-lg mx-auto space-y-4">
        <Skeleton className="h-56 rounded-xl" />
        <div className="grid grid-cols-2 gap-2">
          <Skeleton className="h-10 rounded-lg" />
          <Skeleton className="h-10 rounded-lg" />
        </div>
      </div>
    );
  }

  /* --- empty --- */

  if (!m) {
    return (
      <div className="p-4 md:p-6 max-w-lg mx-auto">
        <EmptyState
          icon={CreditCard}
          title="У вас нет абонемента"
          description="Выберите подходящий тариф для доступа к залу и занятиям"
          cta={{ label: "Выбрать абонемент", href: "/membership/plans" }}
          className="py-20"
        />
      </div>
    );
  }

  /* --- render --- */

  const status = STATUS_MAP[m.status] ?? STATUS_MAP.expired;
  const remaining = daysRemaining(m.current_period_end);
  const total = daysTotal(m.current_period_start, m.current_period_end);
  const periodProgress = Math.round(((m.current_period - 1) / m.period_count) * 100);
  const daysProgress = total > 0 ? Math.round(((total - remaining) / total) * 100) : 100;
  const discount = discountPercent(m.discount_multiplier);

  return (
    <div className="p-4 md:p-6 max-w-lg mx-auto space-y-4">
      {/* ── Card ───────────────────────────────────────────── */}
      <Card className="overflow-hidden">
        {/* Header accent */}
        <div
          className={cn(
            "px-5 py-4 flex items-start justify-between",
            m.status === "active" && "bg-gradient-to-r from-emerald-500/5 to-transparent",
            m.status === "frozen" && "bg-gradient-to-r from-sky-500/5 to-transparent"
          )}
        >
          <div>
            <h2 className="font-semibold">{m.level_name ?? "Абонемент"}</h2>
            {m.window_name && (
              <p className="text-sm text-muted-foreground mt-0.5">{m.window_name}</p>
            )}
          </div>
          <Badge variant="outline" className={cn("border-0 gap-1.5 shrink-0", status.color)}>
            <span className={cn("size-1.5 rounded-full", status.dot)} />
            {status.label}
          </Badge>
        </div>

        <CardContent className="px-5 pb-5 pt-2 space-y-5">
          {/* Frozen banner */}
          {m.status === "frozen" && (
            <div className="flex items-center gap-2 rounded-lg bg-sky-50 dark:bg-sky-950/30 p-3 text-sm text-sky-700 dark:text-sky-400">
              <Snowflake className="size-4 shrink-0" />
              <span>Абонемент заморожен · использовано заморозок: {m.freeze_count}</span>
            </div>
          )}

          {/* Dates */}
          <div className="flex items-center justify-between text-sm">
            <div>
              <p className="text-xs text-muted-foreground mb-0.5">Начало</p>
              <p className="font-medium tabular-nums">{formatDateShort(m.start_date)}</p>
            </div>
            <ArrowRight className="size-4 text-muted-foreground/40" />
            <div className="text-right">
              <p className="text-xs text-muted-foreground mb-0.5">Конец периода</p>
              <p className="font-medium tabular-nums">{formatDateShort(m.current_period_end)}</p>
            </div>
          </div>

          {/* Period progress */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">
                Период {m.current_period} из {m.period_count}
              </span>
              <span className="text-muted-foreground tabular-nums">{periodProgress}%</span>
            </div>
            <Progress value={periodProgress} className="h-1.5" />
          </div>

          {/* Days remaining */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">Осталось в периоде</span>
              <span
                className={cn(
                  "font-medium tabular-nums",
                  remaining <= 3 && "text-red-600 dark:text-red-400",
                  remaining > 3 && remaining <= 7 && "text-amber-600 dark:text-amber-400"
                )}
              >
                {remaining} {pluralize(remaining, "день", "дня", "дней")}
              </span>
            </div>
            <Progress
              value={daysProgress}
              className={cn(
                "h-1.5",
                remaining <= 3 && "[&>div]:bg-red-500",
                remaining > 3 && remaining <= 7 && "[&>div]:bg-amber-500"
              )}
            />
          </div>

          {/* Collapsible details */}
          <Collapsible open={detailsOpen} onOpenChange={setDetailsOpen}>
            <CollapsibleTrigger className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors">
              <ChevronDown
                className={cn("size-3 transition-transform", detailsOpen && "rotate-180")}
              />
              Детали оплаты
            </CollapsibleTrigger>
            <CollapsibleContent>
              <div className="mt-3 space-y-2 text-sm rounded-lg bg-muted/50 p-3">
                <Row label="Оплачено" value={<MoneyDisplay amount={m.money_paid} />} />
                <Row label="Бонусами" value={formatBonuses(m.bonus_paid)} />
                <Row label="Итого цена" value={<MoneyDisplay amount={m.total_price} />} />
                {discount > 0 && <Row label="Скидка" value={`${discount}%`} />}
                {m.reserve > 0 && (
                  <Row label="Резерв" value={<MoneyDisplay amount={m.reserve} />} />
                )}
                {m.discount_debt > 0 && (
                  <Row label="Долг по скидке" value={<MoneyDisplay amount={m.discount_debt} />} />
                )}
              </div>
            </CollapsibleContent>
          </Collapsible>
        </CardContent>
      </Card>

      {/* ── Actions ────────────────────────────────────────── */}

      {m.status === "active" && (
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="outline"
              className="gap-1.5"
              onClick={() => setFreezeOpen(true)}
            >
              <Snowflake className="size-4" />
              Заморозить
            </Button>
            <Button
              variant="outline"
              className="gap-1.5"
              onClick={() => setExtendOpen(true)}
            >
              <CalendarPlus className="size-4" />
              Продлить
            </Button>
          </div>
          <CancelButton loading={cancelPreviewLoading} onClick={loadCancelPreview} />
        </div>
      )}

      {m.status === "frozen" && (
        <div className="space-y-2">
          <Button
            variant="outline"
            className="w-full"
            onClick={() => setUnfreezeOpen(true)}
          >
            Разморозить досрочно
          </Button>
          <CancelButton loading={cancelPreviewLoading} onClick={loadCancelPreview} />
        </div>
      )}

      {(m.status === "expired" || m.status === "cancelled") && (
        <Button className="w-full" asChild>
          <Link href="/membership/plans">
            Оформить новый абонемент
            <ArrowRight className="size-4 ml-1" />
          </Link>
        </Button>
      )}

      {/* ── Dialogs ────────────────────────────────────────── */}

      {/* Freeze */}
      <Dialog open={freezeOpen} onOpenChange={setFreezeOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Заморозить абонемент</DialogTitle>
            <DialogDescription>
              Доступ в зал будет приостановлен, дата окончания сдвинется.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Количество дней</Label>
              <Input
                type="number"
                min={1}
                max={90}
                value={freezeDays}
                onChange={(e) =>
                  setFreezeDays(Math.max(1, parseInt(e.target.value) || 1))
                }
              />
              <p className="text-xs text-muted-foreground">
                Использовано заморозок: {m.freeze_count}
              </p>
            </div>
            <Button className="w-full" onClick={handleFreeze} disabled={freezeLoading}>
              {freezeLoading ? (
                <Loader2 className="size-4 animate-spin mr-1.5" />
              ) : (
                <Snowflake className="size-4 mr-1.5" />
              )}
              Заморозить на {freezeDays}{" "}
              {pluralize(freezeDays, "день", "дня", "дней")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Extend */}
      <Dialog open={extendOpen} onOpenChange={setExtendOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Продлить абонемент</DialogTitle>
            <DialogDescription>
              Стоимость будет списана с баланса.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Количество дней</Label>
              <Input
                type="number"
                min={1}
                max={365}
                value={extendDays}
                onChange={(e) =>
                  setExtendDays(Math.max(1, Math.min(365, parseInt(e.target.value) || 1)))
                }
              />
            </div>
            <Button className="w-full" onClick={handleExtend} disabled={extendLoading}>
              {extendLoading && <Loader2 className="size-4 animate-spin mr-1.5" />}
              Продлить на {extendDays}{" "}
              {pluralize(extendDays, "день", "дня", "дней")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Unfreeze */}
      <ConfirmDialog
        open={unfreezeOpen}
        onOpenChange={setUnfreezeOpen}
        title="Разморозить абонемент?"
        description="Неиспользованные дни заморозки не сохраняются."
        confirmText={unfreezeLoading ? "Размораживаем…" : "Разморозить"}
        onConfirm={handleUnfreeze}
      />

      {/* Cancel preview */}
      {cancelPreview && (
        <ConfirmDialog
          open={cancelOpen}
          onOpenChange={setCancelOpen}
          title="Отменить абонемент?"
          description={
            `Использовано периодов: ${cancelPreview.periods_used} из ${cancelPreview.periods_total}.\n` +
            `Удержание: ${formatMoney(cancelPreview.retention_amount)}.\n` +
            `Возврат на баланс: ${formatMoney(cancelPreview.refund_to_balance)}` +
            (cancelPreview.refund_to_bonuses > 0
              ? ` + ${formatBonuses(cancelPreview.refund_to_bonuses)}`
              : "") +
            "."
          }
          variant="destructive"
          confirmText={cancelLoading ? "Отмена…" : "Подтвердить отмену"}
          onConfirm={handleCancel}
          delay={5}
        />
      )}

      <ChatEntryButton context="Я на странице абонемента. Помоги с заморозкой, продлением или выбором тарифа." />
    </div>
  );
}

/* ── Small helpers ──────────────────────────────────────────────────────── */

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between items-center">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium tabular-nums">{value}</span>
    </div>
  );
}

function CancelButton({ loading, onClick }: { loading: boolean; onClick: () => void }) {
  return (
    <Button
      variant="ghost"
      className="w-full text-destructive hover:text-destructive"
      disabled={loading}
      onClick={onClick}
    >
      {loading ? (
        <Loader2 className="size-4 animate-spin mr-1.5" />
      ) : (
        <X className="size-4 mr-1.5" />
      )}
      Отменить абонемент
    </Button>
  );
}