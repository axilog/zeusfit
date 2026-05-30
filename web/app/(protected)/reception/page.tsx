"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  Search,
  LogIn,
  UserPlus,
  Calendar,
  Wallet,
  CreditCard,
  ShoppingBag,
  Ban,
  Loader2,
  X,
  Snowflake,
  Sun,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { StatCard } from "@/components/stat-card";
import { MoneyDisplay } from "@/components/money-display";
import { EmptyState } from "@/components/empty-state";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { SkeletonCard } from "@/components/skeletons";
import { QrScanner } from "@/components/qr-scanner";
import { useAuth } from "@/components/auth-guard";
import { api, ApiError } from "@/lib/api-client";
import { useApiData } from "@/hooks/use-api-data";
import {
  formatMoney,
  formatBonuses,
  formatTime,
  formatDateShort,
} from "@/lib/format";
import { getErrorMessage } from "@/lib/error-messages";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import type {
  UserOut,
  MembershipOut,
  BalanceOut,
  PaymentOut,
  CheckInOut,
  PaginatedResponse,
} from "@/lib/types";

function getInitials(first: string, last?: string | null): string {
  return `${first[0] ?? ""}${last?.[0] ?? ""}`.toUpperCase();
}

const STATUS_LABELS: Record<string, string> = {
  active: "Активен",
  frozen: "Заморожен",
  expired: "Истёк",
  cancelled: "Отменён",
};
const STATUS_COLORS: Record<string, string> = {
  active: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
  frozen: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  expired: "bg-muted text-muted-foreground",
  cancelled: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
};

// ── Client Panel (shown when a client is selected) ───────────────────────

function ClientPanel({
  user,
  onClose,
  onCheckedIn,
}: {
  user: UserOut;
  onClose: () => void;
  onCheckedIn: () => void;
}) {
  const { data: membership, loading: membershipLoading } = useApiData<MembershipOut>(
    () => api.get<MembershipOut>(`/memberships/user/${user.id}`).catch(() => null as unknown as MembershipOut),
    [user.id],
  );
  const { data: balance, refetch: refetchBalance } = useApiData<BalanceOut>(
    () => api.get<BalanceOut>(`/balance/${user.id}`).catch(() => ({ user_id: user.id, balance: 0, bonus_balance: 0 })),
    [user.id],
  );
  const { data: payments } = useApiData<PaginatedResponse<PaymentOut>>(
    () => api.paginated(`/balance/history/${user.id}`, 1, 5),
    [user.id],
  );
  const { data: checkins } = useApiData<PaginatedResponse<CheckInOut>>(
    () => api.paginated(`/check-in/history?user_id=${user.id}`, 1, 5),
    [user.id],
  );

  const [checkinLoading, setCheckinLoading] = useState(false);
  const [checkinDone, setCheckinDone] = useState(false);
  const [topUpOpen, setTopUpOpen] = useState(false);
  const [topUpAmount, setTopUpAmount] = useState("");
  const [topUpLoading, setTopUpLoading] = useState(false);
  const [blockOpen, setBlockOpen] = useState(false);
  const [freezeOpen, setFreezeOpen] = useState(false);
  const [freezeDays, setFreezeDays] = useState("14");
  const [freezeLoading, setFreezeLoading] = useState(false);

  async function handleCheckin() {
    setCheckinLoading(true);
    try {
      await api.post("/check-in", { user_id: user.id });
      toast.success(`Check-in: ${user.first_name} ${user.last_name}`);
      setCheckinDone(true);
      onCheckedIn();
    } catch (e) {
      if (e instanceof ApiError) {
        if (e.errorCode === "DUPLICATE_CHECK_IN") {
          toast.info("Check-in уже выполнен сегодня");
          setCheckinDone(true);
        } else {
          toast.error(getErrorMessage(e.errorCode));
        }
      }
    } finally {
      setCheckinLoading(false);
    }
  }

  async function handleTopUp() {
    const amount = parseInt(topUpAmount);
    if (!amount || amount <= 0) { toast.error("Введите сумму"); return; }
    setTopUpLoading(true);
    try {
      await api.post("/balance/top-up", { user_id: user.id, amount });
      toast.success(`Баланс пополнен на ${formatMoney(amount)}`);
      setTopUpOpen(false);
      setTopUpAmount("");
      refetchBalance();
    } catch (e) {
      if (e instanceof ApiError) toast.error(getErrorMessage(e.errorCode));
    } finally {
      setTopUpLoading(false);
    }
  }

  async function handleFreeze() {
    const days = parseInt(freezeDays);
    if (!days || days < 7 || days > 30) { toast.error("От 7 до 30 дней"); return; }
    setFreezeLoading(true);
    try {
      await api.post(`/memberships/${membership!.id}/freeze`, { days });
      toast.success(`Абонемент заморожен на ${days} дней`);
      setFreezeOpen(false);
    } catch (e) {
      if (e instanceof ApiError) toast.error(getErrorMessage(e.errorCode));
    } finally {
      setFreezeLoading(false);
    }
  }

  async function handleUnfreeze() {
    try {
      await api.post(`/memberships/${membership!.id}/unfreeze`);
      toast.success("Абонемент разморожен");
    } catch (e) {
      if (e instanceof ApiError) toast.error(getErrorMessage(e.errorCode));
    }
  }

  async function handleBlock() {
    try {
      await api.post(`/users/${user.id}/block`);
      toast.success("Пользователь заблокирован");
      setBlockOpen(false);
    } catch (e) {
      if (e instanceof ApiError) toast.error(getErrorMessage(e.errorCode));
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <div className="flex items-center gap-3">
        <Avatar className="size-12">
          {user.photo_url && <AvatarImage src={user.photo_url} />}
          <AvatarFallback>{getInitials(user.first_name, user.last_name)}</AvatarFallback>
        </Avatar>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold truncate">{user.first_name} {user.last_name}</h2>
            <Badge className={cn("text-[10px]", user.status === "active"
              ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300"
              : "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300"
            )}>
              {user.status === "active" ? "Активен" : "Заблокирован"}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground">{user.phone}</p>
        </div>
        <Button variant="ghost" size="sm" className="shrink-0 h-8 w-8 p-0" onClick={onClose}>
          <X className="size-4" />
        </Button>
      </div>

      {/* Check-in button */}
      <Button
        size="lg"
        onClick={handleCheckin}
        disabled={checkinLoading || checkinDone}
        className="w-full h-12"
      >
        {checkinLoading
          ? <><Loader2 className="animate-spin mr-2 size-4" />Check-in...</>
          : checkinDone
            ? "Check-in выполнен"
            : <><LogIn className="mr-2 size-4" />Check-in</>
        }
      </Button>

      {/* Membership */}
      {membershipLoading ? <SkeletonCard /> : membership ? (
        <Card>
          <CardContent className="py-3 px-4">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs text-muted-foreground">Абонемент</span>
              <Badge className={cn("text-[10px]", STATUS_COLORS[membership.status])}>
                {STATUS_LABELS[membership.status]}
              </Badge>
            </div>
            <p className="text-sm font-medium">{membership.level_name} · {membership.window_name}</p>
            <p className="text-xs text-muted-foreground">
              {formatDateShort(membership.start_date)} — {formatDateShort(membership.end_date)}
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card><CardContent className="py-3 text-center text-xs text-muted-foreground">Нет абонемента</CardContent></Card>
      )}

      {/* Balance */}
      <Card>
        <CardContent className="py-3 px-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-0.5">
              <span className="text-xs text-muted-foreground">Баланс</span>
              <MoneyDisplay amount={balance?.balance ?? 0} className="text-base font-semibold" />
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-xs text-muted-foreground">Бонусы</span>
              <p className="text-base font-semibold tabular-nums">{formatBonuses(balance?.bonus_balance ?? 0)}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Quick Actions Grid */}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" size="sm" className="h-9 text-xs gap-1.5" onClick={() => setTopUpOpen(true)}>
          <Wallet className="size-3.5" /> Пополнить
        </Button>
        {membership ? (
          <Button variant="outline" size="sm" className="h-9 text-xs gap-1.5" asChild>
            <Link href={`/memberships/${membership.id}`}>
              <CreditCard className="size-3.5" /> Абонемент
            </Link>
          </Button>
        ) : (
          <Button variant="outline" size="sm" className="h-9 text-xs gap-1.5" asChild>
            <Link href={`/membership/plans?user_id=${user.id}`}>
              <CreditCard className="size-3.5" /> Новый абонемент
            </Link>
          </Button>
        )}
        <Button variant="outline" size="sm" className="h-9 text-xs gap-1.5" asChild>
          <Link href={`/shop/services?user_id=${user.id}`}>
            <ShoppingBag className="size-3.5" /> Услуга
          </Link>
        </Button>
        {membership?.status === "active" && (
          <Button variant="outline" size="sm" className="h-9 text-xs gap-1.5" onClick={() => setFreezeOpen(true)}>
            <Snowflake className="size-3.5" /> Заморозить
          </Button>
        )}
        {membership?.status === "frozen" && (
          <Button variant="outline" size="sm" className="h-9 text-xs gap-1.5" onClick={handleUnfreeze}>
            <Sun className="size-3.5" /> Разморозить
          </Button>
        )}
      </div>

      {/* Recent operations */}
      <div className="flex flex-col gap-2">
        <p className="text-xs text-muted-foreground font-medium">Последние операции</p>
        {(payments?.items ?? []).length === 0 ? (
          <p className="text-xs text-muted-foreground text-center py-2">Нет операций</p>
        ) : (
          <Card>
            <CardContent className="py-1 px-3 divide-y divide-border">
              {(payments?.items ?? []).slice(0, 5).map((p) => (
                <div key={p.id} className="flex items-center justify-between py-2">
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="text-xs text-muted-foreground">{formatDateShort(p.created_at)}</span>
                    <span className="text-xs truncate">{p.description ?? p.type}</span>
                  </div>
                  <MoneyDisplay amount={p.amount} showSign className="font-medium text-xs shrink-0" />
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>

      {/* Recent check-ins */}
      <div className="flex flex-col gap-2">
        <p className="text-xs text-muted-foreground font-medium">Посещения</p>
        {(checkins?.items ?? []).length === 0 ? (
          <p className="text-xs text-muted-foreground text-center py-2">Нет посещений</p>
        ) : (
          <Card>
            <CardContent className="py-1 px-3 divide-y divide-border">
              {(checkins?.items ?? []).slice(0, 5).map((ci) => (
                <div key={ci.id} className="flex items-center justify-between py-2">
                  <span className="text-xs">{formatDateShort(ci.checked_in_at)}, {formatTime(ci.checked_in_at)}</span>
                  {ci.bonus_awarded && <Badge variant="secondary" className="text-[10px]">+бонус</Badge>}
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>

      {/* Danger zone */}
      {user.status === "active" && (
        <>
          <Separator />
          <Button
            variant="outline"
            size="sm"
            className="text-xs text-destructive hover:text-destructive hover:bg-destructive/10"
            onClick={() => setBlockOpen(true)}
          >
            <Ban className="size-3.5 mr-1.5" /> Заблокировать
          </Button>
        </>
      )}

      {/* Full profile link */}
      <Button variant="link" size="sm" className="text-xs text-muted-foreground" asChild>
        <Link href={`/users/${user.id}`}>Полный профиль</Link>
      </Button>

      {/* Dialogs */}
      <Dialog open={topUpOpen} onOpenChange={setTopUpOpen}>
        <DialogContent className="max-w-[360px]">
          <DialogHeader><DialogTitle>Пополнить баланс</DialogTitle></DialogHeader>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label>Сумма (₽)</Label>
              <Input type="number" min="1" placeholder="1000" value={topUpAmount} onChange={(e) => setTopUpAmount(e.target.value)} />
            </div>
            <Button onClick={handleTopUp} disabled={topUpLoading} className="w-full">
              {topUpLoading ? "Пополнение..." : "Пополнить"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={freezeOpen} onOpenChange={setFreezeOpen}>
        <DialogContent className="max-w-[360px]">
          <DialogHeader><DialogTitle>Заморозить абонемент</DialogTitle></DialogHeader>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label>Количество дней (7–30)</Label>
              <Input type="number" min="7" max="30" value={freezeDays} onChange={(e) => setFreezeDays(e.target.value)} />
            </div>
            <Button onClick={handleFreeze} disabled={freezeLoading} className="w-full">
              {freezeLoading ? "Заморозка..." : "Заморозить"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={blockOpen}
        onOpenChange={setBlockOpen}
        title="Заблокировать?"
        description={`${user.first_name} ${user.last_name} не сможет войти и посещать клуб.`}
        variant="destructive"
        confirmText="Заблокировать"
        onConfirm={handleBlock}
      />
    </div>
  );
}

// ── Main Reception Page ──────────────────────────────────────────────────

export default function ReceptionPage() {
  useAuth();

  const { data: todayCheckins, loading: checkinsLoading, refetch: refetchCheckins } =
    useApiData<CheckInOut[]>(() => api.get("/check-in/today"), []);

  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState<UserOut[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [selectedUser, setSelectedUser] = useState<UserOut | null>(null);
  const [autoCheckin, setAutoCheckin] = useState(true);
  const [scanStatus, setScanStatus] = useState<{ message: string; type: "idle" | "success" | "error" }>({
    message: "Ожидание QR-кода...",
    type: "idle",
  });

  // Search with debounce
  useEffect(() => {
    if (!search.trim()) { setSearchResults(null); return; }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await api.get<PaginatedResponse<UserOut>>(
          `/users?search=${encodeURIComponent(search)}&per_page=10`
        );
        setSearchResults(res.items);
      } catch { setSearchResults([]); }
      finally { setSearching(false); }
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  // Handle QR scan
  const handleQrScan = useCallback(async (value: string) => {
    // QR contains userId UUID
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(value)) {
      setScanStatus({ message: "Неверный QR-код", type: "error" });
      setTimeout(() => setScanStatus({ message: "Ожидание QR-кода...", type: "idle" }), 2500);
      return;
    }

    try {
      const user = await api.get<UserOut>(`/users/${value}`);
      setSelectedUser(user);
      setSearch("");
      setSearchResults(null);

      if (autoCheckin) {
        try {
          await api.post("/check-in", { user_id: user.id });
          setScanStatus({
            message: `${user.first_name} ${user.last_name} — Check-in`,
            type: "success",
          });
          toast.success(`Check-in: ${user.first_name} ${user.last_name}`);
          refetchCheckins();
        } catch (e) {
          if (e instanceof ApiError && e.errorCode === "DUPLICATE_CHECK_IN") {
            setScanStatus({
              message: `${user.first_name} ${user.last_name} — уже был`,
              type: "success",
            });
            toast.info("Check-in уже выполнен сегодня");
          } else {
            setScanStatus({
              message: `${user.first_name} — ${e instanceof ApiError ? getErrorMessage(e.errorCode) : "Ошибка"}`,
              type: "error",
            });
          }
        }
      } else {
        setScanStatus({
          message: `${user.first_name} ${user.last_name}`,
          type: "success",
        });
      }
    } catch {
      setScanStatus({ message: "Клиент не найден", type: "error" });
    }

    // Reset status after delay
    setTimeout(() => setScanStatus({ message: "Ожидание QR-кода...", type: "idle" }), 3000);
  }, [autoCheckin, refetchCheckins]);

  function selectUser(user: UserOut) {
    setSelectedUser(user);
    setSearch("");
    setSearchResults(null);
  }

  const recentCheckins = (todayCheckins ?? [])
    .sort((a, b) => new Date(b.checked_in_at).getTime() - new Date(a.checked_in_at).getTime())
    .slice(0, 5);

  return (
    <div className="mx-auto max-w-6xl p-4 md:p-6">
      <h1 className="text-lg font-semibold mb-4">Рецепция</h1>

      <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-6">
        {/* Left column: QR Scanner */}
        <div className="flex flex-col gap-4">
          <QrScanner
            onScan={handleQrScan}
            compact
            statusMessage={scanStatus.message}
            status={scanStatus.type}
          />

          {/* Auto check-in toggle */}
          <div className="flex items-center justify-between gap-2 px-1">
            <label htmlFor="auto-checkin" className="text-xs text-muted-foreground cursor-pointer">
              Авто check-in при скане
            </label>
            <Switch
              id="auto-checkin"
              checked={autoCheckin}
              onCheckedChange={setAutoCheckin}
            />
          </div>

          {/* Stats */}
          <StatCard label="Check-in сегодня" value={todayCheckins?.length ?? 0} icon={LogIn} />
        </div>

        {/* Right column: Search + Client panel OR Recent check-ins */}
        <div className="flex flex-col gap-4">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              placeholder="Поиск по имени или телефону..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9 h-10"
            />
            <Badge variant="outline" className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] hidden md:flex">
              ⌘K
            </Badge>

            {searchResults && search.trim() && (
              <Card className="absolute top-full left-0 right-0 mt-1 z-50 max-h-[300px] overflow-y-auto shadow-lg">
                <CardContent className="p-1">
                  {searching ? (
                    <div className="p-4 text-center text-sm text-muted-foreground">Поиск...</div>
                  ) : searchResults.length === 0 ? (
                    <div className="p-4 text-center text-sm text-muted-foreground">Ничего не найдено</div>
                  ) : (
                    searchResults.map((user) => (
                      <button
                        key={user.id}
                        className="flex items-center gap-3 p-2 rounded-md hover:bg-accent transition-colors w-full text-left"
                        onClick={() => selectUser(user)}
                      >
                        <Avatar className="size-8">
                          <AvatarFallback className="text-xs">
                            {getInitials(user.first_name, user.last_name)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{user.first_name} {user.last_name}</p>
                          <p className="text-xs text-muted-foreground">{user.phone}</p>
                        </div>
                      </button>
                    ))
                  )}
                </CardContent>
              </Card>
            )}
          </div>

          {/* Quick actions */}
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link href="/users"><UserPlus className="size-3.5 mr-1.5" />Новый клиент</Link>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link href="/schedule"><Calendar className="size-3.5 mr-1.5" />Расписание</Link>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link href="/reception/checkins">Все отметки</Link>
            </Button>
          </div>

          {/* Selected client panel OR Recent check-ins */}
          {selectedUser ? (
            <Card>
              <CardContent className="p-4">
                <ClientPanel
                  user={selectedUser}
                  onClose={() => setSelectedUser(null)}
                  onCheckedIn={refetchCheckins}
                />
              </CardContent>
            </Card>
          ) : (
            <section className="flex flex-col gap-3">
              <h2 className="text-sm font-medium text-muted-foreground">Последние отметки</h2>
              {checkinsLoading ? (
                <div className="flex flex-col gap-2">
                  {Array.from({ length: 5 }).map((_, i) => <SkeletonCard key={i} />)}
                </div>
              ) : recentCheckins.length === 0 ? (
                <EmptyState
                  icon={LogIn}
                  title="Сегодня ещё нет отметок"
                  description="Отсканируйте QR-пропуск клиента или найдите по имени"
                />
              ) : (
                <div className="flex flex-col gap-2">
                  {recentCheckins.map((ci) => (
                    <Card
                      key={ci.id}
                      className="hover:bg-accent/50 transition-colors cursor-pointer"
                      onClick={async () => {
                        try {
                          const user = await api.get<UserOut>(`/users/${ci.user_id}`);
                          setSelectedUser(user);
                        } catch {
                          toast.error("Не удалось загрузить клиента");
                        }
                      }}
                    >
                      <CardContent className="flex items-center gap-3 py-3 px-4">
                        <Avatar className="size-9">
                          <AvatarFallback className="text-xs">
                            {ci.user_name ? getInitials(ci.user_name.split(" ")[0], ci.user_name.split(" ")[1]) : "?"}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{ci.user_name ?? "Клиент"}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {ci.bonus_awarded && <Badge variant="secondary" className="text-xs">+бонус</Badge>}
                          <span className="text-xs text-muted-foreground tabular-nums">{formatTime(ci.checked_in_at)}</span>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
