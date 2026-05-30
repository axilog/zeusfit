"use client";

import { useState } from "react";
import Link from "next/link";
import { UserCell } from "@/components/user-cell";
import { ChatEntryButton } from "@/components/chat-entry-button";
import {
  Banknote,
  CreditCard,
  Dumbbell,
  DollarSign,
  Package,
  ShoppingBag,
  Wallet,
  CheckCircle2,
  Clock,
  Calculator,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DataTable, type ColumnDef } from "@/components/data-table";
import { StatCard } from "@/components/stat-card";
import { MoneyDisplay } from "@/components/money-display";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { SkeletonCard } from "@/components/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/components/auth-guard";
import { api, ApiError } from "@/lib/api-client";
import { useApiData } from "@/hooks/use-api-data";
import { formatMoney, formatDateShort, formatBonuses, toMoscowDateStr } from "@/lib/format";
import { getErrorMessage } from "@/lib/error-messages";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import type {
  RevenueOut,
  PaymentOut,
  PaymentType,
  SalaryOut,
  SalaryStatus,
  TrainerPublicOut,
  PaginatedResponse,
} from "@/lib/types";

// ── Hook ──────────────────────────────────────────────────────────────────

// ── Helpers ───────────────────────────────────────────────────────────────

function truncateId(id: string): string {
  return id.slice(0, 8) + "...";
}

function firstDayOfMonth(): string {
  // Первое число текущего месяца в МСК — берём "YYYY-MM" из московской даты.
  return toMoscowDateStr(new Date()).slice(0, 7) + "-01";
}

const MONTH_NAMES = [
  "Январь", "Февраль", "Март", "Апрель", "Май", "Июнь",
  "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь",
];

const PAYMENT_TYPE_LABELS: Record<string, string> = {
  membership_purchase: "Абонемент",
  membership_refund: "Возврат",
  pt_package_purchase: "ПТ",
  service_purchase: "Услуга",
  product_purchase: "Товар",
  top_up: "Пополнение",
  membership_extend: "Продление",
};

const PAYMENT_TYPE_COLORS: Record<string, string> = {
  membership_purchase: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  membership_refund: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
  pt_package_purchase: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300",
  service_purchase: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300",
  product_purchase: "bg-teal-100 text-teal-800 dark:bg-teal-900/30 dark:text-teal-300",
  top_up: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
  membership_extend: "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-300",
};

const SALARY_STATUS_LABELS: Record<SalaryStatus, string> = {
  calculated: "Рассчитана",
  paid: "Выплачена",
};

const SALARY_STATUS_COLORS: Record<SalaryStatus, string> = {
  calculated: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  paid: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
};

// ── Revenue Tab ───────────────────────────────────────────────────────────

function RevenueTab() {
  const [periodStart, setPeriodStart] = useState(firstDayOfMonth);
  const [periodEnd, setPeriodEnd] = useState(() => toMoscowDateStr(new Date()));

  const { data: revenue, loading } = useApiData<RevenueOut>(
    () => api.get(`/finance/revenue?period_start=${periodStart}&period_end=${periodEnd}`),
    [periodStart, periodEnd],
  );

  return (
    <div className="space-y-4">
      {/* Period Selector */}
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">Начало</Label>
          <Input
            type="date"
            className="h-8 w-[160px] text-xs"
            value={periodStart}
            onChange={(e) => setPeriodStart(e.target.value)}
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">Конец</Label>
          <Input
            type="date"
            className="h-8 w-[160px] text-xs"
            value={periodEnd}
            onChange={(e) => setPeriodEnd(e.target.value)}
          />
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <StatCard
          icon={DollarSign}
          label="Общий доход"
          value={revenue ? formatMoney(revenue.total_revenue) : "—"}
          loading={loading}
        />
        <StatCard
          icon={CreditCard}
          label="Абонементы"
          value={revenue ? formatMoney(revenue.membership_revenue) : "—"}
          loading={loading}
        />
        <StatCard
          icon={Dumbbell}
          label="ПТ"
          value={revenue ? formatMoney(revenue.pt_revenue) : "—"}
          loading={loading}
        />
        <StatCard
          icon={ShoppingBag}
          label="Услуги"
          value={revenue ? formatMoney(revenue.service_revenue) : "—"}
          loading={loading}
        />
        <StatCard
          icon={Package}
          label="Товары"
          value={revenue ? formatMoney(revenue.product_revenue) : "—"}
          loading={loading}
        />
        <StatCard
          icon={Wallet}
          label="Пополнения"
          value={revenue ? formatMoney(revenue.top_ups) : "—"}
          loading={loading}
        />
      </div>
    </div>
  );
}

// ── Payments Tab ──────────────────────────────────────────────────────────

function PaymentsTab() {
  const [page, setPage] = useState(1);
  const [typeFilter, setTypeFilter] = useState<string>("all");

  const { data, loading, error } = useApiData<PaginatedResponse<PaymentOut>>(
    () => {
      let url = "/finance/payments";
      if (typeFilter !== "all") url += `?type=${typeFilter}`;
      return api.paginated<PaymentOut>(url, page, 20);
    },
    [page, typeFilter],
  );

  const columns: ColumnDef<PaymentOut>[] = [
    {
      key: "created_at",
      header: "Дата",
      render: (row) => (
        <span className="text-xs text-muted-foreground">
          {formatDateShort(row.created_at)}
        </span>
      ),
    },
    {
      key: "user_id",
      header: "Клиент",
      render: (row) => <UserCell userId={row.user_id} />,
    },
    {
      key: "type",
      header: "Тип",
      render: (row) => (
        <Badge className={cn("text-xs", PAYMENT_TYPE_COLORS[row.type])}>
          {PAYMENT_TYPE_LABELS[row.type] ?? row.type}
        </Badge>
      ),
    },
    {
      key: "amount",
      header: "Сумма",
      render: (row) => <MoneyDisplay amount={row.amount} showSign />,
    },
    {
      key: "bonus_amount",
      header: "Бонусы",
      render: (row) =>
        row.bonus_amount !== 0 ? (
          <span className="text-xs tabular-nums">{formatBonuses(row.bonus_amount, true)}</span>
        ) : (
          <span className="text-xs text-muted-foreground">—</span>
        ),
    },
    {
      key: "description",
      header: "Описание",
      className: "max-w-[200px]",
      render: (row) => (
        <span className="text-xs text-muted-foreground truncate block">
          {row.description ?? "—"}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      {/* Filter */}
      <Select
        value={typeFilter}
        onValueChange={(v) => {
          setTypeFilter(v);
          setPage(1);
        }}
      >
        <SelectTrigger className="w-[180px] h-8 text-xs">
          <SelectValue placeholder="Тип платежа" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Все типы</SelectItem>
          {Object.entries(PAYMENT_TYPE_LABELS).map(([key, label]) => (
            <SelectItem key={key} value={key}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <DataTable
        columns={columns}
        data={data?.items ?? []}
        loading={loading}
        error={error}
        emptyIcon={Banknote}
        emptyTitle="Нет платежей"
        emptyDescription="Платежи появятся здесь после первых операций"
        pagination={
          data
            ? { page: data.page, pageSize: data.per_page, total: data.total }
            : undefined
        }
        onPageChange={setPage}
      />
    </div>
  );
}

// ── Salaries Tab ──────────────────────────────────────────────────────────

function SalariesTab() {
  const [calcTrainerId, setCalcTrainerId] = useState<string>("");
  const [calcYear, setCalcYear] = useState<string>(String(new Date().getFullYear()));
  const [calcMonth, setCalcMonth] = useState<string>(String(new Date().getMonth() + 1));
  const [calculating, setCalculating] = useState(false);

  const [payConfirmOpen, setPayConfirmOpen] = useState(false);
  const [payingSalaryId, setPayingSalaryId] = useState<string | null>(null);

  const { data: trainers } = useApiData<TrainerPublicOut[]>(
    () => api.get("/trainers"),
    [],
  );

  const { data: salariesRes, loading, error, refetch } = useApiData<PaginatedResponse<SalaryOut>>(
    () => api.paginated("/finance/salaries", 1, 100),
    [],
  );
  const salaries = salariesRes?.items ?? [];

  async function handleCalculate() {
    if (!calcTrainerId) {
      toast.error("Выберите тренера");
      return;
    }
    setCalculating(true);
    try {
      await api.post("/finance/salary/calculate", {
        trainer_id: calcTrainerId,
        year: Number(calcYear),
        month: Number(calcMonth),
      });
      toast.success("Зарплата рассчитана");
      refetch();
    } catch (e) {
      if (e instanceof ApiError) {
        toast.error(getErrorMessage(e.errorCode));
      } else {
        toast.error("Ошибка расчёта зарплаты");
      }
    } finally {
      setCalculating(false);
    }
  }

  function openPayConfirm(salaryId: string) {
    setPayingSalaryId(salaryId);
    setPayConfirmOpen(true);
  }

  async function handleMarkPaid() {
    if (!payingSalaryId) return;
    try {
      await api.post(`/finance/salary/${payingSalaryId}/mark-paid`);
      toast.success("Зарплата отмечена как выплаченная");
      setPayConfirmOpen(false);
      refetch();
    } catch (e) {
      if (e instanceof ApiError) {
        toast.error(getErrorMessage(e.errorCode));
      } else {
        toast.error("Ошибка при выплате");
      }
    }
  }

  function trainerName(trainerId: string): string {
    const t = trainers?.find((tr) => tr.id === trainerId);
    if (t) return `${t.first_name} ${t.last_name ?? ""}`.trim();
    return truncateId(trainerId);
  }

  const currentYear = new Date().getFullYear();
  const yearOptions = [currentYear - 1, currentYear, currentYear + 1];

  const columns: ColumnDef<SalaryOut>[] = [
    {
      key: "trainer_id",
      header: "Тренер",
      render: (row) => (
        <span className="text-sm">{trainerName(row.trainer_id)}</span>
      ),
    },
    {
      key: "period",
      header: "Период",
      render: (row) => (
        <span className="text-xs text-muted-foreground">
          {MONTH_NAMES[row.month - 1]} {row.year}
        </span>
      ),
    },
    {
      key: "base_amount",
      header: "База",
      render: (row) => <MoneyDisplay amount={row.base_amount} />,
    },
    {
      key: "group_bonus_amount",
      header: "Групповые",
      render: (row) => <MoneyDisplay amount={row.group_bonus_amount} />,
    },
    {
      key: "pt_bonus_amount",
      header: "ПТ",
      render: (row) => <MoneyDisplay amount={row.pt_bonus_amount} />,
    },
    {
      key: "total_amount",
      header: "Итого",
      render: (row) => (
        <MoneyDisplay amount={row.total_amount} className="font-semibold" />
      ),
    },
    {
      key: "status",
      header: "Статус",
      render: (row) => (
        <Badge className={cn("text-xs", SALARY_STATUS_COLORS[row.status])}>
          {row.status === "paid" ? (
            <CheckCircle2 className="size-3 mr-1" />
          ) : (
            <Clock className="size-3 mr-1" />
          )}
          {SALARY_STATUS_LABELS[row.status] ?? row.status}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "",
      className: "w-[100px]",
      render: (row) =>
        row.status === "calculated" ? (
          <Button
            variant="outline"
            size="sm"
            className="h-7 text-xs"
            onClick={(e) => {
              e.stopPropagation();
              openPayConfirm(row.id);
            }}
          >
            Выплатить
          </Button>
        ) : null,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Calculate Salary */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Calculator className="size-4" />
            Рассчитать зарплату
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Тренер</Label>
              <Select value={calcTrainerId} onValueChange={setCalcTrainerId}>
                <SelectTrigger className="w-[200px] h-8 text-xs">
                  <SelectValue placeholder="Выберите тренера" />
                </SelectTrigger>
                <SelectContent>
                  {(trainers ?? []).map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.first_name} {t.last_name ?? ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Год</Label>
              <Select value={calcYear} onValueChange={setCalcYear}>
                <SelectTrigger className="w-[100px] h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {yearOptions.map((y) => (
                    <SelectItem key={y} value={String(y)}>
                      {y}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Месяц</Label>
              <Select value={calcMonth} onValueChange={setCalcMonth}>
                <SelectTrigger className="w-[140px] h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MONTH_NAMES.map((name, i) => (
                    <SelectItem key={i} value={String(i + 1)}>
                      {name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button
              size="sm"
              className="h-8"
              disabled={calculating || !calcTrainerId}
              onClick={handleCalculate}
            >
              {calculating ? "Расчёт..." : "Рассчитать"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Salary Table */}
      <DataTable
        columns={columns}
        data={salaries}
        loading={loading}
        error={error}
        emptyIcon={Banknote}
        emptyTitle="Нет данных о зарплатах"
        emptyDescription="Рассчитайте зарплату для тренера, чтобы данные появились здесь"
      />

      {/* Pay Confirm Dialog */}
      <ConfirmDialog
        open={payConfirmOpen}
        onOpenChange={setPayConfirmOpen}
        title="Выплатить зарплату"
        description="Подтвердите выплату зарплаты. Статус будет изменён на «Выплачена»."
        confirmText="Выплатить"
        onConfirm={handleMarkPaid}
      />
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────

export default function FinancePage() {
  useAuth();

  return (
    <div className="mx-auto max-w-6xl p-4 md:p-6 flex flex-col gap-6">
      <h1 className="text-lg font-semibold">Финансы</h1>

      <Tabs defaultValue="revenue" className="space-y-4">
        <TabsList>
          <TabsTrigger value="revenue">Доходы</TabsTrigger>
          <TabsTrigger value="payments">Платежи</TabsTrigger>
          <TabsTrigger value="salaries">Зарплаты</TabsTrigger>
        </TabsList>
        <TabsContent value="revenue">
          <RevenueTab />
        </TabsContent>
        <TabsContent value="payments">
          <PaymentsTab />
        </TabsContent>
        <TabsContent value="salaries">
          <SalariesTab />
        </TabsContent>
      </Tabs>

      <ChatEntryButton context="Я на странице финансов. Помоги разобраться с доходами, платежами или зарплатами." />
    </div>
  );
}
