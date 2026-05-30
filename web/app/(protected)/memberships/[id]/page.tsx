"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Snowflake,
  Sun,
  CalendarPlus,
  XCircle,
  ChevronDown,
  Clock,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { MoneyDisplay } from "@/components/money-display";
import { SkeletonCard } from "@/components/skeletons";
import { EmptyState } from "@/components/empty-state";
import { useAuth } from "@/components/auth-guard";
import { api, ApiError } from "@/lib/api-client";
import { useApiData } from "@/hooks/use-api-data";
import {
  formatDate,
  formatMoney,
  formatBonuses,
  pluralize,
} from "@/lib/format";
import { getErrorMessage } from "@/lib/error-messages";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import type {
  MembershipOut,
  MembershipCancelPreviewOut,
  MembershipStatus,
} from "@/lib/types";

// ── Hook ──────────────────────────────────────────────────────────────────

// ── Helpers ───────────────────────────────────────────────────────────────

const STATUS_LABELS: Record<MembershipStatus, string> = {
  active: "Активен",
  frozen: "Заморожен",
  expired: "Истёк",
  cancelled: "Отменён",
};

const STATUS_COLORS: Record<MembershipStatus, string> = {
  active:
    "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
  frozen:
    "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  expired: "bg-muted text-muted-foreground",
  cancelled:
    "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
};

function daysRemaining(endDate: string): number {
  return Math.max(
    0,
    Math.ceil((new Date(endDate).getTime() - Date.now()) / 86400000)
  );
}

/** Короткая дата без года если тот же год */
function shortDate(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const sameYear = d.getFullYear() === now.getFullYear();
  return d.toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "short",
    ...(sameYear ? {} : { year: "numeric" }),
  });
}

// ── Info Row ──────────────────────────────────────────────────────────────

function InfoRow({
  label,
  children,
  muted = false,
}: {
  label: string;
  children: React.ReactNode;
  muted?: boolean;
}) {
  return (
    <div className="flex items-center justify-between py-2">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span
        className={cn(
          "text-sm tabular-nums",
          muted ? "text-muted-foreground" : "font-medium"
        )}
      >
        {children}
      </span>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────

export default function MembershipDetailPage() {
  useAuth();
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const id = params.id;

  const {
    data: membership,
    loading,
    error,
    refetch,
  } = useApiData<MembershipOut>(() => api.get(`/memberships/${id}`), [id]);

  // ── Freeze ───────────────────────────────────────────────────────────
  const [freezeOpen, setFreezeOpen] = useState(false);
  const [freezeDays, setFreezeDays] = useState(7);
  const [freezeLoading, setFreezeLoading] = useState(false);

  async function handleFreeze() {
    setFreezeLoading(true);
    try {
      await api.post(`/memberships/${id}/freeze`, { days: freezeDays });
      toast.success("Абонемент заморожен");
      setFreezeOpen(false);
      refetch();
    } catch (e) {
      toast.error(
        e instanceof ApiError
          ? getErrorMessage(e.errorCode)
          : "Ошибка заморозки"
      );
    } finally {
      setFreezeLoading(false);
    }
  }

  // ── Unfreeze ─────────────────────────────────────────────────────────
  const [unfreezeOpen, setUnfreezeOpen] = useState(false);
  const [unfreezeLoading, setUnfreezeLoading] = useState(false);

  async function handleUnfreeze() {
    setUnfreezeLoading(true);
    try {
      await api.post(`/memberships/${id}/unfreeze`);
      toast.success("Абонемент разморожен");
      setUnfreezeOpen(false);
      refetch();
    } catch (e) {
      toast.error(
        e instanceof ApiError
          ? getErrorMessage(e.errorCode)
          : "Ошибка разморозки"
      );
    } finally {
      setUnfreezeLoading(false);
    }
  }

  // ── Extend ───────────────────────────────────────────────────────────
  const [extendOpen, setExtendOpen] = useState(false);
  const [extendDays, setExtendDays] = useState(1);
  const [extendBonus, setExtendBonus] = useState(0);
  const [extendLoading, setExtendLoading] = useState(false);

  async function handleExtend() {
    setExtendLoading(true);
    try {
      await api.post(`/memberships/${id}/extend`, {
        days: extendDays,
        ...(extendBonus > 0 ? { bonus_amount: extendBonus } : {}),
      });
      toast.success("Абонемент продлён");
      setExtendOpen(false);
      refetch();
    } catch (e) {
      toast.error(
        e instanceof ApiError
          ? getErrorMessage(e.errorCode)
          : "Ошибка продления"
      );
    } finally {
      setExtendLoading(false);
    }
  }

  // ── Cancel ───────────────────────────────────────────────────────────
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelPreview, setCancelPreview] =
    useState<MembershipCancelPreviewOut | null>(null);
  const [cancelPreviewLoading, setCancelPreviewLoading] = useState(false);
  const [cancelLoading, setCancelLoading] = useState(false);

  async function openCancelDialog() {
    setCancelPreviewLoading(true);
    setCancelOpen(true);
    try {
      const preview = await api.get<MembershipCancelPreviewOut>(
        `/memberships/${id}/cancel-preview`
      );
      setCancelPreview(preview);
    } catch (e) {
      toast.error(
        e instanceof ApiError
          ? getErrorMessage(e.errorCode)
          : "Ошибка загрузки"
      );
      setCancelOpen(false);
    } finally {
      setCancelPreviewLoading(false);
    }
  }

  async function handleCancel() {
    setCancelLoading(true);
    try {
      await api.post(`/memberships/${id}/cancel`);
      toast.success("Абонемент отменён");
      setCancelOpen(false);
      setCancelPreview(null);
      refetch();
    } catch (e) {
      toast.error(
        e instanceof ApiError ? getErrorMessage(e.errorCode) : "Ошибка отмены"
      );
    } finally {
      setCancelLoading(false);
    }
  }

  // ── Collapsible ──────────────────────────────────────────────────────
  const [detailsOpen, setDetailsOpen] = useState(false);

  // ── Render ───────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl p-4 md:p-6 flex flex-col gap-6">
        <SkeletonCard />
      </div>
    );
  }

  if (error || !membership) {
    return (
      <div className="mx-auto max-w-2xl p-4 md:p-6 flex flex-col gap-6">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => router.push("/memberships")}
        >
          <ArrowLeft className="size-4 mr-1" /> Назад
        </Button>
        <EmptyState
          icon={XCircle}
          title="Абонемент не найден"
          description={
            error ? getErrorMessage(error) : "Не удалось загрузить данные"
          }
        />
      </div>
    );
  }

  const m = membership;
  const days = daysRemaining(m.end_date);
  const isActive = m.status === "active";
  const isFrozen = m.status === "frozen";
  const canCancel = isActive || isFrozen;
  const hasActions = isActive || isFrozen;

  // Оплата бонусами — показывать только если есть
  const hasBonusPaid = m.bonus_paid > 0;
  // Если деньгами === стоимость, не дублируем
  const showMoneyPaid = m.money_paid !== m.total_price || hasBonusPaid;

  return (
    <div className="mx-auto max-w-2xl p-4 md:p-6 flex flex-col gap-4">
      {/* Back */}
      <Button
        variant="ghost"
        size="sm"
        className="self-start -ml-2"
        onClick={() => router.push("/memberships")}
      >
        <ArrowLeft className="size-4 mr-1" /> Абонементы
      </Button>

      {/* ── Header Card ───────────────────────────────────────────────────── */}
      <Card>
        <CardContent className="pt-5 pb-5">
          {/* Title + Badge */}
          <div className="flex items-start justify-between gap-3 mb-4">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold leading-tight">
                {m.level_name ?? "Абонемент"}
              </h2>
              {(m.window_name || m.duration_name) && (
                <p className="text-sm text-muted-foreground mt-0.5">
                  {[m.window_name, m.duration_name]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              )}
            </div>
            <Badge
              variant="secondary"
              className={cn(
                "text-xs shrink-0 mt-0.5",
                STATUS_COLORS[m.status]
              )}
            >
              {STATUS_LABELS[m.status]}
            </Badge>
          </div>

          {/* Key metrics — крупно */}
          {(isActive || isFrozen) && (
            <div className="flex items-center gap-2 rounded-lg bg-muted/50 px-3 py-2.5 mb-4">
              <Clock className="size-4 text-muted-foreground shrink-0" />
              <span className="text-sm">
                <span className="font-semibold">
                  {days} {pluralize(days, "день", "дня", "дней")}
                </span>
                <span className="text-muted-foreground"> осталось</span>
              </span>
              <span className="text-muted-foreground mx-1">·</span>
              <span className="text-sm text-muted-foreground">
                период {m.current_period}/{m.period_count}
              </span>
            </div>
          )}

          {/* Dates + Money — компактно */}
          <div className="space-y-0 divide-y">
            <InfoRow label="Действует">
              {shortDate(m.start_date)} — {shortDate(m.end_date)}
            </InfoRow>
            <InfoRow label="Текущий период">
              {shortDate(m.current_period_start)} —{" "}
              {shortDate(m.current_period_end)}
            </InfoRow>
            <InfoRow label="Стоимость">
              <MoneyDisplay amount={m.total_price} />
            </InfoRow>
            {showMoneyPaid && (
              <InfoRow label="Оплачено деньгами">
                <MoneyDisplay amount={m.money_paid} />
              </InfoRow>
            )}
            {hasBonusPaid && (
              <InfoRow label="Оплачено бонусами">
                {formatBonuses(m.bonus_paid)}
              </InfoRow>
            )}
          </div>

          {/* Подробности — скрытый блок */}
          <Collapsible open={detailsOpen} onOpenChange={setDetailsOpen}>
            <CollapsibleTrigger asChild>
              <button className="flex items-center gap-1 mt-3 text-xs text-muted-foreground hover:text-foreground transition-colors">
                Подробности
                <ChevronDown
                  className={cn(
                    "size-3 transition-transform",
                    detailsOpen && "rotate-180"
                  )}
                />
              </button>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <div className="space-y-0 divide-y mt-2 pt-2 border-t">
                <InfoRow label="Создан" muted>
                  {shortDate(m.created_at)}
                </InfoRow>
                <InfoRow label="Дней в периоде" muted>
                  {m.period_days}
                </InfoRow>
                <InfoRow label="Цена за период" muted>
                  <MoneyDisplay amount={m.base_price_per_period} />
                </InfoRow>
                <InfoRow label="Резерв" muted>
                  <MoneyDisplay amount={m.reserve} />
                </InfoRow>
                {m.discount_debt > 0 && (
                  <InfoRow label="Долг по скидке" muted>
                    <MoneyDisplay amount={m.discount_debt} />
                  </InfoRow>
                )}
                <InfoRow label="Заморозок" muted>
                  {m.freeze_count}
                </InfoRow>
              </div>
            </CollapsibleContent>
          </Collapsible>
        </CardContent>
      </Card>

      {/* ── Actions ───────────────────────────────────────────────────────── */}
      {hasActions && (
        <div className="flex flex-wrap gap-2">
          {isActive && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setFreezeOpen(true)}
            >
              <Snowflake className="size-4 mr-1" /> Заморозить
            </Button>
          )}
          {isFrozen && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setUnfreezeOpen(true)}
            >
              <Sun className="size-4 mr-1" /> Разморозить
            </Button>
          )}
          {isActive && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setExtendOpen(true)}
            >
              <CalendarPlus className="size-4 mr-1" /> Продлить
            </Button>
          )}
          {canCancel && (
            <Button
              variant="destructive"
              size="sm"
              onClick={openCancelDialog}
            >
              <XCircle className="size-4 mr-1" /> Отменить
            </Button>
          )}
        </div>
      )}

      {/* ── Freeze Dialog ─────────────────────────────────────────────────── */}
      <Dialog open={freezeOpen} onOpenChange={setFreezeOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Заморозить абонемент</DialogTitle>
            <DialogDescription>
              Укажите количество дней заморозки (от 7 до 30)
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="freeze-days">Дней</Label>
            <Input
              id="freeze-days"
              type="number"
              min={7}
              max={30}
              value={freezeDays}
              onChange={(e) => setFreezeDays(Number(e.target.value))}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFreezeOpen(false)}>
              Отмена
            </Button>
            <Button
              onClick={handleFreeze}
              disabled={
                freezeLoading || freezeDays < 7 || freezeDays > 30
              }
            >
              {freezeLoading ? "Заморозка..." : "Заморозить"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Unfreeze Confirm ──────────────────────────────────────────────── */}
      <ConfirmDialog
        open={unfreezeOpen}
        onOpenChange={setUnfreezeOpen}
        title="Разморозить абонемент?"
        description="Абонемент будет возобновлён, оставшиеся дни заморозки сгорят."
        confirmText={unfreezeLoading ? "Разморозка..." : "Разморозить"}
        onConfirm={handleUnfreeze}
      />

      {/* ── Extend Dialog ─────────────────────────────────────────────────── */}
      <Dialog open={extendOpen} onOpenChange={setExtendOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Продлить абонемент</DialogTitle>
            <DialogDescription>
              Укажите количество дней продления и (опционально) бонусную
              оплату
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="extend-days">Дней</Label>
              <Input
                id="extend-days"
                type="number"
                min={1}
                value={extendDays}
                onChange={(e) => setExtendDays(Number(e.target.value))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="extend-bonus">Бонусы (необязательно)</Label>
              <Input
                id="extend-bonus"
                type="number"
                min={0}
                value={extendBonus}
                onChange={(e) => setExtendBonus(Number(e.target.value))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setExtendOpen(false)}>
              Отмена
            </Button>
            <Button
              onClick={handleExtend}
              disabled={extendLoading || extendDays < 1}
            >
              {extendLoading ? "Продление..." : "Продлить"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Cancel Dialog ─────────────────────────────────────────────────── */}
      <Dialog
        open={cancelOpen}
        onOpenChange={(open) => {
          setCancelOpen(open);
          if (!open) setCancelPreview(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Отмена абонемента</DialogTitle>
            <DialogDescription>
              {cancelPreviewLoading
                ? "Загрузка предварительного расчёта..."
                : "Ознакомьтесь с расчётом возврата перед подтверждением"}
            </DialogDescription>
          </DialogHeader>

          {cancelPreview && (
            <div className="space-y-2 rounded-md border p-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  Использовано периодов
                </span>
                <span className="font-medium tabular-nums">
                  {cancelPreview.periods_used} из{" "}
                  {cancelPreview.periods_total}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  Остаток резерва
                </span>
                <span className="font-medium tabular-nums">
                  {formatMoney(cancelPreview.reserve_remaining)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Удержание</span>
                <span className="font-medium tabular-nums">
                  {formatMoney(cancelPreview.retention_amount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  Возврат на баланс
                </span>
                <span className="font-medium tabular-nums">
                  {formatMoney(cancelPreview.refund_to_balance)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">
                  Возврат бонусами
                </span>
                <span className="font-medium tabular-nums">
                  {formatBonuses(cancelPreview.refund_to_bonuses)}
                </span>
              </div>
              <div className="flex justify-between border-t pt-2">
                <span className="font-medium">Итого возврат</span>
                <span className="font-semibold tabular-nums">
                  {formatMoney(cancelPreview.refund_amount)}
                </span>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelOpen(false)}>
              Отмена
            </Button>
            <Button
              variant="destructive"
              onClick={handleCancel}
              disabled={
                cancelLoading || cancelPreviewLoading || !cancelPreview
              }
            >
              {cancelLoading ? "Отмена..." : "Подтвердить отмену"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}