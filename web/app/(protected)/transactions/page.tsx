"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Wallet,
  Star,
  ArrowUpRight,
  ArrowDownLeft,
  Flame,
  CreditCard,
  TrendingUp,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MoneyDisplay } from "@/components/money-display";
import { EmptyState } from "@/components/empty-state";
import { SkeletonCard } from "@/components/skeletons";
import { useAuth } from "@/components/auth-guard";
import { api } from "@/lib/api-client";
import { useApiData } from "@/hooks/use-api-data";
import { formatMoney, formatBonuses, formatDate, formatDateShort } from "@/lib/format";
import { cn } from "@/lib/utils";
import type {
  BalanceOut,
  PaymentOut,
  BonusTransactionOut,
  BonusSummaryOut,
  StreakOut,
  PaginatedResponse,
} from "@/lib/types";
import type { PaymentType, BonusReason } from "@/lib/types";

// ── Hook ──────────────────────────────────────────────────────────────────

// ── Maps ──────────────────────────────────────────────────────────────────

const PAYMENT_TYPE_LABELS: Record<PaymentType, string> = {
  top_up: "Пополнение",
  membership_purchase: "Покупка абонемента",
  membership_refund: "Возврат абонемента",
  pt_package_purchase: "Покупка пакета ПТ",
  service_purchase: "Покупка услуги",
  product_purchase: "Покупка товара",
  membership_extend: "Продление абонемента",
};

const PAYMENT_TYPE_COLORS: Record<string, string> = {
  top_up: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
  membership_purchase: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  membership_refund: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300",
  pt_package_purchase: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300",
  service_purchase: "bg-cyan-100 text-cyan-800 dark:bg-cyan-900/30 dark:text-cyan-300",
  product_purchase: "bg-pink-100 text-pink-800 dark:bg-pink-900/30 dark:text-pink-300",
  membership_extend: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
};

// ── Типы операций, которые являются ПРИХОДОМ (плюс) ───────────────────────
const POSITIVE_PAYMENT_TYPES: Set<string> = new Set([
  "top_up",
  "membership_refund",
]);

/**
 * API всегда возвращает amount > 0.
 * Знак определяем по типу операции:
 *   top_up, membership_refund → приход (+)
 *   всё остальное → расход (−)
 */
function getSignedPaymentAmount(payment: PaymentOut): number {
  const abs = Math.abs(payment.amount); // на всякий случай
  return POSITIVE_PAYMENT_TYPES.has(payment.type) ? abs : -abs;
}

const BONUS_REASON_LABELS: Record<BonusReason, string> = {
  check_in: "Чекин",
  group_class: "Групповое занятие",
  personal_training: "Персональная тренировка",
  no_show_penalty: "Штраф: неявка",
  late_cancel_penalty: "Штраф: поздняя отмена",
  referral_inviter: "Приглашение друга",
  referral_invitee: "Бонус приглашённого",
  expiration: "Сгорание бонусов",
  spend: "Списание бонусов",
};

const BONUS_REASON_COLORS: Record<string, string> = {
  check_in: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
  group_class: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  personal_training: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300",
  no_show_penalty: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
  late_cancel_penalty: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
  referral_inviter: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300",
  referral_invitee: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300",
  expiration: "bg-muted text-muted-foreground",
  spend: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300",
};

// Бонусы: приходные причины
const POSITIVE_BONUS_REASONS: Set<string> = new Set([
  "check_in",
  "group_class",
  "personal_training",
  "referral_inviter",
  "referral_invitee",
]);

function getSignedBonusAmount(bonus: BonusTransactionOut): number {
  const abs = Math.abs(bonus.amount);
  return POSITIVE_BONUS_REASONS.has(bonus.reason) ? abs : -abs;
}

// ── Page ──────────────────────────────────────────────────────────────────

export default function TransactionsPage() {
  const { role } = useAuth();
  const router = useRouter();
  const isStaff = role === "admin" || role === "superadmin";
  useEffect(() => { if (isStaff) router.replace("/dashboard"); }, [isStaff, router]);

  const { data: balance, loading: balanceLoading } =
    useApiData<BalanceOut>(() => api.get("/balance/my"), []);
  const { data: bonusSummary } =
    useApiData<BonusSummaryOut>(() => api.get("/bonuses/my"), []);
  const { data: streak } =
    useApiData<StreakOut>(() => api.get("/bonuses/streak/my"), []);

  // Payments pagination
  const [paymentPage, setPaymentPage] = useState(1);
  const [allPayments, setAllPayments] = useState<PaymentOut[]>([]);
  const [hasMorePayments, setHasMorePayments] = useState(false);
  const { data: paymentsData, loading: paymentsLoading } =
    useApiData<PaginatedResponse<PaymentOut>>(
      () => api.paginated("/balance/history/my", paymentPage, 20),
      [paymentPage]
    );
  useEffect(() => {
    if (paymentsData) {
      setAllPayments((prev) =>
        paymentPage === 1 ? paymentsData.items : [...prev, ...paymentsData.items]
      );
      setHasMorePayments(paymentsData.page < paymentsData.pages);
    }
  }, [paymentsData, paymentPage]);

  // Bonuses pagination
  const [bonusPage, setBonusPage] = useState(1);
  const [allBonuses, setAllBonuses] = useState<BonusTransactionOut[]>([]);
  const [hasMoreBonuses, setHasMoreBonuses] = useState(false);
  const { data: bonusesData, loading: bonusesLoading } =
    useApiData<PaginatedResponse<BonusTransactionOut>>(
      () => api.paginated("/bonuses/history/my", bonusPage, 20),
      [bonusPage]
    );
  useEffect(() => {
    if (bonusesData) {
      setAllBonuses((prev) =>
        bonusPage === 1 ? bonusesData.items : [...prev, ...bonusesData.items]
      );
      setHasMoreBonuses(bonusesData.page < bonusesData.pages);
    }
  }, [bonusesData, bonusPage]);

  return (
    <div className="mx-auto max-w-4xl p-4 md:p-6 flex flex-col gap-6">
      <h1 className="text-lg font-semibold">Операции</h1>

      <Tabs defaultValue="payments" className="flex flex-col gap-4">
        <TabsList className="w-full grid grid-cols-2">
          <TabsTrigger value="payments">Платежи</TabsTrigger>
          <TabsTrigger value="bonuses">Бонусы</TabsTrigger>
        </TabsList>

        {/* ── Payments Tab ─────────────────────────────────────────── */}
        <TabsContent value="payments" className="flex flex-col gap-4 mt-0">
          {/* Balance */}
          <Card>
            <CardContent className="flex items-center justify-between py-4 px-5">
              <div className="flex flex-col gap-0.5">
                <span className="text-xs text-muted-foreground">Текущий баланс</span>
                <MoneyDisplay
                  amount={balance?.balance ?? 0}
                  className="text-xl font-semibold"
                />
              </div>
              <span className="text-xs text-muted-foreground">
                Пополните на рецепции
              </span>
            </CardContent>
          </Card>

          {/* Payment history */}
          {paymentsLoading && !allPayments.length ? (
            <div className="flex flex-col gap-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <SkeletonCard key={i} />
              ))}
            </div>
          ) : !allPayments.length ? (
            <EmptyState
              icon={CreditCard}
              title="Нет операций"
              description="Пополните баланс на рецепции"
            />
          ) : (
            <div className="flex flex-col gap-2">
              {allPayments.map((payment) => {
                const signedAmount = getSignedPaymentAmount(payment);
                const isPositive = signedAmount >= 0;
                return (
                  <Card key={payment.id}>
                    <CardContent className="flex items-center justify-between py-3 px-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={cn(
                            "size-8 rounded-full flex items-center justify-center shrink-0",
                            isPositive
                              ? "bg-green-100 dark:bg-green-900/30"
                              : "bg-red-100 dark:bg-red-900/30"
                          )}
                        >
                          {isPositive ? (
                            <ArrowDownLeft className="size-4 text-green-600 dark:text-green-400" />
                          ) : (
                            <ArrowUpRight className="size-4 text-red-600 dark:text-red-400" />
                          )}
                        </div>
                        <div className="flex flex-col gap-0.5 min-w-0">
                          <Badge
                            variant="secondary"
                            className={cn("text-xs w-fit", PAYMENT_TYPE_COLORS[payment.type])}
                          >
                            {PAYMENT_TYPE_LABELS[payment.type] ?? payment.type}
                          </Badge>
                          {payment.description && (
                            <span className="text-xs text-muted-foreground truncate">
                              {payment.description}
                            </span>
                          )}
                          <span className="text-xs text-muted-foreground">
                            {formatDateShort(payment.created_at)}
                          </span>
                        </div>
                      </div>
                      <MoneyDisplay
                        amount={signedAmount}
                        showSign
                        className={cn(
                          "text-sm font-medium",
                          isPositive
                            ? "text-green-600 dark:text-green-400"
                            : "text-red-600 dark:text-red-400"
                        )}
                      />
                    </CardContent>
                  </Card>
                );
              })}
              {hasMorePayments && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPaymentPage((p) => p + 1)}
                  className="w-full"
                >
                  Показать ещё
                </Button>
              )}
            </div>
          )}
        </TabsContent>

        {/* ── Bonuses Tab ──────────────────────────────────────────── */}
        <TabsContent value="bonuses" className="flex flex-col gap-4 mt-0">
          {/* Bonus balance + streak */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Card>
              <CardContent className="py-4 px-5 flex flex-col gap-1">
                <span className="text-xs text-muted-foreground">Бонусный баланс</span>
                <span className="text-xl font-semibold tabular-nums">
                  {formatBonuses(bonusSummary?.bonus_balance ?? 0)}
                </span>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="py-4 px-5 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">Серия посещений</span>
                  <div className="flex items-center gap-1">
                    <Flame className="size-3.5 text-orange-500" />
                    <span className="text-sm font-medium tabular-nums">
                      {streak?.streak_days ?? 0} дн.
                    </span>
                  </div>
                </div>
                <Progress
                  value={((streak?.streak_days ?? 0) / 10) * 100}
                  className="h-1.5"
                />
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>{streak?.streak_days ?? 0}/10 дней</span>
                  <Badge variant="secondary" className="text-xs">
                    ×{streak?.multiplier ?? 1}
                  </Badge>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Bonus history */}
          {bonusesLoading && !allBonuses.length ? (
            <div className="flex flex-col gap-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <SkeletonCard key={i} />
              ))}
            </div>
          ) : !allBonuses.length ? (
            <EmptyState
              icon={Star}
              title="Нет бонусных начислений"
              description="Посещайте клуб для получения бонусов"
            />
          ) : (
            <div className="flex flex-col gap-2">
              {allBonuses.map((bonus) => {
                const signedAmount = getSignedBonusAmount(bonus);
                const isPositive = signedAmount >= 0;
                return (
                  <Card key={bonus.id}>
                    <CardContent className="flex items-center justify-between py-3 px-4">
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <Badge
                          variant="secondary"
                          className={cn(
                            "text-xs w-fit",
                            BONUS_REASON_COLORS[bonus.reason]
                          )}
                        >
                          {BONUS_REASON_LABELS[bonus.reason] ?? bonus.reason}
                        </Badge>
                        {bonus.description && (
                          <span className="text-xs text-muted-foreground truncate">
                            {bonus.description}
                          </span>
                        )}
                        <span className="text-xs text-muted-foreground">
                          {formatDateShort(bonus.created_at)}
                        </span>
                      </div>
                      <span
                        className={cn(
                          "text-sm font-medium tabular-nums",
                          isPositive
                            ? "text-green-600 dark:text-green-400"
                            : "text-red-600 dark:text-red-400"
                        )}
                      >
                        {isPositive ? "+" : "−"}{Math.abs(signedAmount)} б.
                      </span>
                    </CardContent>
                  </Card>
                );
              })}
              {hasMoreBonuses && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setBonusPage((p) => p + 1)}
                  className="w-full"
                >
                  Показать ещё
                </Button>
              )}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}