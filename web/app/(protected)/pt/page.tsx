"use client";

import { useState } from "react";
import { Dumbbell, Package, ShieldCheck } from "lucide-react";
import { UserCell } from "@/components/user-cell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DataTable, type ColumnDef } from "@/components/data-table";
import { useAuth } from "@/components/auth-guard";
import { api, ApiError } from "@/lib/api-client";
import { useApiData } from "@/hooks/use-api-data";
import { formatDateShort, formatTime } from "@/lib/format";
import { getErrorMessage } from "@/lib/error-messages";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import type {
  PTPackageOut,
  PTSessionOut,
  PTSessionStatus,
  TrainerPublicOut,
  PaginatedResponse,
} from "@/lib/types";

// ── Hook ──────────────────────────────────────────────────────────────────

// ── Helpers ───────────────────────────────────────────────────────────────

function truncateId(id: string): string {
  return id.slice(0, 8) + "...";
}

const SESSION_STATUS_LABELS: Record<PTSessionStatus, string> = {
  scheduled: "Запланирована",
  completed: "Завершена",
  no_show: "Неявка",
  cancelled: "Отменена",
  late_cancel: "Поздняя отмена",
  excused: "Уваж. причина",
};

const SESSION_STATUS_COLORS: Record<PTSessionStatus, string> = {
  scheduled: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  completed: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
  no_show: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
  cancelled: "bg-muted text-muted-foreground",
  late_cancel: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300",
  excused: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300",
};

const EXCUSABLE_STATUSES: PTSessionStatus[] = ["no_show", "scheduled"];

// ── Packages Tab ──────────────────────────────────────────────────────────

function PackagesTab() {
  const [activeOnly, setActiveOnly] = useState(false);

  const { data: packagesRes, loading, error } = useApiData<PaginatedResponse<PTPackageOut>>(
    () => api.paginated("/personal-training/packages", 1, 100),
    [],
  );

  const packages = packagesRes?.items ?? [];
  const filtered = packages.filter((p) => (activeOnly ? p.is_active : true));

  const columns: ColumnDef<PTPackageOut>[] = [
    {
      key: "user_id",
      header: "Клиент",
      render: (row) => <UserCell userId={row.user_id} />,
    },
    {
      key: "total_sessions",
      header: "Всего",
      render: (row) => <span className="tabular-nums">{row.total_sessions}</span>,
    },
    {
      key: "remaining_sessions",
      header: "Осталось",
      render: (row) => <span className="tabular-nums">{row.remaining_sessions}</span>,
    },
    {
      key: "is_active",
      header: "Статус",
      render: (row) => (
        <Badge
          className={cn(
            "text-xs",
            row.is_active
              ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300"
              : "bg-muted text-muted-foreground",
          )}
        >
          {row.is_active ? "Активен" : "Истёк"}
        </Badge>
      ),
    },
    {
      key: "purchased_at",
      header: "Покупка",
      render: (row) => (
        <span className="text-xs text-muted-foreground">
          {formatDateShort(row.purchased_at)}
        </span>
      ),
    },
    {
      key: "expires_at",
      header: "Истекает",
      render: (row) => (
        <span className="text-xs text-muted-foreground">
          {formatDateShort(row.expires_at)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Switch
          id="active-only"
          checked={activeOnly}
          onCheckedChange={setActiveOnly}
        />
        <Label htmlFor="active-only" className="text-sm">
          Только активные
        </Label>
      </div>

      <DataTable
        columns={columns}
        data={filtered}
        loading={loading}
        error={error}
        emptyIcon={Package}
        emptyTitle="Нет пакетов"
        emptyDescription="Пакеты персональных тренировок появятся здесь"
      />
    </div>
  );
}

// ── Sessions Tab ──────────────────────────────────────────────────────────

function SessionsTab() {
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [trainerFilter, setTrainerFilter] = useState<string>("all");
  const [excuseDialogOpen, setExcuseDialogOpen] = useState(false);
  const [excuseSession, setExcuseSession] = useState<PTSessionOut | null>(null);
  const [excuseReason, setExcuseReason] = useState("");
  const [excuseLoading, setExcuseLoading] = useState(false);

  const { data: sessionsRes, loading, error, refetch } = useApiData<PaginatedResponse<PTSessionOut>>(
    () => api.paginated("/personal-training/sessions", 1, 100),
    [],
  );
  const sessions = sessionsRes?.items ?? [];

  const { data: trainers } = useApiData<TrainerPublicOut[]>(
    () => api.get("/trainers"),
    [],
  );

  const filtered = sessions.filter((s) => {
    if (statusFilter !== "all" && s.status !== statusFilter) return false;
    if (trainerFilter !== "all" && s.trainer_id !== trainerFilter) return false;
    return true;
  });

  function openExcuseDialog(session: PTSessionOut) {
    setExcuseSession(session);
    setExcuseReason("");
    setExcuseDialogOpen(true);
  }

  async function submitExcuse() {
    if (!excuseSession) return;
    setExcuseLoading(true);
    try {
      await api.post(`/personal-training/sessions/${excuseSession.id}/excuse`, {
        reason: excuseReason || undefined,
      });
      toast.success("Сессия отмечена как уважительная причина");
      setExcuseDialogOpen(false);
      refetch();
    } catch (e) {
      if (e instanceof ApiError) {
        toast.error(getErrorMessage(e.errorCode));
      } else {
        toast.error("Ошибка при обновлении сессии");
      }
    } finally {
      setExcuseLoading(false);
    }
  }

  const columns: ColumnDef<PTSessionOut>[] = [
    {
      key: "user_id",
      header: "Клиент",
      render: (row) => <UserCell userId={row.user_id} />,
    },
    {
      key: "trainer_name",
      header: "Тренер",
      render: (row) => (
        <span className="text-sm">{row.trainer_name ?? truncateId(row.trainer_id)}</span>
      ),
    },
    {
      key: "start_time",
      header: "Дата / время",
      render: (row) => (
        <span className="text-xs text-muted-foreground">
          {formatDateShort(row.start_time)}, {formatTime(row.start_time)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Статус",
      render: (row) => (
        <Badge className={cn("text-xs", SESSION_STATUS_COLORS[row.status])}>
          {SESSION_STATUS_LABELS[row.status] ?? row.status}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "",
      className: "w-[100px]",
      render: (row) =>
        EXCUSABLE_STATUSES.includes(row.status) ? (
          <Button
            variant="ghost"
            size="sm"
            className="h-7 text-xs"
            onClick={(e) => {
              e.stopPropagation();
              openExcuseDialog(row);
            }}
          >
            <ShieldCheck className="size-3.5 mr-1" />
            Excuse
          </Button>
        ) : null,
    },
  ];

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[180px] h-8 text-xs">
            <SelectValue placeholder="Статус" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Все статусы</SelectItem>
            {(Object.keys(SESSION_STATUS_LABELS) as PTSessionStatus[]).map((s) => (
              <SelectItem key={s} value={s}>
                {SESSION_STATUS_LABELS[s]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {trainers && trainers.length > 0 && (
          <Select value={trainerFilter} onValueChange={setTrainerFilter}>
            <SelectTrigger className="w-[180px] h-8 text-xs">
              <SelectValue placeholder="Тренер" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Все тренеры</SelectItem>
              {trainers.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.first_name} {t.last_name ?? ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      <DataTable
        columns={columns}
        data={filtered}
        loading={loading}
        error={error}
        emptyIcon={Dumbbell}
        emptyTitle="Нет сессий"
        emptyDescription="Персональные тренировки появятся здесь"
      />

      {/* Excuse Dialog */}
      <Dialog open={excuseDialogOpen} onOpenChange={setExcuseDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Уважительная причина</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Укажите причину для отметки сессии как уважительной причины.
            </p>
            <textarea
              className="w-full min-h-[80px] rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              placeholder="Причина (необязательно)"
              value={excuseReason}
              onChange={(e) => setExcuseReason(e.target.value)}
            />
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setExcuseDialogOpen(false)}
              >
                Отмена
              </Button>
              <Button
                size="sm"
                disabled={excuseLoading}
                onClick={submitExcuse}
              >
                {excuseLoading ? "Сохранение..." : "Подтвердить"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────

export default function PTPage() {
  useAuth();

  return (
    <div className="mx-auto max-w-6xl p-4 md:p-6 flex flex-col gap-6">
      <h1 className="text-lg font-semibold">Персональные тренировки</h1>

      <Tabs defaultValue="packages" className="space-y-4">
        <TabsList>
          <TabsTrigger value="packages">Пакеты</TabsTrigger>
          <TabsTrigger value="sessions">Сессии</TabsTrigger>
        </TabsList>
        <TabsContent value="packages">
          <PackagesTab />
        </TabsContent>
        <TabsContent value="sessions">
          <SessionsTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
