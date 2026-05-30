"use client";

import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { motion, useInView } from "motion/react";
import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  getMembershipLevels,
  getTimeWindows,
  getMembershipDurations,
  getBasePrices,
  calcPrice,
  formatPrice,
  type MembershipLevel,
  type TimeWindow,
  type MembershipDuration,
  type BasePrice,
} from "@/lib/landing-api";
import { AuthModal } from "./auth-modal";
import { Skeleton } from "@/components/ui/skeleton";

// ─── Unified Option Card ─────────────────────────────────────────────────────

function OptionCard({
  label,
  subtitle,
  price,
  priceLabel,
  selected,
  onSelect,
  badge,
  oldPrice,
  highlight,
}: {
  label: string;
  subtitle?: string;
  price?: string;
  priceLabel?: string;
  selected: boolean;
  onSelect: () => void;
  badge?: string;
  oldPrice?: string;
  highlight?: boolean;
}) {
  return (
    <button
      onClick={onSelect}
      className={`w-full text-left p-5 rounded-xl border-2 transition-all cursor-pointer ${
        selected
          ? "border-landing-accent bg-landing-accent/5"
          : "border-border/50 bg-card/30 hover:border-border"
      } ${highlight ? "ring-1 ring-landing-accent/20" : ""}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            {selected && (
              <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-landing-accent">
                <Check className="size-3 text-landing-accent-foreground" />
              </span>
            )}
            <span className="font-semibold text-foreground text-base">{label}</span>
            {badge && (
              <Badge variant="secondary" className="text-[10px] bg-landing-accent/10 text-landing-accent border-0">
                {badge}
              </Badge>
            )}
          </div>
          {subtitle && (
            <p className="text-xs text-muted-foreground">{subtitle}</p>
          )}
        </div>
        {price && (
          <div className="text-right shrink-0">
            {oldPrice && (
              <div className="text-sm text-muted-foreground line-through tabular-nums">
                {oldPrice}
              </div>
            )}
            <div className="text-lg font-bold text-landing-accent tabular-nums">
              {price}
            </div>
            {priceLabel && (
              <div className="text-[10px] text-muted-foreground">{priceLabel}</div>
            )}
          </div>
        )}
      </div>
    </button>
  );
}

// ─── Step Indicator (clickable) ──────────────────────────────────────────────

const STEP_LABELS = ["Уровень", "Время", "Срок", "Итого"];

function StepIndicator({
  current,
  onSelect,
}: {
  current: number;
  onSelect: (step: number) => void;
}) {
  return (
    <div className="flex items-center justify-center gap-2 mb-6">
      {STEP_LABELS.map((label, i) => (
        <div key={label} className="flex items-center">
          <button
            onClick={() => onSelect(i)}
            className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-medium transition-all ${
              i < current
                ? "bg-landing-accent text-landing-accent-foreground hover:opacity-80"
                : i === current
                  ? "bg-landing-accent/20 text-landing-accent"
                  : "bg-muted text-muted-foreground hover:bg-muted/80 cursor-pointer"
            }`}
            title={label}
          >
            {i < current ? <Check className="size-3.5" /> : i + 1}
          </button>
          {i < STEP_LABELS.length - 1 && (
            <button
              onClick={() => onSelect(i + 1)}
              className={`w-10 sm:w-16 h-0.5 mx-2 rounded-full transition-all ${
                i < current
                  ? "bg-landing-accent hover:opacity-80"
                  : "bg-muted hover:bg-muted/80 cursor-pointer"
              }`}
            />
          )}
        </div>
      ))}
    </div>
  );
}

// ─── Main Builder ────────────────────────────────────────────────────────────

export function LandingMembershipBuilder() {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-50px" });

  const [levels, setLevels] = useState<MembershipLevel[]>([]);
  const [windows, setWindows] = useState<TimeWindow[]>([]);
  const [durations, setDurations] = useState<MembershipDuration[]>([]);
  const [basePrices, setBasePrices] = useState<BasePrice[]>([]);
  const [loading, setLoading] = useState(true);

  const [step, setStep] = useState(0);
  const [selectedLevel, setSelectedLevel] = useState<string | null>(null);
  const [selectedWindow, setSelectedWindow] = useState<string | null>(null);
  const [selectedDuration, setSelectedDuration] = useState<string | null>(null);
  const [authModal, setAuthModal] = useState<"login" | "register" | null>(null);

  useEffect(() => {
    Promise.all([
      getMembershipLevels(),
      getTimeWindows(),
      getMembershipDurations(),
      getBasePrices(),
    ])
      .then(([l, w, d, bp]) => {
        setLevels(l);
        setWindows(w);
        setDurations(d);
        setBasePrices(bp);
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const getBasePrice = useCallback(
    (levelId: string, windowId: string) =>
      basePrices.find(
        (bp) => bp.level_id === levelId && bp.window_id === windowId
      )?.price ?? 0,
    [basePrices],
  );

  const levelObj = levels.find((l) => l.id === selectedLevel);
  const windowObj = windows.find((w) => w.id === selectedWindow);
  const durationObj = durations.find((d) => d.id === selectedDuration);

  const priceInfo = useMemo(
    () =>
      selectedLevel && selectedWindow && durationObj
        ? calcPrice(getBasePrice(selectedLevel, selectedWindow), durationObj)
        : null,
    [selectedLevel, selectedWindow, durationObj, getBasePrice],
  );

  const handlePurchase = () => {
    setAuthModal("register");
  };

  const activeLevels = levels.filter((l) => l.is_active);
  const activeWindows = windows.filter((w) => w.is_active);
  const activeDurations = durations.filter((d) => d.is_active);

  const canProceed =
    (step === 0 && selectedLevel) ||
    (step === 1 && selectedWindow) ||
    (step === 2 && selectedDuration);

  const goToStep = (s: number) => {
    // Can only go to steps that have selections
    if (s > 0 && !selectedLevel) return;
    if (s > 1 && !selectedWindow) return;
    if (s > 2 && !selectedDuration) return;
    setStep(s);
  };

  // Navigation buttons (always same layout)
  const NavButtons = (
    <div className="flex items-center justify-between mb-6">
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setStep(step - 1)}
        disabled={step === 0}
        className={step === 0 ? "invisible" : ""}
      >
        <ChevronLeft className="size-4 mr-1" />
        Назад
      </Button>
      {step < 3 ? (
        <Button
          onClick={() => setStep(step + 1)}
          disabled={!canProceed}
          className="bg-landing-accent text-landing-accent-foreground hover:bg-landing-accent/90"
        >
          {step === 2 ? "Итого" : "Далее"}
          <ChevronRight className="size-4 ml-1" />
        </Button>
      ) : (
        <div />
      )}
    </div>
  );

  return (
    <section id="builder" className="py-20 sm:py-28" ref={ref}>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={isInView ? { opacity: 1, y: 0 } : {}}
        transition={{ duration: 0.5 }}
        className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8"
      >
        <div className="text-center mb-12">
          <h2 className="text-2xl sm:text-3xl font-bold text-foreground">
            Конструктор абонемента
          </h2>
          <p className="mt-3 text-muted-foreground max-w-lg mx-auto">
            Выбери параметры — цена рассчитается автоматически
          </p>
        </div>

        {loading ? (
          <div className="flex flex-col gap-3">
            {Array.from({ length: 3 }, (_, i) => (
              <Skeleton key={i} className="h-20 w-full rounded-xl" />
            ))}
          </div>
        ) : (
          <>
            <StepIndicator current={step} onSelect={goToStep} />

            {/* ─── Step 0: Level ─── */}
            {step === 0 && (
              <motion.div
                key="level"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
              >
                {NavButtons}
                <div className="flex flex-col gap-3 max-w-lg mx-auto">
                  {activeLevels.map((level) => (
                    <OptionCard
                      key={level.id}
                      label={level.name}
                      subtitle={level.description}
                      selected={selectedLevel === level.id}
                      onSelect={() => setSelectedLevel(level.id)}
                      highlight={level.name === "Премиум" || level.name === "Полный"}
                      badge={
                        level.name === "Премиум" || level.name === "Полный"
                          ? "Рекомендуем"
                          : undefined
                      }
                    />
                  ))}
                </div>
              </motion.div>
            )}

            {/* ─── Step 1: Window ─── */}
            {step === 1 && (
              <motion.div
                key="window"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
              >
                {NavButtons}
                <div className="flex flex-col gap-3 max-w-lg mx-auto">
                  {activeWindows.map((win) => {
                    const bp = selectedLevel
                      ? getBasePrice(selectedLevel, win.id)
                      : 0;
                    return (
                      <OptionCard
                        key={win.id}
                        label={win.name}
                        subtitle={
                          win.is_full_day
                            ? "Посещение в любое время"
                            : `${win.start_time ?? ""} — ${win.end_time ?? ""}`
                        }
                        price={bp > 0 ? formatPrice(bp) : undefined}
                        priceLabel="за период"
                        selected={selectedWindow === win.id}
                        onSelect={() => setSelectedWindow(win.id)}
                      />
                    );
                  })}
                </div>
              </motion.div>
            )}

            {/* ─── Step 2: Duration ─── */}
            {step === 2 && (
              <motion.div
                key="duration"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
              >
                {NavButtons}
                <div className="flex flex-col gap-3 max-w-lg mx-auto">
                  {activeDurations.map((dur) => {
                    const bp =
                      selectedLevel && selectedWindow
                        ? getBasePrice(selectedLevel, selectedWindow)
                        : 0;
                    const p = bp > 0 ? calcPrice(bp, dur) : null;
                    return (
                      <OptionCard
                        key={dur.id}
                        label={dur.name}
                        subtitle={`${durationLabel(dur)}`}
                        price={p ? formatPrice(p.total) : undefined}
                        oldPrice={
                          p && p.discount > 0
                            ? formatPrice(p.withoutDiscount)
                            : undefined
                        }
                        priceLabel={dur.period_count > 1 ? `${formatPrice(p?.perPeriod ?? 0)} / период` : undefined}
                        badge={
                          p && p.discount > 0
                            ? `− ${formatPrice(p.discount)}`
                            : undefined
                        }
                        selected={selectedDuration === dur.id}
                        onSelect={() => setSelectedDuration(dur.id)}
                      />
                    );
                  })}
                </div>
              </motion.div>
            )}

            {/* ─── Step 3: Summary ─── */}
            {step === 3 && priceInfo && levelObj && windowObj && durationObj && (
              <motion.div
                key="summary"
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
              >
                {NavButtons}
                <div className="max-w-md mx-auto">
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-lg">Твой абонемент</CardTitle>
                      <CardDescription>Проверь и оформляй</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {/* Состав */}
                      <div className="rounded-lg bg-muted/50 p-3 space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Уровень</span>
                          <span className="font-medium">{levelObj.name}</span>
                        </div>
                        {levelObj.group_access && (
                          <Badge variant="secondary" className="text-xs w-fit">
                            + Групповые занятия
                          </Badge>
                        )}
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Время</span>
                          <span className="font-medium">
                            {windowObj.is_full_day
                              ? "Полный день"
                              : windowObj.name}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Срок</span>
                          <span className="font-medium">{durationObj.name}</span>
                        </div>
                      </div>

                      <Separator />

                      {/* Цена — старая над новой, -X₽ слева */}
                      <div className="space-y-3">
                        {priceInfo.discount > 0 ? (
                          <div className="flex items-start gap-4">
                            <div className="text-right shrink-0 w-28">
                              <div className="text-sm text-muted-foreground line-through tabular-nums select-none pointer-events-none">
                                {formatPrice(priceInfo.withoutDiscount)}
                              </div>
                              <div className="text-xs text-destructive/80 tabular-nums font-medium mt-0.5">
                                − {formatPrice(priceInfo.discount)}
                              </div>
                            </div>
                            <div className="flex-1 text-right">
                              <div className="text-3xl font-bold text-landing-accent tabular-nums">
                                {formatPrice(priceInfo.total)}
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="text-right">
                            <div className="text-2xl font-bold text-landing-accent tabular-nums">
                              {formatPrice(priceInfo.total)}
                            </div>
                          </div>
                        )}
                        {durationObj.period_count > 1 && (
                          <p className="text-xs text-muted-foreground text-right tabular-nums">
                            {formatPrice(priceInfo.perPeriod)} / период
                          </p>
                        )}
                      </div>
                    </CardContent>
                    <CardFooter>
                      <Button
                        onClick={handlePurchase}
                        className="w-full bg-landing-accent text-landing-accent-foreground hover:bg-landing-accent/90"
                      >
                        Оформить
                      </Button>
                    </CardFooter>
                  </Card>
                </div>
              </motion.div>
            )}
          </>
        )}
      </motion.div>

      <AuthModal
        mode={authModal}
        onClose={() => setAuthModal(null)}
      />
    </section>
  );
}

function durationLabel(d: MembershipDuration): string {
  if (d.period_count === 1) return "1 период";
  if (d.period_count <= 4) return `${d.period_count} периода`;
  return `${d.period_count} периодов`;
}
