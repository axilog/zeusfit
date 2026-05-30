"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { CreditCard } from "lucide-react";
import { UserCell } from "@/components/user-cell";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DataTable, type ColumnDef } from "@/components/data-table";
import { useAuth } from "@/components/auth-guard";
import { api } from "@/lib/api-client";
import { useApiData } from "@/hooks/use-api-data";
import { formatDateShort, pluralize } from "@/lib/format";
import { getErrorMessage } from "@/lib/error-messages";
import { cn } from "@/lib/utils";
import type { MembershipOut, PaginatedResponse, MembershipStatus } from "@/lib/types";

// ── Hook ──────────────────────────────────────────────────────────────────

// ── Helpers ───────────────────────────────────────────────────────────────

const STATUS_LABELS: Record<MembershipStatus, string> = {
  active: "Активен",
  frozen: "Заморожен",
  expired: "Истёк",
  cancelled: "Отменён",
};

const STATUS_COLORS: Record<MembershipStatus, string> = {
  active: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
  frozen: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  expired: "bg-muted text-muted-foreground",
  cancelled: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
};

function daysRemaining(endDate: string): number {
  return Math.max(0, Math.ceil((new Date(endDate).getTime() - Date.now()) / 86400000));
}

// ── Page ──────────────────────────────────────────────────────────────────

export default function MembershipsPage() {
  useAuth();
  const router = useRouter();

  const [page, setPage] = useState(1);
  const perPage = 20;

  const { data, loading, error } = useApiData<PaginatedResponse<MembershipOut>>(
    () => api.paginated<MembershipOut>("/memberships", page, perPage),
    [page],
  );

  const [statusFilter, setStatusFilter] = useState<MembershipStatus | "all">("all");
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    if (!data) return [];
    let items = data.items;
    if (statusFilter !== "all") {
      items = items.filter((m) => m.status === statusFilter);
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      items = items.filter(
        (m) =>
          (m.level_name ?? "").toLowerCase().includes(q) ||
          (m.window_name ?? "").toLowerCase().includes(q) ||
          (m.duration_name ?? "").toLowerCase().includes(q),
      );
    }
    return items;
  }, [data, statusFilter, search]);

  const columns: ColumnDef<MembershipOut>[] = useMemo(
    () => [
      {
        key: "user_id",
        header: "Клиент",
        render: (row) => <UserCell userId={row.user_id} />,
      },
      {
        key: "level_name",
        header: "Уровень",
        render: (row) => (
          <div className="flex flex-col">
            <span className="font-medium text-sm">{row.level_name ?? "—"}</span>
            <span className="text-xs text-muted-foreground">{row.window_name ?? "—"}</span>
          </div>
        ),
      },
      {
        key: "status",
        header: "Статус",
        render: (row) => (
          <Badge variant="secondary" className={cn("text-xs", STATUS_COLORS[row.status])}>
            {STATUS_LABELS[row.status]}
          </Badge>
        ),
      },
      {
        key: "start_date",
        header: "Начало",
        render: (row) => (
          <span className="text-sm tabular-nums">{formatDateShort(row.start_date)}</span>
        ),
      },
      {
        key: "end_date",
        header: "Конец",
        render: (row) => (
          <span className="text-sm tabular-nums">{formatDateShort(row.end_date)}</span>
        ),
      },
      {
        key: "days_remaining",
        header: "Осталось дней",
        className: "text-right",
        render: (row) => {
          const days = daysRemaining(row.end_date);
          return (
            <span className="text-sm tabular-nums">
              {row.status === "active" || row.status === "frozen"
                ? `${days} ${pluralize(days, "день", "дня", "дней")}`
                : "—"}
            </span>
          );
        },
      },
    ],
    [],
  );

  return (
    <div className="mx-auto max-w-6xl p-4 md:p-6 flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">Абонементы</h1>
        {data && (
          <span className="text-sm text-muted-foreground tabular-nums">
            Всего: {data.total}
          </span>
        )}
      </div>

      {/* Status filter */}
      <div className="flex items-center gap-3">
        <Select
          value={statusFilter}
          onValueChange={(v) => setStatusFilter(v as MembershipStatus | "all")}
        >
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Все статусы" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Все статусы</SelectItem>
            <SelectItem value="active">Активен</SelectItem>
            <SelectItem value="frozen">Заморожен</SelectItem>
            <SelectItem value="expired">Истёк</SelectItem>
            <SelectItem value="cancelled">Отменён</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <DataTable
        columns={columns}
        data={filtered}
        searchPlaceholder="Поиск по уровню или окну..."
        onSearch={setSearch}
        onRowClick={(row) => router.push(`/memberships/${row.id}`)}
        pagination={
          data
            ? { page: data.page, pageSize: data.per_page, total: data.total }
            : undefined
        }
        onPageChange={setPage}
        loading={loading}
        error={error ? getErrorMessage(error) : undefined}
        emptyIcon={CreditCard}
        emptyTitle="Нет абонементов"
        emptyDescription="Абонементы появятся после оформления"
      />
    </div>
  );
}
