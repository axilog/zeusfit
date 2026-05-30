"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  CreditCard,
  LogIn,
  Snowflake,
  Shield,
  Ban,
  Trash2,
  CheckCircle,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { MoneyDisplay } from "@/components/money-display";
import { EmptyState } from "@/components/empty-state";
import { SkeletonCard } from "@/components/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/components/auth-guard";
import { api, ApiError } from "@/lib/api-client";
import { useApiData } from "@/hooks/use-api-data";
import {
  formatDate,
  formatDateShort,
  formatTime,
  formatMoney,
  formatBonuses,
} from "@/lib/format";
import { getErrorMessage } from "@/lib/error-messages";
import { formatPhone, handlePhoneInput, normalizePhone } from "@/lib/phone";
import { getAvatarUrl } from "@/components/profile/helpers";
import { toast } from "sonner";
import type {
  UserOut,
  UserAdminUpdate,
  MembershipOut,
  PaymentOut,
  CheckInOut,
  PaginatedResponse,
  UserRole,
  Gender,
} from "@/lib/types";

const CHARGE_TYPES = new Set([
  "membership_purchase", "pt_package_purchase", "service_purchase",
  "product_purchase", "membership_extend",
]);

function signedAmount(p: PaymentOut): number {
  return CHARGE_TYPES.has(p.type) ? -p.amount : p.amount;
}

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

const GENDER_LABELS: Record<string, string> = {
  male: "Мужской",
  female: "Женский",
};

const MEMBERSHIP_STATUS_LABELS: Record<string, string> = {
  active: "Активен",
  frozen: "Заморожен",
  expired: "Истёк",
  cancelled: "Отменён",
};

const MEMBERSHIP_STATUS_COLORS: Record<string, string> = {
  active: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
  frozen: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  expired: "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300",
  cancelled: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
};

// ── Page ─────────────────────────────────────────────────────────────────

export default function UserDetailPage() {
  const { role: currentRole } = useAuth();
  const params = useParams();
  const router = useRouter();
  const userId = params.id as string;

  const { data: user, loading, error, refetch } = useApiData<UserOut>(
    () => api.get(`/users/${userId}`),
    [userId],
  );

  useEffect(() => {
    if (error === "NOT_FOUND") {
      toast.error("Пользователь не найден");
      router.push("/users");
    }
  }, [error, router]);

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl p-4 md:p-6 flex flex-col gap-6">
        <div className="flex items-center gap-4">
          <Skeleton className="size-20 rounded-full" />
          <div className="flex flex-col gap-2">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="mx-auto max-w-5xl p-4 md:p-6 flex flex-col gap-6">
      {/* Back */}
      <Button variant="ghost" size="sm" asChild className="w-fit -ml-2">
        <Link href="/users">
          <ArrowLeft data-icon="inline-start" />
          Пользователи
        </Link>
      </Button>

      {/* Header */}
      <div className="flex items-center gap-4">
        <Avatar className="size-20 md:size-32">
          {getAvatarUrl(user.photo_url) ? (
            <img src={getAvatarUrl(user.photo_url)!} alt="" className="size-full object-cover rounded-full" />
          ) : (
            <AvatarFallback className="text-2xl md:text-4xl">
              {getInitials(user.first_name, user.last_name)}
            </AvatarFallback>
          )}
        </Avatar>
        <div className="flex flex-col gap-1.5">
          <h1 className="text-xl font-semibold">
            {user.first_name} {user.last_name}
          </h1>
          <div className="flex flex-wrap items-center gap-2">
            <Badge className={ROLE_COLORS[user.role]}>{ROLE_LABELS[user.role]}</Badge>
            <Badge
              className={
                user.status === "active"
                  ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300"
                  : "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300"
              }
            >
              {STATUS_LABELS[user.status]}
            </Badge>
          </div>
          <span className="text-xs text-muted-foreground">
            Регистрация: {formatDate(user.created_at)}
          </span>
        </div>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="profile">
        <TabsList>
          <TabsTrigger value="profile">Профиль</TabsTrigger>
          <TabsTrigger value="membership">Абонемент</TabsTrigger>
          <TabsTrigger value="finance">Финансы</TabsTrigger>
          <TabsTrigger value="history">Посещения</TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="mt-4">
          <ProfileTab user={user} currentRole={currentRole} refetch={refetch} />
        </TabsContent>

        <TabsContent value="membership" className="mt-4">
          <MembershipTab userId={userId} />
        </TabsContent>

        <TabsContent value="finance" className="mt-4">
          <FinanceTab userId={userId} user={user} refetch={refetch} />
        </TabsContent>

        <TabsContent value="history" className="mt-4">
          <HistoryTab userId={userId} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

// ── Tab: Profile ────────────────────────────────────────────────────────

function ProfileTab({
  user,
  currentRole,
  refetch,
}: {
  user: UserOut;
  currentRole: UserRole | null;
  refetch: () => void;
}) {
  const router = useRouter();

  const [form, setForm] = useState({
    first_name: user.first_name,
    last_name: user.last_name,
    phone: formatPhone(user.phone),
    email: user.email ?? "",
    gender: user.gender as string,
    date_of_birth: user.date_of_birth,
  });

  // Re-sync form when user data changes (after refetch)
  useEffect(() => {
    setForm({
      first_name: user.first_name,
      last_name: user.last_name,
      phone: formatPhone(user.phone),
      email: user.email ?? "",
      gender: user.gender as string,
      date_of_birth: user.date_of_birth,
    });
  }, [user.id, user.first_name, user.last_name, user.phone, user.email, user.gender, user.date_of_birth]);

  const [saving, setSaving] = useState(false);

  // Password change
  const [newPassword, setNewPassword] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);

  // Avatar upload
  const [avatarUploading, setAvatarUploading] = useState(false);

  const [roleDialogOpen, setRoleDialogOpen] = useState(false);
  const [pendingRole, setPendingRole] = useState<UserRole | null>(null);

  const [blockDialogOpen, setBlockDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);

  const update = (field: string, value: string) => {
    setForm((f) => ({ ...f, [field]: value }));
  };

  const handleSave = async () => {
    const phoneE164 = normalizePhone(form.phone);
    if (!phoneE164) {
      toast.error("Введите корректный номер телефона");
      return;
    }
    setSaving(true);
    try {
      const body: UserAdminUpdate = {
        first_name: form.first_name,
        last_name: form.last_name,
        phone: phoneE164,
        email: form.email || null,
        gender: form.gender as Gender,
        date_of_birth: form.date_of_birth,
      };
      await api.patch(`/users/${user.id}`, body);
      toast.success("Профиль обновлён");
      refetch();
    } catch (e) {
      if (e instanceof ApiError) toast.error(getErrorMessage(e.errorCode));
      else toast.error("Произошла ошибка");
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async () => {
    if (newPassword.length < 6) {
      toast.error("Минимум 6 символов");
      return;
    }
    setPasswordSaving(true);
    try {
      await api.patch(`/users/${user.id}`, { password: newPassword });
      toast.success("Пароль изменён");
      setNewPassword("");
    } catch (e) {
      if (e instanceof ApiError) toast.error(getErrorMessage(e.errorCode));
      else toast.error("Произошла ошибка");
    } finally {
      setPasswordSaving(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAvatarUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`/api/users/${user.id}/avatar`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("access_token")}`,
        },
        body: formData,
      });
      if (!res.ok) throw new Error("Upload failed");
      toast.success("Фото обновлено");
      refetch();
    } catch {
      toast.error("Ошибка загрузки фото");
    } finally {
      setAvatarUploading(false);
      e.target.value = "";
    }
  };

  const handleRoleChange = async () => {
    if (!pendingRole) return;
    try {
      await api.patch(`/users/${user.id}`, { role: pendingRole });
      toast.success(`Роль изменена на ${ROLE_LABELS[pendingRole]}`);
      refetch();
    } catch (e) {
      if (e instanceof ApiError) toast.error(getErrorMessage(e.errorCode));
      else toast.error("Произошла ошибка");
    } finally {
      setRoleDialogOpen(false);
      setPendingRole(null);
    }
  };

  const handleBlock = async () => {
    try {
      if (user.status === "active") {
        await api.post(`/users/${user.id}/block`);
        toast.success("Пользователь заблокирован");
      } else {
        await api.post(`/users/${user.id}/unblock`);
        toast.success("Пользователь разблокирован");
      }
      refetch();
    } catch (e) {
      if (e instanceof ApiError) toast.error(getErrorMessage(e.errorCode));
      else toast.error("Произошла ошибка");
    } finally {
      setBlockDialogOpen(false);
    }
  };

  const handleDelete = async () => {
    try {
      await api.delete(`/users/${user.id}`);
      toast.success("Пользователь удалён");
      router.push("/users");
    } catch (e) {
      if (e instanceof ApiError) toast.error(getErrorMessage(e.errorCode));
      else toast.error("Произошла ошибка");
    } finally {
      setDeleteDialogOpen(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Avatar upload */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Фото профиля</CardTitle>
        </CardHeader>
        <CardContent className="flex items-center gap-4">
          <Avatar className="size-16">
            {getAvatarUrl(user.photo_url) ? (
              <img src={getAvatarUrl(user.photo_url)!} alt="" className="size-full object-cover rounded-full" />
            ) : (
              <AvatarFallback className="text-xl">
                {getInitials(user.first_name, user.last_name)}
              </AvatarFallback>
            )}
          </Avatar>
          <div className="flex flex-col gap-2">
            <label className="cursor-pointer">
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleAvatarUpload}
                disabled={avatarUploading}
              />
              <Button variant="outline" size="sm" disabled={avatarUploading} asChild>
                <span>{avatarUploading ? "Загрузка..." : "Загрузить фото"}</span>
              </Button>
            </label>
            <p className="text-xs text-muted-foreground">JPG, PNG, до 5 МБ</p>
          </div>
        </CardContent>
      </Card>

      {/* Edit form */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Данные профиля</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="u-first">Имя</Label>
              <Input
                id="u-first"
                value={form.first_name}
                onChange={(e) => update("first_name", e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="u-last">Фамилия</Label>
              <Input
                id="u-last"
                value={form.last_name}
                onChange={(e) => update("last_name", e.target.value)}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="u-phone">Телефон</Label>
              <Input
                id="u-phone"
                type="tel"
                inputMode="tel"
                placeholder="+7 (900) 123-45-67"
                value={form.phone}
                onChange={(e) => update("phone", handlePhoneInput(e.target.value, form.phone))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="u-email">Email</Label>
              <Input
                id="u-email"
                type="email"
                value={form.email}
                onChange={(e) => update("email", e.target.value)}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Пол</Label>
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
              <Label htmlFor="u-dob">Дата рождения</Label>
              <Input
                id="u-dob"
                type="date"
                value={form.date_of_birth}
                onChange={(e) => update("date_of_birth", e.target.value)}
              />
            </div>
          </div>
          <Button onClick={handleSave} disabled={saving} className="w-fit">
            {saving ? "Сохранение..." : "Сохранить"}
          </Button>
        </CardContent>
      </Card>

      {/* Password change */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Смена пароля</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex gap-3 items-end">
            <div className="space-y-1.5 flex-1">
              <Label htmlFor="u-password">Новый пароль</Label>
              <Input
                id="u-password"
                type="password"
                placeholder="Минимум 6 символов"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
            <Button
              onClick={handlePasswordChange}
              disabled={passwordSaving || newPassword.length < 6}
              size="sm"
            >
              {passwordSaving ? "Сохранение..." : "Изменить"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Role change (superadmin only) */}
      {currentRole === "superadmin" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Shield className="size-4" /> Роль
            </CardTitle>
          </CardHeader>
          <CardContent className="flex items-center gap-3">
            <Select
              value={user.role}
              onValueChange={(v) => {
                if (v !== user.role) {
                  setPendingRole(v as UserRole);
                  setRoleDialogOpen(true);
                }
              }}
            >
              <SelectTrigger className="w-[200px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="client">Клиент</SelectItem>
                <SelectItem value="trainer">Тренер</SelectItem>
                <SelectItem value="admin">Администратор</SelectItem>
              </SelectContent>
            </Select>
            <span className="text-sm text-muted-foreground">
              Текущая: {ROLE_LABELS[user.role]}
            </span>
          </CardContent>
        </Card>
      )}

      {/* Destructive actions */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base text-destructive">Опасная зона</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setBlockDialogOpen(true)}
          >
            {user.status === "active" ? (
              <>
                <Ban data-icon="inline-start" />
                Заблокировать
              </>
            ) : (
              <>
                <CheckCircle data-icon="inline-start" />
                Разблокировать
              </>
            )}
          </Button>
          <Button
            variant="destructive"
            size="sm"
            onClick={() => setDeleteDialogOpen(true)}
          >
            <Trash2 data-icon="inline-start" />
            Удалить
          </Button>
        </CardContent>
      </Card>

      {/* Confirm dialogs */}
      <ConfirmDialog
        open={roleDialogOpen}
        onOpenChange={setRoleDialogOpen}
        title="Изменить роль"
        description={`Изменить роль на ${pendingRole ? ROLE_LABELS[pendingRole] : ""}?`}
        confirmText="Изменить"
        delay={3}
        onConfirm={handleRoleChange}
      />
      <ConfirmDialog
        open={blockDialogOpen}
        onOpenChange={setBlockDialogOpen}
        title={user.status === "active" ? "Заблокировать пользователя" : "Разблокировать пользователя"}
        description={
          user.status === "active"
            ? "Пользователь не сможет войти в систему и использовать услуги"
            : "Пользователь снова получит доступ к системе"
        }
        confirmText={user.status === "active" ? "Заблокировать" : "Разблокировать"}
        onConfirm={handleBlock}
      />
      <ConfirmDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        title="Удалить пользователя"
        description="Это действие необратимо. Все данные пользователя будут удалены."
        variant="destructive"
        confirmText="Удалить"
        onConfirm={handleDelete}
      />
    </div>
  );
}

// ── Tab: Membership ─────────────────────────────────────────────────────

function MembershipTab({ userId }: { userId: string }) {
  const [membership, setMembership] = useState<MembershipOut | null>(null);
  const [loading, setLoading] = useState(true);

  const [freezeOpen, setFreezeOpen] = useState(false);
  const [freezeDays, setFreezeDays] = useState("14");
  const [freezing, setFreezing] = useState(false);

  const fetchMembership = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get<MembershipOut>(`/memberships/user/${userId}`);
      setMembership(data);
    } catch {
      setMembership(null);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => { fetchMembership(); }, [fetchMembership]);

  const handleFreeze = async () => {
    if (!membership) return;
    const days = parseInt(freezeDays, 10);
    if (isNaN(days) || days < 7 || days > 30) {
      toast.error("Укажите от 7 до 30 дней");
      return;
    }
    setFreezing(true);
    try {
      await api.post(`/memberships/${membership.id}/freeze`, { days });
      toast.success("Абонемент заморожен");
      setFreezeOpen(false);
      fetchMembership();
    } catch (e) {
      if (e instanceof ApiError) toast.error(getErrorMessage(e.errorCode));
      else toast.error("Произошла ошибка");
    } finally {
      setFreezing(false);
    }
  };

  const handleUnfreeze = async () => {
    if (!membership) return;
    try {
      await api.post(`/memberships/${membership.id}/unfreeze`);
      toast.success("Абонемент разморожен");
      fetchMembership();
    } catch (e) {
      if (e instanceof ApiError) toast.error(getErrorMessage(e.errorCode));
      else toast.error("Произошла ошибка");
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col gap-3">
        <SkeletonCard />
      </div>
    );
  }

  if (!membership) {
    return (
      <div className="flex flex-col items-center gap-4 py-8">
        <EmptyState
          icon={CreditCard}
          title="Нет абонемента"
          description="У пользователя нет активного абонемента"
        />
        <Button variant="outline" size="sm" asChild>
          <Link href={`/membership/plans?user_id=${userId}`}>
            <CreditCard className="h-4 w-4 mr-1" /> Оформить абонемент
          </Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">{membership.level_name ?? "Абонемент"}</CardTitle>
            <Badge className={MEMBERSHIP_STATUS_COLORS[membership.status] ?? ""}>
              {MEMBERSHIP_STATUS_LABELS[membership.status] ?? membership.status}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-y-2 text-sm">
            {membership.window_name && (
              <>
                <span className="text-muted-foreground">Время</span>
                <span>{membership.window_name}</span>
              </>
            )}
            <span className="text-muted-foreground">Период</span>
            <span>{formatDateShort(membership.start_date)} &mdash; {formatDateShort(membership.end_date)}</span>
            <span className="text-muted-foreground">Текущий период</span>
            <span>
              {membership.current_period} / {membership.period_count} ({formatDateShort(membership.current_period_start)} &mdash; {formatDateShort(membership.current_period_end)})
            </span>
            <span className="text-muted-foreground">Резерв</span>
            <span className="tabular-nums">{formatMoney(membership.reserve)}</span>
            <span className="text-muted-foreground">Долг по скидке</span>
            <span className="tabular-nums">{formatMoney(membership.discount_debt)}</span>
            <span className="text-muted-foreground">Заморозки</span>
            <span className="tabular-nums">{membership.freeze_count} / 2</span>
          </div>

          <Separator />

          <div className="flex flex-wrap gap-2">
            {membership.status === "active" && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setFreezeOpen(true)}
              >
                <Snowflake data-icon="inline-start" />
                Заморозить
              </Button>
            )}
            {membership.status === "frozen" && (
              <Button variant="outline" size="sm" onClick={handleUnfreeze}>
                Разморозить
              </Button>
            )}
            <Button variant="outline" size="sm" asChild>
              <Link href={`/memberships/${membership.id}`}>Подробнее</Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Freeze dialog */}
      <Dialog open={freezeOpen} onOpenChange={setFreezeOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Заморозка абонемента</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-4 mt-2">
            <div className="space-y-1.5">
              <Label htmlFor="freeze-days">Количество дней (7-30)</Label>
              <Input
                id="freeze-days"
                type="number"
                min={7}
                max={30}
                value={freezeDays}
                onChange={(e) => setFreezeDays(e.target.value)}
              />
            </div>
            <Button onClick={handleFreeze} disabled={freezing}>
              {freezing ? "Заморозка..." : "Заморозить"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ── Tab: Finance ────────────────────────────────────────────────────────

function FinanceTab({
  userId,
  user,
  refetch: refetchUser,
}: {
  userId: string;
  user: UserOut;
  refetch: () => void;
}) {
  const [topUpOpen, setTopUpOpen] = useState(false);
  const [topUpAmount, setTopUpAmount] = useState("");
  const [topUpLoading, setTopUpLoading] = useState(false);

  const { data: payments, loading: paymentsLoading } = useApiData<PaginatedResponse<PaymentOut>>(
    () => api.paginated<PaymentOut>(`/balance/history/${userId}`, 1, 50),
    [userId],
  );

  const handleTopUp = async () => {
    const amount = parseFloat(topUpAmount);
    if (isNaN(amount) || amount <= 0) {
      toast.error("Укажите корректную сумму");
      return;
    }
    setTopUpLoading(true);
    try {
      await api.post("/balance/top-up", { user_id: userId, amount });
      toast.success(`Баланс пополнен на ${formatMoney(amount)}`);
      setTopUpOpen(false);
      setTopUpAmount("");
      refetchUser();
    } catch (e) {
      if (e instanceof ApiError) toast.error(getErrorMessage(e.errorCode));
      else toast.error("Произошла ошибка");
    } finally {
      setTopUpLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Balances */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card>
          <CardContent className="flex flex-col items-center py-6 gap-1">
            <span className="text-sm text-muted-foreground">Баланс</span>
            <MoneyDisplay amount={user.balance} className="text-2xl font-semibold" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex flex-col items-center py-6 gap-1">
            <span className="text-sm text-muted-foreground">Бонусы</span>
            <span className="text-2xl font-semibold tabular-nums">
              {formatBonuses(user.bonus_balance)}
            </span>
          </CardContent>
        </Card>
      </div>

      <Button
        variant="outline"
        size="sm"
        className="w-fit"
        onClick={() => setTopUpOpen(true)}
      >
        <CreditCard data-icon="inline-start" />
        Пополнить баланс
      </Button>

      {/* All payments */}
      <section className="flex flex-col gap-3">
        <h3 className="text-sm font-medium text-muted-foreground">Операции</h3>
        {paymentsLoading ? (
          <div className="flex flex-col gap-2">
            {Array.from({ length: 3 }).map((_, i) => <SkeletonCard key={i} />)}
          </div>
        ) : !payments?.items.length ? (
          <p className="text-sm text-muted-foreground py-4 text-center">Нет операций</p>
        ) : (
          <div className="flex flex-col gap-2">
            {payments.items.map((p) => (
              <Card key={p.id}>
                <CardContent className="flex items-center justify-between py-3 px-4">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-sm font-medium">{p.description ?? p.type}</span>
                    <span className="text-xs text-muted-foreground">
                      {formatDate(p.created_at)}
                    </span>
                  </div>
                  <MoneyDisplay amount={signedAmount(p)} showSign className="text-sm font-medium" />
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      {/* Top-up dialog */}
      <Dialog open={topUpOpen} onOpenChange={setTopUpOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Пополнить баланс</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-4 mt-2">
            <div className="space-y-1.5">
              <Label htmlFor="topup-amount">Сумма (&#8381;)</Label>
              <Input
                id="topup-amount"
                type="number"
                min={1}
                placeholder="0"
                value={topUpAmount}
                onChange={(e) => setTopUpAmount(e.target.value)}
              />
            </div>
            <Button onClick={handleTopUp} disabled={topUpLoading}>
              {topUpLoading ? "Пополнение..." : "Пополнить"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ── Tab: History ────────────────────────────────────────────────────────

function HistoryTab({ userId }: { userId: string }) {
  const { data: checkins, loading: checkinsLoading } = useApiData<PaginatedResponse<CheckInOut>>(
    () => api.paginated<CheckInOut>(`/check-in/history?user_id=${userId}`, 1, 50),
    [userId],
  );

  return (
    <div className="flex flex-col gap-3">
      {checkinsLoading ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 3 }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
      ) : !checkins?.items.length ? (
        <EmptyState
          icon={LogIn}
          title="Нет посещений"
          description="История check-in'ов пуста"
        />
      ) : (
        <div className="flex flex-col gap-2">
          {checkins.items.map((ci) => (
            <Card key={ci.id}>
              <CardContent className="flex items-center justify-between py-3 px-4">
                <div className="flex flex-col gap-0.5">
                  <span className="text-sm font-medium">
                    {formatDateShort(ci.checked_in_at)}
                  </span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {formatTime(ci.checked_in_at)}
                  </span>
                </div>
                {ci.bonus_awarded && (
                  <Badge className="bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300">
                    +бонус
                  </Badge>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
