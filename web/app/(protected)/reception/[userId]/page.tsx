"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  LogIn,
  Wallet,
  CreditCard,
  ShoppingBag,
  Dumbbell,
  Ban,
  Loader2,
  ChevronRight,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { MoneyDisplay } from "@/components/money-display";
import { EmptyState } from "@/components/empty-state";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { SkeletonCard } from "@/components/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/components/auth-guard";
import { api, ApiError } from "@/lib/api-client";
import { useApiData } from "@/hooks/use-api-data";
import {
  formatMoney,
  formatBonuses,
  formatDate,
  formatDateShort,
  formatTime,
} from "@/lib/format";
import { getErrorMessage } from "@/lib/error-messages";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import type {
  UserOut,
  MembershipOut,
  BalanceOut,
  BonusSummaryOut,
  PaymentOut,
  CheckInOut,
  PaginatedResponse,
} from "@/lib/types";

function getInitials(first: string, last?: string | null): string {
  return `${first[0] ?? ""}${last?.[0] ?? ""}`.toUpperCase();
}

const STATUS_LABELS: Record<string, string> = { active: "Активен", frozen: "Заморожен", expired: "Истёк", cancelled: "Отменён" };
const STATUS_COLORS: Record<string, string> = { active: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300", frozen: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300", expired: "bg-muted text-muted-foreground", cancelled: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300" };
const USER_STATUS_COLORS: Record<string, string> = { active: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300", blocked: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300" };

export default function ReceptionUserPage() {
  useAuth();
  const params = useParams();
  const router = useRouter();
  const userId = params.userId as string;

  const { data: user, loading: userLoading, error: userError, refetch: refetchUser } =
    useApiData<UserOut>(() => api.get(`/users/${userId}`), [userId]);
  const { data: membership, loading: membershipLoading } =
    useApiData<MembershipOut>(() => api.get<MembershipOut>(`/memberships/user/${userId}`).catch(() => null as unknown as MembershipOut), [userId]);
  const { data: balance } =
    useApiData<BalanceOut>(() => api.get<BalanceOut>(`/balance/${userId}`).catch(() => ({ user_id: userId, balance: 0, bonus_balance: 0 })), [userId]);
  const { data: payments } =
    useApiData<PaginatedResponse<PaymentOut>>(() => api.paginated(`/balance/history/${userId}`, 1, 10), [userId]);
  const { data: checkins } =
    useApiData<PaginatedResponse<CheckInOut>>(() => api.paginated(`/check-in/history?user_id=${userId}`, 1, 10), [userId]);

  const [checkinDone, setCheckinDone] = useState(false);
  const [checkinLoading, setCheckinLoading] = useState(false);
  const [topUpOpen, setTopUpOpen] = useState(false);
  const [topUpAmount, setTopUpAmount] = useState("");
  const [topUpLoading, setTopUpLoading] = useState(false);
  const [blockOpen, setBlockOpen] = useState(false);

  useEffect(() => {
    if (userError === "NOT_FOUND") {
      toast.error("Пользователь не найден");
      router.push("/reception");
    }
  }, [userError, router]);

  async function handleCheckin() {
    setCheckinLoading(true);
    try {
      await api.post("/check-in", { user_id: userId });
      toast.success("Check-in выполнен!");
      setCheckinDone(true);
    } catch (e) {
      if (e instanceof ApiError) {
        if (e.errorCode === "DUPLICATE_CHECK_IN") toast.info("Check-in уже выполнен");
        else toast.error(getErrorMessage(e.errorCode));
      }
    } finally { setCheckinLoading(false); }
  }

  async function handleTopUp() {
    const amount = parseInt(topUpAmount);
    if (!amount || amount <= 0) { toast.error("Введите сумму"); return; }
    setTopUpLoading(true);
    try {
      await api.post("/balance/top-up", { user_id: userId, amount });
      toast.success(`Баланс пополнен на ${formatMoney(amount)}`);
      setTopUpOpen(false);
      setTopUpAmount("");
    } catch (e) {
      if (e instanceof ApiError) toast.error(getErrorMessage(e.errorCode));
    } finally { setTopUpLoading(false); }
  }

  async function handleBlock() {
    try {
      await api.post(`/users/${userId}/block`);
      toast.success("Пользователь заблокирован");
      setBlockOpen(false);
      refetchUser();
    } catch (e) {
      if (e instanceof ApiError) toast.error(getErrorMessage(e.errorCode));
    }
  }

  if (userLoading) {
    return (
      <div className="mx-auto max-w-4xl p-4 md:p-6 flex flex-col gap-6">
        <Skeleton className="h-5 w-24" />
        <div className="flex items-center gap-4">
          <Skeleton className="size-16 rounded-full" />
          <div className="flex flex-col gap-2"><Skeleton className="h-5 w-40" /><Skeleton className="h-3 w-24" /></div>
        </div>
        <SkeletonCard /><SkeletonCard />
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="mx-auto max-w-4xl p-4 md:p-6 flex flex-col gap-6">
      <Button variant="ghost" size="sm" asChild className="w-fit -ml-2">
        <Link href="/reception"><ArrowLeft data-icon="inline-start" />Рецепция</Link>
      </Button>

      {/* Profile header */}
      <div className="flex items-center gap-4">
        <Avatar className="size-16">
          {user.photo_url && <AvatarImage src={user.photo_url} />}
          <AvatarFallback className="text-xl">{getInitials(user.first_name, user.last_name)}</AvatarFallback>
        </Avatar>
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold">{user.first_name} {user.last_name}</h1>
            <Badge className={cn("text-xs", USER_STATUS_COLORS[user.status])}>{user.status === "active" ? "Активен" : "Заблокирован"}</Badge>
          </div>
          <p className="text-sm text-muted-foreground">{user.phone}{user.email ? ` · ${user.email}` : ""}</p>
        </div>
      </div>

      <Tabs defaultValue="overview" className="flex flex-col gap-4">
        <TabsList className="w-full grid grid-cols-3">
          <TabsTrigger value="overview">Обзор</TabsTrigger>
          <TabsTrigger value="history">История</TabsTrigger>
          <TabsTrigger value="actions">Действия</TabsTrigger>
        </TabsList>

        {/* ── Overview ──────────────────────────────────────────────── */}
        <TabsContent value="overview" className="flex flex-col gap-4 mt-0">
          {/* Membership */}
          {membershipLoading ? <SkeletonCard /> : membership ? (
            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm">Абонемент</CardTitle>
                  <Badge className={cn("text-xs", STATUS_COLORS[membership.status])}>{STATUS_LABELS[membership.status]}</Badge>
                </div>
              </CardHeader>
              <CardContent className="flex flex-col gap-1 text-sm">
                <span>{membership.level_name} · {membership.window_name}</span>
                <span className="text-muted-foreground">{formatDateShort(membership.start_date)} — {formatDateShort(membership.end_date)}</span>
              </CardContent>
            </Card>
          ) : (
            <Card><CardContent className="py-4 text-center text-sm text-muted-foreground">Нет абонемента</CardContent></Card>
          )}

          {/* Balance */}
          <div className="grid grid-cols-2 gap-3">
            <Card><CardContent className="py-3 px-4 flex flex-col gap-0.5">
              <span className="text-xs text-muted-foreground">Баланс</span>
              <MoneyDisplay amount={balance?.balance ?? 0} className="text-lg font-semibold" />
            </CardContent></Card>
            <Card><CardContent className="py-3 px-4 flex flex-col gap-0.5">
              <span className="text-xs text-muted-foreground">Бонусы</span>
              <span className="text-lg font-semibold tabular-nums">{formatBonuses(balance?.bonus_balance ?? 0)}</span>
            </CardContent></Card>
          </div>
        </TabsContent>

        {/* ── History ───────────────────────────────────────────────── */}
        <TabsContent value="history" className="flex flex-col gap-4 mt-0">
          <section className="flex flex-col gap-2">
            <h3 className="text-sm font-medium text-muted-foreground">Платежи</h3>
            {(payments?.items ?? []).length === 0 ? (
              <p className="text-xs text-muted-foreground py-4 text-center">Нет платежей</p>
            ) : (payments?.items ?? []).slice(0, 10).map((p) => (
              <Card key={p.id}><CardContent className="flex items-center justify-between py-2 px-4 text-sm">
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="text-xs text-muted-foreground">{formatDateShort(p.created_at)}</span>
                  <span className="truncate">{p.description ?? p.type}</span>
                </div>
                <MoneyDisplay amount={p.amount} showSign className="font-medium" />
              </CardContent></Card>
            ))}
          </section>
          <Separator />
          <section className="flex flex-col gap-2">
            <h3 className="text-sm font-medium text-muted-foreground">Посещения</h3>
            {(checkins?.items ?? []).length === 0 ? (
              <p className="text-xs text-muted-foreground py-4 text-center">Нет посещений</p>
            ) : (checkins?.items ?? []).slice(0, 10).map((ci) => (
              <Card key={ci.id}><CardContent className="flex items-center justify-between py-2 px-4 text-sm">
                <span className="text-xs">{formatDateShort(ci.checked_in_at)}, {formatTime(ci.checked_in_at)}</span>
                {ci.bonus_awarded && <Badge variant="secondary" className="text-xs">+бонус</Badge>}
              </CardContent></Card>
            ))}
          </section>
        </TabsContent>

        {/* ── Actions ──────────────────────────────────────────────── */}
        <TabsContent value="actions" className="flex flex-col gap-3 mt-0">
          <Button size="lg" onClick={handleCheckin} disabled={checkinLoading || checkinDone} className="w-full">
            {checkinLoading ? <><Loader2 className="animate-spin" data-icon="inline-start" />Check-in...</> : checkinDone ? "✓ Check-in выполнен" : <><LogIn data-icon="inline-start" />Check-in</>}
          </Button>
          <Button variant="outline" size="lg" onClick={() => setTopUpOpen(true)} className="w-full">
            <Wallet data-icon="inline-start" />Пополнить баланс
          </Button>
          <Button variant="outline" size="lg" asChild className="w-full">
            <Link href={`/membership/plans?user_id=${userId}`}><CreditCard data-icon="inline-start" />Продать абонемент</Link>
          </Button>
          <Button variant="outline" size="lg" asChild className="w-full">
            <Link href={`/shop/services`}><ShoppingBag data-icon="inline-start" />Продать услугу/товар</Link>
          </Button>
          <Separator className="my-2" />
          {user.status === "active" && (
            <Button variant="destructive" size="lg" onClick={() => setBlockOpen(true)} className="w-full">
              <Ban data-icon="inline-start" />Заблокировать
            </Button>
          )}
        </TabsContent>
      </Tabs>

      {/* Top-up dialog */}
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

      {/* Block confirm */}
      <ConfirmDialog
        open={blockOpen}
        onOpenChange={setBlockOpen}
        title="Заблокировать пользователя?"
        description={`${user.first_name} ${user.last_name} не сможет войти в систему и посещать клуб.`}
        variant="destructive"
        confirmText="Заблокировать"
        onConfirm={handleBlock}
      />
    </div>
  );
}
