"use client";

import { useEffect, useState, useCallback } from "react";
import {
  Shield,
  ChevronDown,
  ChevronRight,
  Search,
  Filter,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/empty-state";
import { useAuth } from "@/components/auth-guard";
import { api, ApiError } from "@/lib/api-client";
import { getErrorMessage } from "@/lib/error-messages";
import { cn } from "@/lib/utils";
import type { AuditLogOut, PaginatedResponse, UserOut } from "@/lib/types";

// ── Action & Entity type maps ────────────────────────────────────────────

const ACTION_LABELS: Record<string, string> = {
  purchase_membership: "Покупка абонемента",
  cancel_membership: "Отмена абонемента",
  freeze_membership: "Заморозка",
  unfreeze_membership: "Разморозка",
  extend_membership: "Продление",
  block_user: "Блокировка",
  unblock_user: "Разблокировка",
  delete_user: "Удаление пользователя",
  update_settings: "Изменение настроек",
  create_user: "Создание пользователя",
  update_role: "Смена роли",
  topup_balance: "Пополнение баланса",
  checkin: "Check-in",
  purchase_service: "Покупка услуги",
  purchase_product: "Покупка товара",
  purchase_pt: "Покупка ПТ",
  mark_salary_paid: "Выплата зарплаты",
  excuse_session: "Пропуск ПТ",
};

const ENTITY_TYPE_LABELS: Record<string, string> = {
  user: "Пользователь",
  membership: "Абонемент",
  club_settings: "Настройки",
  payment: "Платёж",
  booking: "Запись",
  pt_session: "ПТ сессия",
  pt_package: "ПТ пакет",
  salary: "Зарплата",
  service_purchase: "Покупка услуги",
  product_purchase: "Покупка товара",
  checkin: "Check-in",
};

const ACTION_COLORS: Record<string, string> = {
  block_user: "destructive",
  delete_user: "destructive",
  cancel_membership: "destructive",
  update_settings: "secondary",
  create_user: "default",
  purchase_membership: "default",
};

// ── Expandable Row ───────────────────────────────────────────────────────

function AuditLogRow({ entry, actorName }: { entry: AuditLogOut; actorName?: string }) {
  const [expanded, setExpanded] = useState(false);

  const dateStr = new Date(entry.created_at).toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  return (
    <>
      <TableRow
        className="cursor-pointer hover:bg-muted/50"
        onClick={() => setExpanded(!expanded)}
      >
        <TableCell className="text-xs tabular-nums text-muted-foreground whitespace-nowrap">
          {dateStr}
        </TableCell>
        <TableCell className="text-sm">{actorName ?? entry.actor_id?.slice(0, 8) ?? "—"}</TableCell>
        <TableCell>
          <Badge variant={(ACTION_COLORS[entry.action] as "default" | "destructive" | "secondary") ?? "outline"}>
            {ACTION_LABELS[entry.action] ?? entry.action}
          </Badge>
        </TableCell>
        <TableCell className="text-sm">
          {ENTITY_TYPE_LABELS[entry.entity_type] ?? entry.entity_type}
        </TableCell>
        <TableCell className="font-mono text-xs text-muted-foreground max-w-[120px] truncate">
          {entry.entity_id?.slice(0, 8) ?? "—"}
        </TableCell>
        <TableCell className="w-8">
          {entry.details ? (
            expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />
          ) : null}
        </TableCell>
      </TableRow>
      {expanded && entry.details && (
        <TableRow>
          <TableCell colSpan={6} className="bg-muted/30 p-4">
            <div className="space-y-2">
              {entry.description && (
                <p className="text-sm text-muted-foreground">{entry.description}</p>
              )}
              <pre className="text-xs font-mono bg-background p-3 rounded-md overflow-x-auto whitespace-pre-wrap">
                {JSON.stringify(entry.details, null, 2)}
              </pre>
            </div>
          </TableCell>
        </TableRow>
      )}
    </>
  );
}

// ── Main ──────────────────────────────────────────────────────────────────

export default function AuditPage() {
  const { role } = useAuth();
  const [data, setData] = useState<PaginatedResponse<AuditLogOut> | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [actionFilter, setActionFilter] = useState("all");
  const [entityFilter, setEntityFilter] = useState("all");

  // Actor names cache
  const [actorNames, setActorNames] = useState<Record<string, string>>({});

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      let path = `/audit-log?page=${page}&per_page=20`;
      if (actionFilter !== "all") path += `&action=${actionFilter}`;
      if (entityFilter !== "all") path += `&entity_type=${entityFilter}`;
      const result = await api.get<PaginatedResponse<AuditLogOut>>(path);
      setData(result);

      // Resolve actor names
      const uniqueActorIds = [...new Set(result.items.map((i) => i.actor_id).filter(Boolean))];
      const unknownIds = uniqueActorIds.filter((id) => !actorNames[id]);
      if (unknownIds.length > 0) {
        const names: Record<string, string> = { ...actorNames };
        await Promise.allSettled(
          unknownIds.map(async (id) => {
            try {
              const u = await api.get<UserOut>(`/users/${id}`);
              names[id] = `${u.first_name} ${u.last_name ?? ""}`.trim();
            } catch {
              names[id] = id.slice(0, 8);
            }
          }),
        );
        setActorNames(names);
      }
    } catch (e) {
      // silent
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, actionFilter, entityFilter]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  if (role !== "superadmin") {
    return (
      <div className="p-6">
        <EmptyState icon={Shield} title="Доступ запрещён" description="Только для SUPERADMIN" />
      </div>
    );
  }

  const actionOptions = Object.keys(ACTION_LABELS);
  const entityOptions = Object.keys(ENTITY_TYPE_LABELS);

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-lg font-semibold text-foreground">Журнал аудита</h1>
        <p className="text-sm text-muted-foreground">Административные действия в системе</p>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-wrap gap-3 items-center">
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">Фильтры:</span>
            </div>
            <Select value={actionFilter} onValueChange={(v) => { setActionFilter(v); setPage(1); }}>
              <SelectTrigger className="w-[200px] h-9">
                <SelectValue placeholder="Действие" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Все действия</SelectItem>
                {actionOptions.map((a) => (
                  <SelectItem key={a} value={a}>{ACTION_LABELS[a]}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={entityFilter} onValueChange={(v) => { setEntityFilter(v); setPage(1); }}>
              <SelectTrigger className="w-[200px] h-9">
                <SelectValue placeholder="Тип сущности" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Все типы</SelectItem>
                {entityOptions.map((e) => (
                  <SelectItem key={e} value={e}>{ENTITY_TYPE_LABELS[e]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Table */}
      <Card>
        <CardContent className="pt-6">
          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 10 }).map((_, i) => (
                <div key={i} className="flex gap-4">
                  {Array.from({ length: 5 }).map((_, j) => (
                    <Skeleton key={j} className="h-8 flex-1" />
                  ))}
                </div>
              ))}
            </div>
          ) : !data?.items?.length ? (
            <EmptyState
              icon={Shield}
              title="Нет записей аудита"
              description="Действия будут фиксироваться автоматически"
            />
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="min-w-[160px]">Дата/время</TableHead>
                    <TableHead>Актор</TableHead>
                    <TableHead>Действие</TableHead>
                    <TableHead>Тип</TableHead>
                    <TableHead>Entity ID</TableHead>
                    <TableHead className="w-8" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.items.map((entry) => (
                    <AuditLogRow
                      key={entry.id}
                      entry={entry}
                      actorName={actorNames[entry.actor_id]}
                    />
                  ))}
                </TableBody>
              </Table>

              {/* Pagination */}
              {data.pages > 1 && (
                <div className="flex items-center justify-between mt-4 pt-4 border-t">
                  <p className="text-sm text-muted-foreground">
                    Страница {data.page} из {data.pages} ({data.total} записей)
                  </p>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page <= 1}
                      onClick={() => setPage(page - 1)}
                    >
                      Назад
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page >= data.pages}
                      onClick={() => setPage(page + 1)}
                    >
                      Вперёд
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
