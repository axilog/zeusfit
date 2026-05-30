"use client";

import { useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import {
  Dumbbell,
  Plus,
  Calendar,
  X,
  ChevronDown,
  Loader2,
  Package,
  Clock,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { EmptyState } from "@/components/empty-state";
import { MoneyDisplay } from "@/components/money-display";
import { CountdownBadge } from "@/components/countdown-badge";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { PurchaseConfirmDialog } from "@/components/purchase-confirm-dialog";
import { SkeletonCard } from "@/components/skeletons";
import { useAuth } from "@/components/auth-guard";
import { api, ApiError } from "@/lib/api-client";
import { useApiData } from "@/hooks/use-api-data";
import {
  formatDate,
  formatDateShort,
  formatTime,
  formatMoney,
  pluralize,
} from "@/lib/format";
import { getErrorMessage } from "@/lib/error-messages";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import type {
  PTPackageOut,
  PTSessionOut,
  PaginatedResponse,
  TrainerPublicOut,
  BalanceOut,
} from "@/lib/types";

// ── Hook ──────────────────────────────────────────────────────────────────

// ── Status maps ──────────────────────────────────────────────────────────

const SESSION_STATUS_LABELS: Record<string, string> = {
  scheduled: "Запланирована",
  completed: "Проведена",
  no_show: "Не явился",
  cancelled: "Отменена",
  late_cancel: "Поздняя отмена",
  excused: "Уважительная",
};

const SESSION_STATUS_COLORS: Record<string, string> = {
  scheduled: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  completed: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
  no_show: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
  cancelled: "bg-muted text-muted-foreground",
  late_cancel: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300",
  excused: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300",
};

const PT_SIZES = [
  { size: 1, label: "1 сессия" },
  { size: 5, label: "5 сессий" },
  { size: 10, label: "10 сессий" },
];

// ── Helpers ──────────────────────────────────────────────────────────────

function daysRemaining(date: string): number {
  return Math.max(0, Math.ceil((new Date(date).getTime() - Date.now()) / (1000 * 60 * 60 * 24)));
}

// ── Page ──────────────────────────────────────────────────────────────────

export default function TrainingPage() {
  const { role } = useAuth();
  const router = useRouter();
  const isStaff = role === "admin" || role === "superadmin";
  useEffect(() => { if (isStaff) router.replace("/dashboard"); }, [isStaff, router]);

  const searchParams = useSearchParams();
  const preselectedTrainer = searchParams.get("trainer_id");

  const { data: packages, loading: packagesLoading, refetch: refetchPackages } =
    useApiData<PTPackageOut[]>(() => api.get("/personal-training/packages/my"), []);
  const { data: sessionsData, loading: sessionsLoading, refetch: refetchSessions } =
    useApiData<PaginatedResponse<PTSessionOut>>(() => api.paginated("/personal-training/sessions/my", 1, 100), []);
  const { data: trainers } =
    useApiData<TrainerPublicOut[]>(() => api.get("/trainers"), []);
  const { data: balance } =
    useApiData<BalanceOut>(() => api.get("/balance/my"), []);

  const sessions = sessionsData?.items ?? [];
  const scheduled = sessions.filter((s) => s.status === "scheduled");
  const past = sessions.filter((s) => s.status !== "scheduled");

  const [pastOpen, setPastOpen] = useState(false);
  const [purchaseOpen, setPurchaseOpen] = useState(false);
  const [purchaseSize, setPurchaseSize] = useState(5);
  const [purchaseLoading, setPurchaseLoading] = useState(false);
  const [purchaseError, setPurchaseError] = useState<string | null>(null);

  const [sessionOpen, setSessionOpen] = useState(false);
  const [sessionForm, setSessionForm] = useState({
    package_id: "",
    trainer_id: preselectedTrainer ?? "",
    date: "",
    time: "",
  });
  const [sessionLoading, setSessionLoading] = useState(false);

  const [cancelId, setCancelId] = useState<string | null>(null);

  const activePackages = (packages ?? []).filter((p) => p.is_active);

  // Auto-select package if only one
  useEffect(() => {
    if (activePackages.length === 1 && !sessionForm.package_id) {
      setSessionForm((f) => ({ ...f, package_id: activePackages[0].id }));
    }
  }, [activePackages, sessionForm.package_id]);

  async function handlePurchase(bonusAmount: number) {
    setPurchaseLoading(true);
    setPurchaseError(null);
    try {
      await api.post("/personal-training/packages/purchase", {
        size: purchaseSize,
        bonus_amount: bonusAmount,
      });
      toast.success("Пакет ПТ куплен");
      setPurchaseOpen(false);
      refetchPackages();
    } catch (e) {
      if (e instanceof ApiError) {
        setPurchaseError(e.errorCode);
        toast.error(getErrorMessage(e.errorCode));
      }
    } finally {
      setPurchaseLoading(false);
    }
  }

  async function handleBookSession() {
    if (!sessionForm.package_id || !sessionForm.trainer_id || !sessionForm.date || !sessionForm.time) {
      toast.error("Заполните все поля");
      return;
    }
    setSessionLoading(true);
    try {
      const startTime = new Date(`${sessionForm.date}T${sessionForm.time}`);
      const endTime = new Date(startTime.getTime() + 60 * 60 * 1000);
      await api.post<PTSessionOut>("/personal-training/sessions", {
        package_id: sessionForm.package_id,
        trainer_id: sessionForm.trainer_id,
        start_time: startTime.toISOString(),
        end_time: endTime.toISOString(),
      });
      toast.success("Сессия запланирована");
      setSessionOpen(false);
      setSessionForm({ package_id: "", trainer_id: preselectedTrainer ?? "", date: "", time: "" });
      refetchSessions();
      refetchPackages();
    } catch (e) {
      if (e instanceof ApiError) toast.error(getErrorMessage(e.errorCode));
    } finally {
      setSessionLoading(false);
    }
  }

  async function handleCancelSession() {
    if (!cancelId) return;
    try {
      await api.delete(`/personal-training/sessions/${cancelId}`);
      toast.success("Сессия отменена");
      setCancelId(null);
      refetchSessions();
      refetchPackages();
    } catch (e) {
      if (e instanceof ApiError) toast.error(getErrorMessage(e.errorCode));
    }
  }

  // Price estimation (simplified — real price from settings)
  const estimatedPrice = purchaseSize * 2500;

  return (
    <div className="mx-auto max-w-4xl p-4 md:p-6 flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">Тренировки</h1>
      </div>

      {/* ── Packages ─────────────────────────────────────────────────── */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-medium text-muted-foreground">Мои пакеты</h2>
          <Button size="sm" variant="outline" onClick={() => setPurchaseOpen(true)}>
            <Plus data-icon="inline-start" />
            Купить пакет
          </Button>
        </div>

        {packagesLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <SkeletonCard />
            <SkeletonCard />
          </div>
        ) : !packages?.length ? (
          <EmptyState
            icon={Package}
            title="Нет пакетов ПТ"
            description="Купите пакет персональных тренировок"
            cta={{ label: "Купить пакет", href: "#" }}
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {packages.map((pkg) => (
              <Card key={pkg.id} className={cn(!pkg.is_active && "opacity-60")}>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base">
                      {pkg.total_sessions} {pluralize(pkg.total_sessions, "сессия", "сессии", "сессий")}
                    </CardTitle>
                    <Badge variant={pkg.is_active ? "default" : "secondary"}>
                      {pkg.is_active ? "Активен" : "Истёк"}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="flex flex-col gap-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Осталось</span>
                    <span className="font-medium tabular-nums">
                      {pkg.remaining_sessions} из {pkg.total_sessions}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Действует до</span>
                    <span className="tabular-nums">{formatDateShort(pkg.expires_at)}</span>
                  </div>
                  {pkg.is_active && daysRemaining(pkg.expires_at) <= 7 && (
                    <CountdownBadge
                      deadline={new Date(pkg.expires_at)}
                      label="Истекает"
                    />
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      <Separator />

      {/* ── Sessions ─────────────────────────────────────────────────── */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-medium text-muted-foreground">Мои сессии</h2>
          <Button size="sm" onClick={() => setSessionOpen(true)}>
            <Calendar data-icon="inline-start" />
            Записаться
          </Button>
        </div>

        {sessionsLoading ? (
          <div className="flex flex-col gap-3">
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </div>
        ) : !sessions.length ? (
          <EmptyState
            icon={Dumbbell}
            title="Нет сессий"
            description="Запишитесь на персональную тренировку"
          />
        ) : (
          <div className="flex flex-col gap-4">
            {/* Scheduled */}
            {scheduled.length > 0 && (
              <div className="flex flex-col gap-2">
                <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Запланированные
                </h3>
                {scheduled.map((session) => (
                  <Card key={session.id}>
                    <CardContent className="flex items-center justify-between py-3 px-4">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-sm font-medium">
                          {formatDateShort(session.start_time)}, {formatTime(session.start_time)}–{formatTime(session.end_time)}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {session.trainer_name ?? "Тренер"}
                        </span>
                        <CountdownBadge
                          deadline={new Date(session.start_time)}
                          label="Начало"
                          className="mt-1"
                        />
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-destructive"
                        onClick={() => setCancelId(session.id)}
                      >
                        <X data-icon="inline-start" />
                        Отменить
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}

            {/* Past */}
            {past.length > 0 && (
              <Collapsible open={pastOpen} onOpenChange={setPastOpen}>
                <CollapsibleTrigger asChild>
                  <Button variant="ghost" size="sm" className="w-full justify-between">
                    Прошедшие ({past.length})
                    <ChevronDown className={cn("transition-transform", pastOpen && "rotate-180")} />
                  </Button>
                </CollapsibleTrigger>
                <CollapsibleContent className="flex flex-col gap-2 mt-2">
                  {past.map((session) => (
                    <Card key={session.id} className="opacity-70">
                      <CardContent className="flex items-center justify-between py-3 px-4">
                        <div className="flex flex-col gap-0.5">
                          <span className="text-sm">
                            {formatDateShort(session.start_time)}, {formatTime(session.start_time)}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {session.trainer_name ?? "Тренер"}
                          </span>
                        </div>
                        <Badge className={cn("text-xs", SESSION_STATUS_COLORS[session.status])}>
                          {SESSION_STATUS_LABELS[session.status] ?? session.status}
                        </Badge>
                      </CardContent>
                    </Card>
                  ))}
                </CollapsibleContent>
              </Collapsible>
            )}
          </div>
        )}
      </section>

      {/* ── Purchase Dialog ──────────────────────────────────────────── */}
      <Dialog open={purchaseOpen} onOpenChange={setPurchaseOpen}>
        <DialogContent className="max-w-[420px]">
          <DialogHeader>
            <DialogTitle>Купить пакет ПТ</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-3 gap-2">
              {PT_SIZES.map(({ size, label }) => (
                <button
                  key={size}
                  onClick={() => setPurchaseSize(size)}
                  className={cn(
                    "rounded-lg border p-3 text-center transition-colors",
                    purchaseSize === size
                      ? "border-primary bg-primary/5"
                      : "border-border hover:border-primary/50"
                  )}
                >
                  <div className="text-lg font-semibold tabular-nums">{size}</div>
                  <div className="text-xs text-muted-foreground">{label}</div>
                </button>
              ))}
            </div>
            <Button
              className="w-full"
              onClick={() => {
                setPurchaseOpen(false);
                setTimeout(() => setPurchaseOpen(false), 0);
                // Open PurchaseConfirmDialog instead
                setPurchaseOpen(false);
              }}
            >
              Далее
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Simplified: go to PurchaseConfirm after size selection */}
      <PurchaseConfirmDialog
        open={purchaseOpen && purchaseSize > 0}
        onOpenChange={setPurchaseOpen}
        title="Покупка пакета ПТ"
        summary={[
          {
            label: `Пакет ${purchaseSize} ${pluralize(purchaseSize, "сессия", "сессии", "сессий")}`,
            value: estimatedPrice,
          },
        ]}
        bonusBalance={balance?.bonus_balance ?? 0}
        onConfirm={handlePurchase}
        loading={purchaseLoading}
        error={purchaseError}
      />

      {/* ── Book Session Dialog ──────────────────────────────────────── */}
      <Dialog open={sessionOpen} onOpenChange={setSessionOpen}>
        <DialogContent className="max-w-[420px]">
          <DialogHeader>
            <DialogTitle>Записаться на сессию</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label>Пакет</Label>
              {activePackages.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Нет активных пакетов. Купите пакет.
                </p>
              ) : (
                <Select
                  value={sessionForm.package_id}
                  onValueChange={(v) => setSessionForm((f) => ({ ...f, package_id: v }))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Выберите пакет" />
                  </SelectTrigger>
                  <SelectContent>
                    {activePackages.map((pkg) => (
                      <SelectItem key={pkg.id} value={pkg.id}>
                        {pkg.total_sessions} сессий — осталось {pkg.remaining_sessions} (до {formatDateShort(pkg.expires_at)})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <Label>Тренер</Label>
              <Select
                value={sessionForm.trainer_id}
                onValueChange={(v) => setSessionForm((f) => ({ ...f, trainer_id: v }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Выберите тренера" />
                </SelectTrigger>
                <SelectContent>
                  {(trainers ?? []).map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.first_name} {t.last_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-2">
                <Label>Дата</Label>
                <Input
                  type="date"
                  value={sessionForm.date}
                  min={new Date().toISOString().split("T")[0]}
                  onChange={(e) => setSessionForm((f) => ({ ...f, date: e.target.value }))}
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label>Время</Label>
                <Input
                  type="time"
                  value={sessionForm.time}
                  onChange={(e) => setSessionForm((f) => ({ ...f, time: e.target.value }))}
                />
              </div>
            </div>

            <Button
              onClick={handleBookSession}
              disabled={sessionLoading || activePackages.length === 0}
              className="w-full"
            >
              {sessionLoading ? (
                <>
                  <Loader2 className="animate-spin" data-icon="inline-start" />
                  Запись...
                </>
              ) : (
                "Записаться"
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Cancel Confirm ───────────────────────────────────────────── */}
      <ConfirmDialog
        open={!!cancelId}
        onOpenChange={(open) => !open && setCancelId(null)}
        title="Отменить сессию?"
        description="Поздняя отмена (менее чем за 4 часа) может привести к штрафу бонусных баллов."
        variant="standard"
        confirmText="Отменить сессию"
        onConfirm={handleCancelSession}
      />
    </div>
  );
}
