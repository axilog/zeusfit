"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  TrendingUp,
  Plus,
  Pencil,
  Trash2,
  Target,
  Loader2,
  X,
} from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/empty-state";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { SkeletonCard } from "@/components/skeletons";
import { useAuth } from "@/components/auth-guard";
import { api, ApiError } from "@/lib/api-client";
import { useApiData } from "@/hooks/use-api-data";
import { formatDate, formatDateShort } from "@/lib/format";
import { getErrorMessage } from "@/lib/error-messages";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import type { ProgressLogOut, ProgressLogCreate, PaginatedResponse } from "@/lib/types";

// ── Hook ──────────────────────────────────────────────────────────────────

// ── Period filter ─────────────────────────────────────────────────────────

type Period = "1m" | "3m" | "6m" | "all";
const PERIODS: { value: Period; label: string }[] = [
  { value: "1m", label: "1 мес" },
  { value: "3m", label: "3 мес" },
  { value: "6m", label: "6 мес" },
  { value: "all", label: "Всё" },
];

function filterByPeriod(logs: ProgressLogOut[], period: Period): ProgressLogOut[] {
  if (period === "all") return logs;
  const now = new Date();
  const months = period === "1m" ? 1 : period === "3m" ? 3 : 6;
  const cutoff = new Date(now.getFullYear(), now.getMonth() - months, now.getDate());
  return logs.filter((l) => new Date(l.log_date) >= cutoff);
}

// ── Measurements labels ──────────────────────────────────────────────────

const MEASUREMENT_LABELS: Record<string, string> = {
  chest: "Грудь",
  waist: "Талия",
  hips: "Бёдра",
  bicep: "Бицепс",
  thigh: "Бедро",
  calf: "Голень",
};

// ── Page ──────────────────────────────────────────────────────────────────

export default function ProgressPage() {
  const { role } = useAuth();
  const router = useRouter();
  const isStaff = role === "admin" || role === "superadmin";
  useEffect(() => { if (isStaff) router.replace("/dashboard"); }, [isStaff, router]);

  const [page, setPage] = useState(1);
  const [allLogs, setAllLogs] = useState<ProgressLogOut[]>([]);
  const [hasMore, setHasMore] = useState(false);

  const { data: pageData, loading, refetch } = useApiData<PaginatedResponse<ProgressLogOut>>(
    () => api.paginated("/progress/my", page, 20),
    [page]
  );

  useEffect(() => {
    if (pageData) {
      if (page === 1) {
        setAllLogs(pageData.items);
      } else {
        setAllLogs((prev) => [...prev, ...pageData.items]);
      }
      setHasMore(pageData.page < pageData.pages);
    }
  }, [pageData, page]);

  const [period, setPeriod] = useState<Period>("3m");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editLog, setEditLog] = useState<ProgressLogOut | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Form state
  const [form, setForm] = useState({
    log_date: new Date().toISOString().split("T")[0],
    weight: "",
    notes: "",
    measurements: [] as { key: string; value: string }[],
  });

  function openCreate() {
    setEditLog(null);
    setForm({
      log_date: new Date().toISOString().split("T")[0],
      weight: "",
      notes: "",
      measurements: [],
    });
    setDialogOpen(true);
  }

  function openEdit(log: ProgressLogOut) {
    setEditLog(log);
    const measurements = log.measurements
      ? Object.entries(log.measurements).map(([key, value]) => ({
          key,
          value: String(value),
        }))
      : [];
    setForm({
      log_date: log.log_date,
      weight: log.weight != null ? String(log.weight) : "",
      notes: log.notes ?? "",
      measurements,
    });
    setDialogOpen(true);
  }

  async function handleSave() {
    setSaving(true);
    try {
      const measurementsObj: Record<string, number> = {};
      for (const m of form.measurements) {
        if (m.key.trim() && m.value.trim()) {
          measurementsObj[m.key.trim()] = parseFloat(m.value);
        }
      }

      const body: ProgressLogCreate = {
        log_date: form.log_date,
        weight: form.weight ? parseFloat(form.weight) : null,
        measurements: Object.keys(measurementsObj).length > 0 ? measurementsObj : null,
        notes: form.notes || null,
      };

      if (editLog) {
        await api.patch(`/progress/${editLog.id}`, body);
        toast.success("Запись обновлена");
      } else {
        await api.post("/progress", body);
        toast.success("Запись добавлена");
      }
      setDialogOpen(false);
      setPage(1);
      refetch();
    } catch (e) {
      if (e instanceof ApiError) toast.error(getErrorMessage(e.errorCode));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deleteId) return;
    try {
      await api.delete(`/progress/${deleteId}`);
      toast.success("Запись удалена");
      setDeleteId(null);
      setPage(1);
      refetch();
    } catch (e) {
      if (e instanceof ApiError) toast.error(getErrorMessage(e.errorCode));
    }
  }

  function addMeasurement() {
    setForm((f) => ({
      ...f,
      measurements: [...f.measurements, { key: "", value: "" }],
    }));
  }

  function removeMeasurement(index: number) {
    setForm((f) => ({
      ...f,
      measurements: f.measurements.filter((_, i) => i !== index),
    }));
  }

  function updateMeasurement(index: number, field: "key" | "value", val: string) {
    setForm((f) => ({
      ...f,
      measurements: f.measurements.map((m, i) =>
        i === index ? { ...m, [field]: val } : m
      ),
    }));
  }

  // Chart data
  const sortedLogs = [...allLogs].sort(
    (a, b) => new Date(a.log_date).getTime() - new Date(b.log_date).getTime()
  );
  const filteredForChart = filterByPeriod(sortedLogs, period).filter((l) => l.weight != null);
  const chartData = filteredForChart.map((l) => ({
    date: formatDateShort(l.log_date),
    weight: l.weight,
  }));

  // Display logs (newest first)
  const displayLogs = [...allLogs].sort(
    (a, b) => new Date(b.log_date).getTime() - new Date(a.log_date).getTime()
  );

  return (
    <div className="mx-auto max-w-4xl p-4 md:p-6 flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">Прогресс</h1>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" asChild>
            <Link href="/progress/goals">
              <Target data-icon="inline-start" />
              Цели
            </Link>
          </Button>
          <Button size="sm" onClick={openCreate} className="hidden md:flex">
            <Plus data-icon="inline-start" />
            Добавить
          </Button>
        </div>
      </div>

      {/* Chart */}
      {loading && !allLogs.length ? (
        <Skeleton className="h-[200px] md:h-[300px] w-full rounded-lg" />
      ) : chartData.length > 0 ? (
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Вес (кг)
              </CardTitle>
              <div className="flex items-center gap-1">
                {PERIODS.map((p) => (
                  <button
                    key={p.value}
                    onClick={() => setPeriod(p.value)}
                    className={cn(
                      "px-2 py-1 text-xs rounded-md transition-colors",
                      period === p.value
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:bg-accent"
                    )}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-[200px] md:h-[300px] -ml-2">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 11 }}
                    className="text-muted-foreground"
                  />
                  <YAxis
                    domain={["dataMin - 2", "dataMax + 2"]}
                    tick={{ fontSize: 11 }}
                    className="text-muted-foreground"
                    width={40}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "hsl(var(--popover))",
                      border: "1px solid hsl(var(--border))",
                      borderRadius: "8px",
                      fontSize: "12px",
                    }}
                    labelStyle={{ color: "hsl(var(--foreground))" }}
                  />
                  <Line
                    type="monotone"
                    dataKey="weight"
                    stroke="hsl(var(--primary))"
                    strokeWidth={2}
                    dot={{ r: chartData.length === 1 ? 5 : 3, fill: "hsl(var(--primary))" }}
                    activeDot={{ r: 5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      ) : allLogs.length > 0 ? (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            Нет записей веса за выбранный период
          </CardContent>
        </Card>
      ) : null}

      {/* Log entries */}
      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-medium text-muted-foreground">Записи замеров</h2>

        {loading && !allLogs.length ? (
          <div className="flex flex-col gap-3">
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </div>
        ) : !allLogs.length ? (
          <EmptyState
            icon={TrendingUp}
            title="Нет записей прогресса"
            description="Добавьте первую запись замеров"
          />
        ) : (
          <div className="flex flex-col gap-2">
            {displayLogs.map((log) => (
              <Card key={log.id}>
                <CardContent className="py-3 px-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-col gap-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground">
                          {formatDate(log.log_date)}
                        </span>
                        {log.weight != null && (
                          <span className="text-sm font-semibold tabular-nums">
                            {log.weight} кг
                          </span>
                        )}
                      </div>
                      {log.measurements && Object.keys(log.measurements).length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {Object.entries(log.measurements).map(([key, val]) => (
                            <Badge key={key} variant="secondary" className="text-xs">
                              {MEASUREMENT_LABELS[key] ?? key}: {val} см
                            </Badge>
                          ))}
                        </div>
                      )}
                      {log.notes && (
                        <p className="text-xs text-muted-foreground truncate">
                          {log.notes}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8"
                        onClick={() => openEdit(log)}
                      >
                        <Pencil />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8 text-destructive"
                        onClick={() => setDeleteId(log.id)}
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}

            {hasMore && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => p + 1)}
                className="w-full"
              >
                Показать ещё
              </Button>
            )}
          </div>
        )}
      </section>

      {/* FAB on mobile */}
      <button
        onClick={openCreate}
        className="md:hidden fixed bottom-20 right-4 size-12 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-lg z-40"
      >
        <Plus className="size-5" />
      </button>

      {/* ── Add/Edit Dialog ──────────────────────────────────────────── */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-[440px] max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editLog ? "Редактировать запись" : "Добавить запись"}</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label>Дата *</Label>
              <Input
                type="date"
                value={form.log_date}
                max={new Date().toISOString().split("T")[0]}
                onChange={(e) => setForm((f) => ({ ...f, log_date: e.target.value }))}
              />
            </div>

            <div className="flex flex-col gap-2">
              <Label>Вес (кг)</Label>
              <Input
                type="number"
                step="0.1"
                placeholder="75.5"
                value={form.weight}
                onChange={(e) => setForm((f) => ({ ...f, weight: e.target.value }))}
              />
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <Label>Замеры (см)</Label>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={addMeasurement}
                >
                  <Plus data-icon="inline-start" />
                  Добавить
                </Button>
              </div>
              {form.measurements.map((m, i) => (
                <div key={i} className="flex items-center gap-2">
                  <Input
                    placeholder="Часть тела"
                    value={m.key}
                    onChange={(e) => updateMeasurement(i, "key", e.target.value)}
                    className="flex-1"
                  />
                  <Input
                    type="number"
                    step="0.1"
                    placeholder="см"
                    value={m.value}
                    onChange={(e) => updateMeasurement(i, "value", e.target.value)}
                    className="w-20"
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8 shrink-0"
                    onClick={() => removeMeasurement(i)}
                  >
                    <X />
                  </Button>
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-2">
              <Label>Заметка</Label>
              <textarea
                className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                placeholder="Самочувствие, тренировка..."
                value={form.notes}
                onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
              />
            </div>

            <Button onClick={handleSave} disabled={saving} className="w-full">
              {saving ? (
                <>
                  <Loader2 className="animate-spin" data-icon="inline-start" />
                  Сохранение...
                </>
              ) : editLog ? (
                "Сохранить"
              ) : (
                "Добавить"
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Delete Confirm ───────────────────────────────────────────── */}
      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={(open) => !open && setDeleteId(null)}
        title="Удалить запись?"
        description="Запись замеров будет удалена. Это действие нельзя отменить."
        confirmText="Удалить"
        onConfirm={handleDelete}
      />
    </div>
  );
}
