"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import { ArrowLeft, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DataTable, type ColumnDef } from "@/components/data-table";
import { useAuth } from "@/components/auth-guard";
import { api } from "@/lib/api-client";
import { useApiData } from "@/hooks/use-api-data";
import { formatTime } from "@/lib/format";
import type { CheckInOut } from "@/lib/types";

// ── Hook ──────────────────────────────────────────────────────────────────

// ── Columns ─────────────────────────────────────────────────────────────

const columns: ColumnDef<CheckInOut>[] = [
  {
    key: "checked_in_at",
    header: "Время",
    sortable: true,
    className: "w-[100px]",
    accessorFn: (row) => new Date(row.checked_in_at).getTime(),
    render: (row) => (
      <span className="tabular-nums text-sm">{formatTime(row.checked_in_at)}</span>
    ),
  },
  {
    key: "user_name",
    header: "Клиент",
    render: (row) => (
      <span className="text-sm font-medium">{row.user_name ?? "Клиент"}</span>
    ),
  },
  {
    key: "bonus_awarded",
    header: "Бонус",
    className: "w-[100px]",
    render: (row) =>
      row.bonus_awarded ? (
        <Badge className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300">
          Да
        </Badge>
      ) : (
        <Badge variant="secondary">Нет</Badge>
      ),
  },
];

// ── Page ─────────────────────────────────────────────────────────────────

export default function CheckinsPage() {
  useAuth();

  const { data: checkins, loading, error } = useApiData<CheckInOut[]>(
    () => api.get("/check-in/today"),
    [],
  );

  const [search, setSearch] = useState("");

  const sorted = useMemo(() => {
    const items = checkins ?? [];
    return [...items].sort(
      (a, b) => new Date(b.checked_in_at).getTime() - new Date(a.checked_in_at).getTime(),
    );
  }, [checkins]);

  const filtered = useMemo(() => {
    if (!search) return sorted;
    const q = search.toLowerCase();
    return sorted.filter((ci) =>
      (ci.user_name ?? "").toLowerCase().includes(q),
    );
  }, [sorted, search]);

  return (
    <div className="mx-auto max-w-4xl p-4 md:p-6 flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" asChild className="-ml-2">
            <Link href="/reception"><ArrowLeft className="size-4" /></Link>
          </Button>
          <h1 className="text-lg font-semibold">Check-in сегодня</h1>
        </div>
        {checkins && (
          <span className="text-sm text-muted-foreground tabular-nums">
            {checkins.length}
          </span>
        )}
      </div>

      <DataTable
        columns={columns}
        data={filtered}
        onSearch={setSearch}
        searchPlaceholder="Поиск по имени..."
        loading={loading}
        error={error}
        emptyIcon={LogIn}
        emptyTitle="Сегодня ещё нет check-in'ов"
        emptyDescription="Check-in'ы клиентов появятся здесь"
      />
    </div>
  );
}
