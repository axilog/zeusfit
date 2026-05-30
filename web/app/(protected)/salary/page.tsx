"use client";

import { useState } from "react";
import { Banknote, CheckCircle2, Clock, ChevronDown } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Button } from "@/components/ui/button";
import { MoneyDisplay } from "@/components/money-display";
import { EmptyState } from "@/components/empty-state";
import { SkeletonCard } from "@/components/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/components/auth-guard";
import { api } from "@/lib/api-client";
import { useApiData } from "@/hooks/use-api-data";
import { formatMoney, pluralize } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { SalaryOut } from "@/lib/types";

// ── Hook ──────────────────────────────────────────────────────────────────

// ── Helpers ───────────────────────────────────────────────────────────────

const MONTH_NAMES = [
  "Январь", "Февраль", "Март", "Апрель", "Май", "Июнь",
  "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь",
];

function monthLabel(year: number, month: number): string {
  return `${MONTH_NAMES[month - 1]} ${year}`;
}

const STATUS_LABELS: Record<string, string> = {
  calculated: "Рассчитана",
  paid: "Выплачена",
};

const STATUS_COLORS: Record<string, string> = {
  calculated: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  paid: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
};

// ── Page ──────────────────────────────────────────────────────────────────

export default function SalaryPage() {
  useAuth();

  const { data: salaries, loading } = useApiData<SalaryOut[]>(
    () => api.get("/trainers/me/salary"),
    []
  );

  const [historyOpen, setHistoryOpen] = useState(false);

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl p-4 md:p-6 flex flex-col gap-6">
        <h1 className="text-lg font-semibold">Зарплата</h1>
        <Skeleton className="h-[240px] rounded-xl" />
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  if (!salaries?.length) {
    return (
      <div className="mx-auto max-w-2xl p-4 md:p-6 flex flex-col gap-6">
        <h1 className="text-lg font-semibold">Зарплата</h1>
        <EmptyState
          icon={Banknote}
          title="Нет данных о зарплате"
          description="Данные появятся после первого расчёта"
        />
      </div>
    );
  }

  // Sort descending: newest first
  const sorted = [...salaries].sort((a, b) =>
    a.year !== b.year ? b.year - a.year : b.month - a.month
  );

  const current = sorted[0];
  const history = sorted.slice(1);

  return (
    <div className="mx-auto max-w-2xl p-4 md:p-6 flex flex-col gap-6">
      <h1 className="text-lg font-semibold">Зарплата</h1>

      {/* ── Current month card ───────────────────────────────────────── */}
      <Card className="overflow-hidden">
        <CardHeader className="pb-3 bg-muted/40">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">
              {monthLabel(current.year, current.month)}
            </CardTitle>
            <Badge className={cn("text-xs", STATUS_COLORS[current.status])}>
              {current.status === "paid" ? (
                <CheckCircle2 className="size-3 mr-1" />
              ) : (
                <Clock className="size-3 mr-1" />
              )}
              {STATUS_LABELS[current.status] ?? current.status}
            </Badge>
          </div>
          {current.paid_date && (
            <p className="text-xs text-muted-foreground">
              Выплачена:{" "}
              {new Intl.DateTimeFormat("ru-RU", {
                day: "numeric",
                month: "long",
                year: "numeric",
              }).format(new Date(current.paid_date))}
            </p>
          )}
        </CardHeader>

        <CardContent className="pt-4 flex flex-col gap-4">
          {/* Breakdown */}
          <div className="flex flex-col gap-2">
            <SalaryRow
              label="Базовая ставка"
              value={current.base_amount}
            />
            <SalaryRow
              label={`Групповые занятия (${current.group_classes_count} ${pluralize(current.group_classes_count, "занятие", "занятия", "занятий")})`}
              value={current.group_bonus_amount}
              positive
            />
            <SalaryRow
              label={`Персональные тренировки (${current.pt_sessions_count} ${pluralize(current.pt_sessions_count, "сессия", "сессии", "сессий")})`}
              value={current.pt_bonus_amount}
              positive
            />
          </div>

          <Separator />

          {/* Total */}
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold">Итого</span>
            <MoneyDisplay
              amount={current.total_amount}
              className="text-2xl font-bold"
            />
          </div>
        </CardContent>
      </Card>

      {/* ── History ──────────────────────────────────────────────────── */}
      {history.length > 0 && (
        <Collapsible open={historyOpen} onOpenChange={setHistoryOpen}>
          <CollapsibleTrigger asChild>
            <Button variant="ghost" className="w-full justify-between">
              <span className="text-sm font-medium">
                История ({history.length} {pluralize(history.length, "месяц", "месяца", "месяцев")})
              </span>
              <ChevronDown
                className={cn(
                  "size-4 text-muted-foreground transition-transform",
                  historyOpen && "rotate-180"
                )}
              />
            </Button>
          </CollapsibleTrigger>
          <CollapsibleContent className="flex flex-col gap-2 mt-2">
            {history.map((salary) => (
              <SalaryHistoryCard key={salary.id} salary={salary} />
            ))}
          </CollapsibleContent>
        </Collapsible>
      )}
    </div>
  );
}

// ── Sub-components ────────────────────────────────────────────────────────

function SalaryRow({
  label,
  value,
  positive,
}: {
  label: string;
  value: number;
  positive?: boolean;
}) {
  return (
    <div className="flex items-center justify-between text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span
        className={cn(
          "tabular-nums font-medium",
          positive && value > 0 && "text-green-600 dark:text-green-400"
        )}
      >
        {positive && value > 0 ? "+" : ""}
        {formatMoney(value)}
      </span>
    </div>
  );
}

function SalaryHistoryCard({ salary }: { salary: SalaryOut }) {
  const [open, setOpen] = useState(false);

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <Card>
        <CollapsibleTrigger asChild>
          <CardContent className="flex items-center justify-between py-3 px-4 cursor-pointer hover:bg-accent/50 transition-colors rounded-xl">
            <div className="flex items-center gap-3 min-w-0">
              <span className="text-sm font-medium">
                {monthLabel(salary.year, salary.month)}
              </span>
              <Badge className={cn("text-xs", STATUS_COLORS[salary.status])}>
                {STATUS_LABELS[salary.status] ?? salary.status}
              </Badge>
            </div>
            <div className="flex items-center gap-2">
              <MoneyDisplay amount={salary.total_amount} className="text-sm font-semibold" />
              <ChevronDown
                className={cn(
                  "size-4 text-muted-foreground transition-transform shrink-0",
                  open && "rotate-180"
                )}
              />
            </div>
          </CardContent>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <CardContent className="pt-0 px-4 pb-3 flex flex-col gap-1.5 border-t border-border mx-4 mt-0">
            <SalaryRow label="Базовая ставка" value={salary.base_amount} />
            <SalaryRow
              label={`Групповые (${salary.group_classes_count})`}
              value={salary.group_bonus_amount}
              positive
            />
            <SalaryRow
              label={`ПТ-сессии (${salary.pt_sessions_count})`}
              value={salary.pt_bonus_amount}
              positive
            />
          </CardContent>
        </CollapsibleContent>
      </Card>
    </Collapsible>
  );
}
