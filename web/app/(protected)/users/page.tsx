"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Users, UserPlus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { getAvatarUrl } from "@/components/profile/helpers";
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
import { DataTable, type ColumnDef } from "@/components/data-table";
import { useAuth } from "@/components/auth-guard";
import { api, ApiError } from "@/lib/api-client";
import { useApiData } from "@/hooks/use-api-data";
import { formatDate } from "@/lib/format";
import { getErrorMessage } from "@/lib/error-messages";
import { handlePhoneInput, normalizePhone } from "@/lib/phone";
import { toast } from "sonner";
import type {
  UserOut,
  UserAdminCreate,
  MembershipOut,
  PaginatedResponse,
  UserRole,
  Gender,
} from "@/lib/types";

// ── Hook ──────────────────────────────────────────────────────────────────

// ── Helpers ─────────────────────────────────────────────────────────────

function getInitials(first: string, last?: string | null): string {
  return `${first[0] ?? ""}${last?.[0] ?? ""}`.toUpperCase();
}

const ROLE_LABELS: Record<UserRole, string> = {
  client: "Клиент",
  trainer: "Тренер",
  admin: "Администратор",
  superadmin: "Суперадмин",
};

const ROLE_COLORS: Record<UserRole, string> = {
  client: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  trainer: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300",
  admin: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300",
  superadmin: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
};

const STATUS_LABELS: Record<string, string> = {
  active: "Активен",
  blocked: "Заблокирован",
};

// ── Columns factory ─────────────────────────────────────────────────────

function getColumns(membershipMap: Map<string, MembershipOut>): ColumnDef<UserOut>[] {
  return [
    {
      key: "name",
      header: "Пользователь",
      render: (row) => (
        <div className="flex items-center gap-3">
          <Avatar className="size-8">
            {getAvatarUrl(row.photo_url) ? (
              <img src={getAvatarUrl(row.photo_url)!} alt="" className="size-full object-cover rounded-full" />
            ) : (
              <AvatarFallback className="text-xs">
                {getInitials(row.first_name, row.last_name)}
              </AvatarFallback>
            )}
          </Avatar>
          <div className="flex flex-col min-w-0">
            <span className="text-sm font-medium truncate">
              {row.first_name} {row.last_name}
            </span>
            <span className="text-xs text-muted-foreground tabular-nums">{row.phone}</span>
          </div>
        </div>
      ),
    },
    {
      key: "membership",
      header: "Абонемент",
      className: "w-[140px] hidden sm:table-cell",
      render: (row) => {
        const m = membershipMap.get(row.id);
        if (!m) return <span className="text-xs text-muted-foreground">—</span>;
        const color = m.status === "active"
          ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300"
          : m.status === "frozen"
            ? "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300"
            : "bg-muted text-muted-foreground";
        return (
          <div className="flex flex-col gap-0.5">
            <Badge className={`text-xs ${color}`}>
              {m.status === "active" ? "Активен" : m.status === "frozen" ? "Заморожен" : "Истёк"}
            </Badge>
            <span className="text-[10px] text-muted-foreground truncate">{m.level_name}</span>
          </div>
        );
      },
    },
    {
      key: "role",
      header: "Роль",
      className: "w-[130px]",
      render: (row) => (
        <Badge className={ROLE_COLORS[row.role]}>{ROLE_LABELS[row.role]}</Badge>
      ),
    },
    {
      key: "status",
      header: "Статус",
      className: "w-[130px] hidden md:table-cell",
      render: (row) => (
        <Badge
          className={
            row.status === "active"
              ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300"
              : "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300"
          }
        >
          {STATUS_LABELS[row.status] ?? row.status}
        </Badge>
      ),
    },
    {
      key: "created_at",
      header: "Регистрация",
      sortable: true,
      className: "hidden lg:table-cell w-[150px]",
      accessorFn: (row) => new Date(row.created_at).getTime(),
      render: (row) => (
        <span className="text-sm text-muted-foreground">{formatDate(row.created_at)}</span>
      ),
    },
  ];
}

// ── Page ─────────────────────────────────────────────────────────────────

export default function UsersPage() {
  const { role } = useAuth();
  const router = useRouter();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [createOpen, setCreateOpen] = useState(false);

  const buildPath = useCallback(() => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (roleFilter !== "all") params.set("role", roleFilter);
    if (statusFilter !== "all") params.set("status", statusFilter);
    params.set("page", String(page));
    params.set("per_page", "20");
    return `/users?${params.toString()}`;
  }, [search, roleFilter, statusFilter, page]);

  const { data, loading, error, refetch } = useApiData<PaginatedResponse<UserOut>>(
    () => api.get(buildPath()),
    [buildPath],
  );

  // Fetch active memberships to show status in table
  const [membershipMap, setMembershipMap] = useState<Map<string, MembershipOut>>(new Map());
  useEffect(() => {
    api.paginated<MembershipOut>("/memberships", 1, 500)
      .then((res) => {
        const map = new Map<string, MembershipOut>();
        for (const m of res.items) {
          // Keep the most relevant membership per user (active > frozen > other)
          const existing = map.get(m.user_id);
          if (!existing || (m.status === "active" && existing.status !== "active")) {
            map.set(m.user_id, m);
          }
        }
        setMembershipMap(map);
      })
      .catch(() => {});
  }, []);

  const columns = useMemo(() => getColumns(membershipMap), [membershipMap]);

  // Reset page when filters change
  useEffect(() => { setPage(1); }, [search, roleFilter, statusFilter]);

  return (
    <div className="mx-auto max-w-6xl p-4 md:p-6 flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">Пользователи</h1>
        <Button size="sm" onClick={() => setCreateOpen(true)}>
          <UserPlus data-icon="inline-start" />
          Создать
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <Select value={roleFilter} onValueChange={setRoleFilter}>
          <SelectTrigger className="w-[150px] h-8 text-sm">
            <SelectValue placeholder="Роль" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Все роли</SelectItem>
            <SelectItem value="client">Клиент</SelectItem>
            <SelectItem value="trainer">Тренер</SelectItem>
            <SelectItem value="admin">Администратор</SelectItem>
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-[150px] h-8 text-sm">
            <SelectValue placeholder="Статус" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Все статусы</SelectItem>
            <SelectItem value="active">Активен</SelectItem>
            <SelectItem value="blocked">Заблокирован</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      <DataTable
        columns={columns}
        data={data?.items ?? []}
        onSearch={setSearch}
        searchPlaceholder="Поиск по имени или телефону..."
        onRowClick={(row) => router.push(`/users/${row.id}`)}
        loading={loading}
        error={error}
        emptyIcon={Users}
        emptyTitle="Пользователи не найдены"
        emptyDescription="Попробуйте изменить фильтры или поисковый запрос"
        pagination={
          data
            ? { page: data.page, pageSize: data.per_page, total: data.total }
            : undefined
        }
        onPageChange={setPage}
      />

      {/* Create dialog */}
      <CreateUserDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        currentRole={role}
        onCreated={() => {
          refetch();
          setCreateOpen(false);
        }}
      />
    </div>
  );
}

// ── Create User Dialog ──────────────────────────────────────────────────

function CreateUserDialog({
  open,
  onOpenChange,
  currentRole,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentRole: UserRole | null;
  onCreated: () => void;
}) {
  const [form, setForm] = useState({
    phone: "",
    password: "",
    first_name: "",
    last_name: "",
    gender: "male" as Gender,
    date_of_birth: "",
    role: "client" as UserRole,
  });
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const update = (field: string, value: string) => {
    setForm((f) => ({ ...f, [field]: value }));
    setFormError(null);
  };

  const handleSubmit = async () => {
    if (!form.phone || !form.password || !form.first_name || !form.last_name || !form.date_of_birth) {
      setFormError("Заполните все обязательные поля");
      return;
    }
    const phoneE164 = normalizePhone(form.phone);
    if (!phoneE164) {
      setFormError("Введите корректный номер телефона");
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      const body: UserAdminCreate = {
        phone: phoneE164,
        password: form.password,
        first_name: form.first_name,
        last_name: form.last_name,
        gender: form.gender,
        date_of_birth: form.date_of_birth,
        role: form.role,
      };
      await api.post("/users", body);
      toast.success("Пользователь создан");
      setForm({
        phone: "",
        password: "",
        first_name: "",
        last_name: "",
        gender: "male",
        date_of_birth: "",
        role: "client",
      });
      onCreated();
    } catch (e) {
      if (e instanceof ApiError) {
        if (e.errorCode === "ALREADY_EXISTS") {
          setFormError("Телефон уже зарегистрирован");
        } else {
          setFormError(getErrorMessage(e.errorCode));
        }
      } else {
        setFormError("Произошла ошибка. Попробуйте позже");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Новый пользователь</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-4 mt-2">
          <div className="space-y-1.5">
            <Label htmlFor="cu-phone">Телефон *</Label>
            <Input
              id="cu-phone"
              type="tel"
              inputMode="tel"
              placeholder="+7 (900) 123-45-67"
              value={form.phone}
              onChange={(e) => update("phone", handlePhoneInput(e.target.value, form.phone))}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cu-password">Пароль *</Label>
            <Input
              id="cu-password"
              type="password"
              value={form.password}
              onChange={(e) => update("password", e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="cu-first">Имя *</Label>
              <Input
                id="cu-first"
                value={form.first_name}
                onChange={(e) => update("first_name", e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cu-last">Фамилия *</Label>
              <Input
                id="cu-last"
                value={form.last_name}
                onChange={(e) => update("last_name", e.target.value)}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Пол *</Label>
              <Select
                value={form.gender}
                onValueChange={(v) => update("gender", v)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="male">Мужской</SelectItem>
                  <SelectItem value="female">Женский</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cu-dob">Дата рождения *</Label>
              <Input
                id="cu-dob"
                type="date"
                value={form.date_of_birth}
                onChange={(e) => update("date_of_birth", e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Роль *</Label>
            <Select
              value={form.role}
              onValueChange={(v) => update("role", v)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="client">Клиент</SelectItem>
                <SelectItem value="trainer">Тренер</SelectItem>
                {currentRole === "superadmin" && (
                  <SelectItem value="admin">Администратор</SelectItem>
                )}
              </SelectContent>
            </Select>
          </div>

          {formError && (
            <p className="text-sm text-destructive">{formError}</p>
          )}

          <Button onClick={handleSubmit} disabled={submitting} className="w-full">
            {submitting ? "Создание..." : "Создать пользователя"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
