"use client";

import { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Calendar,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { PurchaseConfirmDialog } from "@/components/purchase-confirm-dialog";
import { EmptyState } from "@/components/empty-state";
import { MoneyDisplay } from "@/components/money-display";
import { useAuth } from "@/components/auth-guard";
import { useApiData } from "@/hooks/use-api-data";
import { api, ApiError } from "@/lib/api-client";
import { formatMoney, formatBonuses } from "@/lib/format";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import type { MembershipOut, BalanceOut } from "@/lib/types";

// ── Interfaces matching actual DB schema ──────────────────────────────────

interface LevelOut {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  group_access: boolean;
  sort_order: number;
  is_active: boolean;
}

interface WindowOut {
  id: string;
  name: string;
  slug: string;
  start_time: string | null;  // "09:00:00" or "09:00" from DB Time column
  end_time: string | null;    // "23:00:00" or "23:00"
  is_full_day: boolean;
  description?: string | null; // may be computed by API
  sort_order: number;
  is_active: boolean;
}

interface DurationOut {
  id: string;
  name: string;
  slug: string;
  period_count: number;
  discount_multiplier: string; // DB: Numeric(4,2), API may return as string "0.90"
  price_multiplier?: string;   // API docs call it this — same field
  sort_order: number;
  is_active: boolean;
}

interface BasePriceOut {
  id: string;
  level_id: string;
  window_id: string;
  level_name: string;
  window_name: string;
  price: number;
}

interface BonusSummaryOut {
  user_id: string;
  bonus_balance: number;
  streak_days: number;
  streak_multiplier: number;
}

// ── Steps ─────────────────────────────────────────────────────────────────

type Step = "level" | "window" | "duration" | "summary";

const STEP_META: { key: Step; label: string; num: number }[] = [
  { key: "level", label: "Уровень", num: 1 },
  { key: "window", label: "Время", num: 2 },
  { key: "duration", label: "Срок", num: 3 },
];

// ── Helpers ───────────────────────────────────────────────────────────────

function formatTime(t: string | null | undefined): string {
  if (!t) return "";
  // "09:00:00" → "09:00", "09:00" → "09:00"
  return t.slice(0, 5);
}

function getWindowTimeLabel(w: WindowOut): string | null {
  if (w.description) return w.description;
  if (w.is_full_day) return "Весь день";
  if (w.start_time && w.end_time) return `${formatTime(w.start_time)} – ${formatTime(w.end_time)}`;
  return null;
}

function getMultiplier(d: DurationOut): number {
  // API may call it discount_multiplier or price_multiplier
  const raw = d.discount_multiplier ?? d.price_multiplier ?? "1.00";
  return parseFloat(raw) || 1;
}

function calcPrice(basePrice: number, duration: DurationOut) {
  const multiplier = getMultiplier(duration);
  const withoutDiscount = basePrice * duration.period_count;
  const total = Math.round(withoutDiscount * multiplier);
  const discount = withoutDiscount - total;
  const perMonth = duration.period_count > 0 ? Math.round(total / duration.period_count) : total;
  return { total, withoutDiscount, discount, perMonth };
}

// ── Page ──────────────────────────────────────────────────────────────────

export default function MembershipPlansPage() {
  const router = useRouter();
  const { role } = useAuth();
  const searchParams = new URLSearchParams(typeof window !== "undefined" ? window.location.search : "");
  const targetUserId = searchParams.get("user_id");
  const isAdminMode = !!targetUserId && (role === "admin" || role === "superadmin");

  useEffect(() => {
    if ((role === "admin" || role === "superadmin" || role === "trainer") && !targetUserId) {
      router.replace("/dashboard");
    }
  }, [role, router, targetUserId]);

  /* ── Data ── */
  const levels = useApiData(() => api.get<LevelOut[]>("/membership-levels"));
  const windows = useApiData(() => api.get<WindowOut[]>("/time-windows"));
  const durations = useApiData(() => api.get<DurationOut[]>("/membership-durations"));
  const basePrices = useApiData(() => api.get<BasePriceOut[]>("/base-prices"));
  const balance = useApiData(() =>
    isAdminMode ? api.get<BalanceOut>(`/balance/${targetUserId}`) : api.get<BalanceOut>("/balance/my"),
  );
  const bonus = useApiData(() =>
    isAdminMode ? api.get<BonusSummaryOut>(`/bonuses/${targetUserId}`) : api.get<BonusSummaryOut>("/bonuses/my"),
  );
  const existing = useApiData(() =>
    isAdminMode ? api.get<MembershipOut | null>(`/memberships/user/${targetUserId}`) : api.get<MembershipOut | null>("/memberships/my"),
  );

  /* ── Configurator state ── */
  const [step, setStep] = useState<Step>("level");
  const [selectedLevelId, setSelectedLevelId] = useState<string | null>(null);
  const [selectedWindowId, setSelectedWindowId] = useState<string | null>(null);
  const [selectedDurationId, setSelectedDurationId] = useState<string | null>(null);

  /* ── Purchase ── */
  const [purchaseOpen, setPurchaseOpen] = useState(false);
  const [purchaseLoading, setPurchaseLoading] = useState(false);
  const [purchaseError, setPurchaseError] = useState<string | null>(null);
  const [purchasePayload, setPurchasePayload] = useState<{
    level_id: string;
    window_id: string;
    duration_id: string;
    title: string;
    price: number;
  } | null>(null);

  /* ── Derived ── */

  const activeLevels = useMemo(
    () => (levels.data ?? []).filter((l) => l.is_active).sort((a, b) => a.sort_order - b.sort_order),
    [levels.data]
  );

  // ✅ FIX: Show ALL active windows, don't filter by base_prices
  // If base_prices exist for this level, we can highlight which have pricing
  const activeWindows = useMemo(
    () => (windows.data ?? []).filter((w) => w.is_active).sort((a, b) => a.sort_order - b.sort_order),
    [windows.data]
  );

  // Set of window IDs that have a base price for the selected level
  const windowsWithPrice = useMemo(() => {
    if (!selectedLevelId || !basePrices.data) return new Set<string>();
    return new Set(
      basePrices.data.filter((bp) => bp.level_id === selectedLevelId).map((bp) => bp.window_id)
    );
  }, [selectedLevelId, basePrices.data]);

  const activeDurations = useMemo(
    () => (durations.data ?? []).filter((d) => d.is_active).sort((a, b) => a.sort_order - b.sort_order),
    [durations.data]
  );

  // Base price for selected level + window
  const selectedBasePrice = useMemo(() => {
    if (!selectedLevelId || !selectedWindowId || !basePrices.data) return null;
    return basePrices.data.find(
      (bp) => bp.level_id === selectedLevelId && bp.window_id === selectedWindowId
    )?.price ?? null;
  }, [selectedLevelId, selectedWindowId, basePrices.data]);

  // Full summary for selected combo
  const selectedSummary = useMemo(() => {
    if (!selectedLevelId || !selectedWindowId || !selectedDurationId) return null;
    if (selectedBasePrice == null) return null;

    const level = activeLevels.find((l) => l.id === selectedLevelId);
    const window = activeWindows.find((w) => w.id === selectedWindowId);
    const duration = activeDurations.find((d) => d.id === selectedDurationId);
    if (!level || !window || !duration) return null;

    return { level, window, duration, price: calcPrice(selectedBasePrice, duration) };
  }, [selectedLevelId, selectedWindowId, selectedDurationId, selectedBasePrice, activeLevels, activeWindows, activeDurations]);

  const hasExisting =
    existing.data != null &&
    (existing.data.status === "active" || existing.data.status === "frozen");

  /* ── Purchase handlers ── */

  function openConfiguratorPurchase() {
    if (!selectedSummary) return;
    setPurchasePayload({
      level_id: selectedLevelId!,
      window_id: selectedWindowId!,
      duration_id: selectedDurationId!,
      title: `${selectedSummary.level.name} · ${selectedSummary.window.name} · ${selectedSummary.duration.name}`,
      price: selectedSummary.price.total,
    });
    setPurchaseError(null);
    setPurchaseOpen(true);
  }

  async function handlePurchase(bonusAmount: number) {
    if (!purchasePayload) return;
    setPurchaseLoading(true);
    setPurchaseError(null);
    try {
      await api.post("/memberships/purchase", {
        level_id: purchasePayload.level_id,
        window_id: purchasePayload.window_id,
        duration_id: purchasePayload.duration_id,
        bonus_amount: bonusAmount,
        ...(isAdminMode && { user_id: targetUserId }),
      });
      toast.success("Абонемент оформлен!");
      setPurchaseOpen(false);
      if (isAdminMode) {
        router.push(`/users/${targetUserId}`);
      } else {
        router.push("/membership");
      }
    } catch (e) {
      const msgs: Record<string, string> = {
        MEMBERSHIP_ALREADY_ACTIVE: "У вас уже есть активный абонемент",
        INSUFFICIENT_BALANCE: "Недостаточно средств на балансе",
        INSUFFICIENT_BONUSES: "Недостаточно бонусов",
      };
      if (e instanceof ApiError) {
        setPurchaseError(msgs[e.errorCode] ?? e.details ?? "Ошибка оформления");
      } else {
        setPurchaseError("Ошибка оформления абонемента");
      }
    } finally {
      setPurchaseLoading(false);
    }
  }

  /* ── Loading ── */

  const isLoading = levels.loading || windows.loading || durations.loading;

  if (isLoading) {
    return (
      <div className="p-4 md:p-6 max-w-3xl mx-auto space-y-6">
        <Skeleton className="h-5 w-48" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-36 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (activeLevels.length === 0) {
    return (
      <div className="p-4 md:p-6 max-w-3xl mx-auto">
        <EmptyState
          icon={Calendar}
          title="Абонементы пока не настроены"
          description="Обратитесь к администратору клуба"
          className="py-20"
        />
      </div>
    );
  }

  const stepIdx = ["level", "window", "duration", "summary"].indexOf(step);

  return (
    <div className="p-4 md:p-6 max-w-3xl mx-auto space-y-8">
      {/* ── Existing membership banner ── */}
      {hasExisting && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-4 text-sm">
          <div className="flex items-start gap-3">
            <AlertCircle className="size-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-medium text-amber-800 dark:text-amber-300">
                У вас уже есть активный абонемент
              </p>
              <p className="text-amber-700 dark:text-amber-500 mt-0.5">
                Новый можно оформить после завершения текущего.
              </p>
              <Button
                variant="link"
                size="sm"
                className="px-0 mt-1 h-auto text-amber-800 dark:text-amber-400"
                onClick={() => router.push("/membership")}
              >
                Перейти к абонементу <ArrowRight className="size-3 ml-1" />
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ── Balance ── */}
      {!balance.loading && balance.data && (
        <div className="flex items-center gap-4 text-sm px-1">
          <div>
            <span className="text-muted-foreground">Баланс: </span>
            <MoneyDisplay amount={balance.data.balance} className="font-semibold" />
          </div>
          {(bonus.data?.bonus_balance ?? 0) > 0 && (
            <div>
              <span className="text-muted-foreground">Бонусы: </span>
              <span className="font-semibold">{formatBonuses(bonus.data!.bonus_balance)}</span>
            </div>
          )}
        </div>
      )}

      {/* ── Configurator ── */}
      <section className="space-y-5">
        <div>
          <h2 className="text-sm font-semibold">Собрать свой абонемент</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Выберите параметры шаг за шагом
          </p>
        </div>

        {/* Stepper */}
        <div className="flex items-center gap-1">
          {STEP_META.map((meta, i) => {
            const isActive = step === meta.key;
            const isDone = i < stepIdx;
            return (
              <div key={meta.key} className="flex items-center gap-1">
                <button
                  disabled={!isDone}
                  onClick={() => isDone && setStep(meta.key)}
                  className={cn(
                    "flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-all",
                    isActive && "bg-primary text-primary-foreground shadow-sm",
                    isDone && !isActive && "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
                    !isActive && !isDone && "bg-muted text-muted-foreground"
                  )}
                >
                  {isDone ? <Check className="size-3" /> : <span>{meta.num}</span>}
                  <span className="hidden sm:inline">{meta.label}</span>
                </button>
                {i < STEP_META.length - 1 && <div className="w-4 h-px bg-border" />}
              </div>
            );
          })}
        </div>

        {/* ── Step 1: Level ── */}
        {step === "level" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {activeLevels.map((lvl) => {
              // Find cheapest base price for this level (if available)
              const prices = (basePrices.data ?? []).filter((bp) => bp.level_id === lvl.id);
              const minPrice = prices.length > 0
                ? prices.reduce((min, bp) => Math.min(min, bp.price), Infinity)
                : null;

              return (
                <Card
                  key={lvl.id}
                  className={cn(
                    "cursor-pointer transition-all hover:shadow-md hover:-translate-y-0.5",
                    selectedLevelId === lvl.id && "ring-2 ring-primary",
                    hasExisting && "opacity-50 pointer-events-none"
                  )}
                  onClick={() => {
                    if (hasExisting) return;
                    setSelectedLevelId(lvl.id);
                    setSelectedWindowId(null);
                    setSelectedDurationId(null);
                    setStep("window");
                  }}
                >
                  <CardContent className="p-4 space-y-2">
                    <h3 className="font-semibold">{lvl.name}</h3>
                    {lvl.description && (
                      <p className="text-xs text-muted-foreground line-clamp-2">
                        {lvl.description}
                      </p>
                    )}
                    {minPrice != null && (
                      <p className="text-xs text-muted-foreground">
                        от{" "}
                        <MoneyDisplay
                          amount={minPrice}
                          className="text-xs font-semibold text-foreground"
                        />{" "}
                        / мес
                      </p>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {/* ── Step 2: Window ── */}
        {/* ✅ FIX: show ALL active windows, not filtered by base_prices */}
        {step === "window" && (
          <div className="space-y-3">
            {activeWindows.length === 0 ? (
              <p className="text-sm text-muted-foreground py-8 text-center">
                Нет доступных временных окон
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {activeWindows.map((w) => {
                  const hasPrice = windowsWithPrice.has(w.id);
                  const timeLabel = getWindowTimeLabel(w);

                  // Show the base price for this level+window if it exists
                  const bp = (basePrices.data ?? []).find(
                    (p) => p.level_id === selectedLevelId && p.window_id === w.id
                  );

                  return (
                    <Card
                      key={w.id}
                      className={cn(
                        "cursor-pointer transition-all hover:shadow-md hover:-translate-y-0.5",
                        selectedWindowId === w.id && "ring-2 ring-primary"
                      )}
                      onClick={() => {
                        setSelectedWindowId(w.id);
                        setSelectedDurationId(null);
                        setStep("duration");
                      }}
                    >
                      <CardContent className="p-4 space-y-2">
                        <h3 className="font-semibold">{w.name}</h3>

                        {timeLabel && (
                          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <Clock className="size-3 shrink-0" />
                            <span>{timeLabel}</span>
                          </div>
                        )}

                        {bp ? (
                          <p className="text-xs text-muted-foreground">
                            <MoneyDisplay
                              amount={bp.price}
                              className="text-xs font-semibold text-foreground"
                            />{" "}
                            / мес
                          </p>
                        ) : (
                          <p className="text-xs text-muted-foreground/60">
                            Цена по запросу
                          </p>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
            <BackButton onClick={() => setStep("level")} />
          </div>
        )}

        {/* ── Step 3: Duration ── */}
        {step === "duration" && (
          <div className="space-y-3">
            {selectedBasePrice == null && (
              <div className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3 text-xs text-amber-700 dark:text-amber-400">
                Цена для этой комбинации не настроена. Вы можете продолжить, но стоимость уточняйте у администратора.
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {activeDurations.map((d) => {
                const price = selectedBasePrice != null ? calcPrice(selectedBasePrice, d) : null;

                return (
                  <Card
                    key={d.id}
                    className={cn(
                      "cursor-pointer transition-all hover:shadow-md hover:-translate-y-0.5",
                      selectedDurationId === d.id && "ring-2 ring-primary"
                    )}
                    onClick={() => {
                      setSelectedDurationId(d.id);
                      setStep("summary");
                    }}
                  >
                    <CardContent className="p-4 space-y-2">
                      <h3 className="font-semibold">{d.name}</h3>

                      {price ? (
                        <>
                          <MoneyDisplay amount={price.total} className="text-lg font-bold" />

                          {price.discount > 0 && (
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs text-muted-foreground line-through tabular-nums">
                                {formatMoney(price.withoutDiscount)}
                              </span>
                              <Badge
                                variant="secondary"
                                className="text-[10px] text-emerald-700 dark:text-emerald-400"
                              >
                                −{formatMoney(price.discount)}
                              </Badge>
                            </div>
                          )}

                          {d.period_count > 1 && (
                            <p className="text-xs text-muted-foreground tabular-nums">
                              {formatMoney(price.perMonth)} / мес
                            </p>
                          )}
                        </>
                      ) : (
                        <p className="text-xs text-muted-foreground/60">
                          {d.period_count} {d.period_count === 1 ? "период" : "периодов"}
                        </p>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
            <BackButton onClick={() => setStep("window")} />
          </div>
        )}

        {/* ── Step 4: Summary ── */}
        {step === "summary" && (
          <div className="space-y-4">
            {selectedSummary ? (
              <>
                <Card>
                  <CardContent className="p-5 space-y-4">
                    <h3 className="font-semibold">Ваш абонемент</h3>

                    <div className="space-y-2.5 text-sm">
                      <SummaryRow label="Уровень" value={selectedSummary.level.name} />
                      <SummaryRow label="Время посещения" value={selectedSummary.window.name} />
                      {getWindowTimeLabel(selectedSummary.window) && (
                        <SummaryRow label="" value={getWindowTimeLabel(selectedSummary.window)!} muted />
                      )}
                      <SummaryRow label="Срок" value={selectedSummary.duration.name} />

                      <Separator className="my-1" />

                      {selectedSummary.price.discount > 0 && (
                        <>
                          <SummaryRow
                            label="Без скидки"
                            value={formatMoney(selectedSummary.price.withoutDiscount)}
                            muted
                            strikethrough
                          />
                          <SummaryRow
                            label="Скидка"
                            value={`−${formatMoney(selectedSummary.price.discount)}`}
                            accent
                          />
                        </>
                      )}

                      <div className="flex justify-between items-center text-base font-semibold pt-1">
                        <span>Итого</span>
                        <MoneyDisplay
                          amount={selectedSummary.price.total}
                          className="text-base font-bold"
                        />
                      </div>

                      {selectedSummary.duration.period_count > 1 && (
                        <p className="text-xs text-muted-foreground text-right tabular-nums">
                          {formatMoney(selectedSummary.price.perMonth)} / мес
                        </p>
                      )}
                    </div>
                  </CardContent>
                </Card>

                <div className="flex gap-2">
                  <BackButton onClick={() => setStep("duration")} />
                  <Button
                    className="flex-1"
                    disabled={hasExisting}
                    onClick={openConfiguratorPurchase}
                  >
                    Оформить
                    <ArrowRight className="size-4 ml-1" />
                  </Button>
                </div>
              </>
            ) : (
              /* No base price — can't show summary */
              <div className="space-y-4">
                <Card>
                  <CardContent className="p-5 text-center space-y-2">
                    <AlertCircle className="size-8 text-muted-foreground mx-auto" />
                    <p className="text-sm font-medium">
                      Цена для данной комбинации не настроена
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Обратитесь к администратору клуба или выберите другие параметры.
                    </p>
                  </CardContent>
                </Card>
                <BackButton onClick={() => setStep("duration")} />
              </div>
            )}
          </div>
        )}
      </section>

      {/* ── Purchase dialog ── */}
      {purchasePayload && (
        <PurchaseConfirmDialog
          open={purchaseOpen}
          onOpenChange={setPurchaseOpen}
          title={purchasePayload.title}
          summary={[{ label: "Стоимость абонемента", value: purchasePayload.price }]}
          bonusBalance={bonus.data?.bonus_balance ?? 0}
          onConfirm={handlePurchase}
          loading={purchaseLoading}
          error={purchaseError}
        />
      )}
    </div>
  );
}

/* ── Small components ──────────────────────────────────────────────────── */

function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <Button variant="ghost" size="sm" onClick={onClick}>
      <ArrowLeft className="size-4 mr-1" />
      Назад
    </Button>
  );
}

function SummaryRow({
  label,
  value,
  muted,
  strikethrough,
  accent,
}: {
  label: string;
  value: string;
  muted?: boolean;
  strikethrough?: boolean;
  accent?: boolean;
}) {
  return (
    <div className="flex justify-between items-center">
      <span
        className={cn(
          "text-muted-foreground",
          accent && "text-emerald-600 dark:text-emerald-400"
        )}
      >
        {label}
      </span>
      <span
        className={cn(
          "font-medium tabular-nums",
          muted && "text-muted-foreground",
          strikethrough && "line-through",
          accent && "text-emerald-600 dark:text-emerald-400"
        )}
      >
        {value}
      </span>
    </div>
  );
}