"use client";


import { LineChart, Line, XAxis, YAxis, ResponsiveContainer, Tooltip } from "recharts";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CreditCard,
  Wallet,
  Flame,
  Calendar,
  Clock,
  MapPin,
  Users,
  ChevronRight,
  X,
  TrendingUp,
  Dumbbell,
  Receipt,
  QrCode,
  ScanLine,
  FileText,
  Settings,
  Cog,
  UserCheck,
  BarChart3,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { StatCard } from "@/components/stat-card";
import { EmptyState } from "@/components/empty-state";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { MoneyDisplay } from "@/components/money-display";
import { QRCodeSVG } from "qrcode.react";
import { useAuth } from "@/components/auth-guard";
import { api } from "@/lib/api-client";
import { formatMoney, formatBonuses, formatTime, formatDateShort, formatRelativeDate, pluralize, toMoscowDateStr } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ChatEntryButton } from "@/components/chat-entry-button";
import type {
  UserRole,
  MembershipOut,
  BalanceOut,
  BonusSummaryOut,
  StreakOut,
  BookingOut,
  ClassOut,
  PTPackageOut,
  SummaryReportOut,
  CheckInOut,
  RevenueTrendOut,
} from "@/lib/types";
import { useApiData } from "@/hooks/use-api-data";
import { useState } from "react";

// ── Hooks for parallel data fetching ──────────────────────────────────────

// ── CLIENT Dashboard ──────────────────────────────────────────────────────

function ClientDashboard() {
  const router = useRouter();
  const { userId } = useAuth();
  const [qrOpen, setQrOpen] = useState(false);

  const membership = useApiData(() => api.get<MembershipOut | null>("/memberships/my"));
  const balance = useApiData(() => api.get<BalanceOut>("/balance/my"));
  const bonus = useApiData(() => api.get<BonusSummaryOut>("/bonuses/my"));
  const streak = useApiData(() => api.get<StreakOut>("/bonuses/streak/my"));
  const bookings = useApiData(() => api.get<{ items: BookingOut[] }>("/bookings/my?page=1&per_page=3"));
  const classes = useApiData(() => api.get<{ items: ClassOut[] }>("/classes/my-available?page=1&per_page=8"));
  const ptPackages = useApiData(() => api.get<PTPackageOut[]>("/personal-training/packages/my"));

  const confirmedBookings = bookings.data?.items?.filter((b) => b.status === "confirmed") ?? [];
  const activePackage = ptPackages.data?.find((p) => p.is_active);

  const membershipStatusLabel: Record<string, string> = {
    active: "Активен",
    frozen: "Заморожен",
    expired: "Истёк",
    cancelled: "Отменён",
  };

  const membershipStatusColor: Record<string, string> = {
    active: "bg-membership-active text-membership-active-foreground",
    frozen: "bg-membership-frozen text-membership-frozen-foreground",
    expired: "bg-membership-expired text-membership-expired-foreground",
    cancelled: "bg-membership-cancelled text-membership-cancelled-foreground",
  };

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-5xl">
      {/* Row 1: Membership + Balance */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Block 1: Membership Card */}
        {membership.loading ? (
          <Card className="p-4">
            <div className="space-y-3">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-3 w-40" />
            </div>
          </Card>
        ) : membership.data ? (
          <Card
            className="p-4 cursor-pointer hover:bg-accent/50 transition-colors relative"
            onClick={() => router.push("/membership")}
          >
            <div className="flex items-start justify-between">
              <div className="space-y-1.5 min-w-0">
                <div className="flex items-center gap-2">
                  <CreditCard className="size-4 text-muted-foreground shrink-0" />
                  <span className="text-sm font-medium truncate">
                    {membership.data.level_name ?? "Абонемент"}
                  </span>
                  <Badge
                    variant="outline"
                    className={cn(
                      "text-[10px] border-0 shrink-0",
                      membershipStatusColor[membership.data.status]
                    )}
                  >
                    {membershipStatusLabel[membership.data.status]}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {membership.data.window_name && `${membership.data.window_name} · `}
                  до {formatDateShort(membership.data.current_period_end)}
                </p>
                {membership.data.status === "frozen" && (
                  <p className="text-xs text-info-subtle-foreground">
                    Заморожен (использовано заморозок: {membership.data.freeze_count})
                  </p>
                )}
              </div>
              {/* Mini QR — tap to expand */}
              <button
                onClick={(e) => { e.stopPropagation(); setQrOpen(true); }}
                className="size-12 rounded-lg bg-white flex items-center justify-center shrink-0 ml-3 hover:ring-2 hover:ring-primary transition-all"
              >
                {userId ? (
                  <QRCodeSVG value={userId} size={40} level="M" />
                ) : (
                  <QrCode className="size-6 text-muted-foreground" />
                )}
              </button>
            </div>
          </Card>
        ) : (
          <Card className="p-4">
            <EmptyState
              icon={CreditCard}
              title="Нет абонемента"
              description="Приобретите абонемент для доступа к залу"
              cta={{ label: "Выбрать абонемент", href: "/membership/plans" }}
              className="py-4"
            />
          </Card>
        )}

        {/* Block 2: Balance & Bonuses */}
        {balance.loading || bonus.loading ? (
          <Card className="p-4">
            <div className="space-y-3">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-6 w-32" />
              <Skeleton className="h-3 w-40" />
            </div>
          </Card>
        ) : (
          <Card
            className="p-4 cursor-pointer hover:bg-accent/50 transition-colors"
            onClick={() => router.push("/transactions")}
          >
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Wallet className="size-4 text-muted-foreground" />
                <span className="text-sm font-medium">Баланс и бонусы</span>
              </div>
              <div className="flex items-baseline gap-4">
                <div>
                  <span className="text-lg font-semibold tabular-nums">
                    {formatMoney(balance.data?.balance ?? 0)}
                  </span>
                </div>
                <div className="text-sm text-muted-foreground tabular-nums">
                  {formatBonuses(bonus.data?.bonus_balance ?? 0)}
                </div>
              </div>
              {streak.data && streak.data.streak_days > 0 && (
                <div className="flex items-center gap-1.5">
                  <Flame className="size-3.5 text-streak-active" />
                  <span className="text-xs text-muted-foreground">
                    Серия: {streak.data.streak_days} {pluralize(streak.data.streak_days, "день", "дня", "дней")}
                    {streak.data.multiplier > 1 && (
                      <span className="text-streak-active-foreground font-medium ml-1">
                        ×{streak.data.multiplier}
                      </span>
                    )}
                    {streak.data.next_tier_at && (
                      <span className="ml-1">
                        · до ×{streak.data.multiplier + 0.5} ещё {streak.data.next_tier_at - streak.data.streak_days}
                      </span>
                    )}
                  </span>
                </div>
              )}
            </div>
          </Card>
        )}
      </div>

      {/* Row 2: Upcoming Bookings + PT */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Block 3: Upcoming Bookings */}
        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-medium">Ближайшие записи</CardTitle>
            <Button variant="ghost" size="sm" className="text-xs h-7" asChild>
              <Link href="/schedule">Все записи</Link>
            </Button>
          </CardHeader>
          <CardContent className="pt-0">
            {bookings.loading ? (
              <div className="space-y-2">
                {[1, 2].map((i) => (
                  <div key={i} className="flex items-center gap-3 py-2">
                    <Skeleton className="size-9 rounded-lg" />
                    <div className="flex-1 space-y-1.5">
                      <Skeleton className="h-3.5 w-32" />
                      <Skeleton className="h-3 w-24" />
                    </div>
                  </div>
                ))}
              </div>
            ) : confirmedBookings.length === 0 ? (
              <EmptyState
                icon={Calendar}
                title="Нет предстоящих записей"
                description="Запишитесь на занятие"
                cta={{ label: "Расписание", href: "/schedule" }}
                className="py-6"
              />
            ) : (
              <div className="space-y-1">
                {confirmedBookings.map((booking) => (
                  <div
                    key={booking.id}
                    className="flex items-center gap-3 py-2 px-2 -mx-2 rounded-lg hover:bg-accent/50 transition-colors"
                  >
                    <div className="size-9 rounded-lg bg-info-subtle flex items-center justify-center shrink-0">
                      <Calendar className="size-4 text-info-subtle-foreground" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">
                        {booking.class_name ?? "Занятие"}
                      </p>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        {booking.class_start_time && (
                          <>
                            <span>{formatRelativeDate(booking.class_start_time)}</span>
                            <span>·</span>
                            <span>{formatTime(booking.class_start_time)}</span>
                          </>
                        )}
                        {booking.trainer_name && (
                          <>
                            <span>·</span>
                            <span>{booking.trainer_name}</span>
                          </>
                        )}
                      </div>
                    </div>
                    <ChevronRight className="size-4 text-muted-foreground shrink-0" />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Block 5: Personal Training */}
        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-medium">Персональные тренировки</CardTitle>
            <Button variant="ghost" size="sm" className="text-xs h-7" asChild>
              <Link href="/training">Подробнее</Link>
            </Button>
          </CardHeader>
          <CardContent className="pt-0">
            {ptPackages.loading ? (
              <div className="space-y-2 py-2">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-3 w-32" />
              </div>
            ) : activePackage ? (
              <div className="py-2 space-y-2">
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-semibold tabular-nums">
                    {activePackage.remaining_sessions}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    из {activePackage.total_sessions} {pluralize(activePackage.total_sessions, "тренировка", "тренировки", "тренировок")}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Действует до {formatDateShort(activePackage.expires_at)}
                </p>
                <Button variant="outline" size="sm" className="mt-1" asChild>
                  <Link href="/training">Записаться</Link>
                </Button>
              </div>
            ) : (
              <EmptyState
                icon={Dumbbell}
                title="Нет пакета ПТ"
                description="Попробуйте персональные тренировки"
                cta={{ label: "Тренеры", href: "/trainers" }}
                className="py-6"
              />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Block 4: Club Schedule — horizontal scroll */}
      {membership.data && (
        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-medium">Расписание клуба</CardTitle>
            <Button variant="ghost" size="sm" className="text-xs h-7" asChild>
              <Link href="/schedule">Полное расписание</Link>
            </Button>
          </CardHeader>
          <CardContent className="pt-0">
            {classes.loading ? (
              <div className="flex gap-3 overflow-hidden">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="shrink-0 w-48 space-y-2 p-3 rounded-lg border border-border">
                    <Skeleton className="h-4 w-28" />
                    <Skeleton className="h-3 w-20" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                ))}
              </div>
            ) : (classes.data?.items?.length ?? 0) === 0 ? (
              <p className="text-sm text-muted-foreground py-4">Нет доступных занятий</p>
            ) : (
              <div className="flex gap-3 overflow-x-auto pb-2 -mx-1 px-1 scrollbar-none">
                {classes.data!.items.map((cls) => (
                  <div
                    key={cls.id}
                    className="shrink-0 w-52 p-3 rounded-lg border border-border hover:bg-accent/50 transition-colors cursor-pointer"
                    onClick={() => router.push(`/schedule/${cls.id}`)}
                  >
                    <p className="text-sm font-medium truncate">{cls.class_type_name ?? "Занятие"}</p>
                    <div className="flex items-center gap-1 mt-1 text-xs text-muted-foreground">
                      <Clock className="size-3" />
                      <span>{formatTime(cls.start_time)} – {formatTime(cls.end_time)}</span>
                    </div>
                    {cls.trainer_name && (
                      <p className="text-xs text-muted-foreground mt-0.5 truncate">
                        {cls.trainer_name}
                      </p>
                    )}
                    <div className="flex items-center justify-between mt-2">
                      <span className="text-xs text-muted-foreground">
                        <Users className="size-3 inline mr-1" />
                        {cls.available_spots} {pluralize(cls.available_spots, "место", "места", "мест")}
                      </span>
                      <Button variant="outline" size="sm" className="h-6 text-xs px-2">
                        Записаться
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Block 6: Quick Links */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: "Прогресс", href: "/progress", icon: TrendingUp },
          { label: "Тренеры", href: "/trainers", icon: Dumbbell },
          { label: "Операции", href: "/transactions", icon: Receipt },
        ].map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="flex flex-col items-center gap-2 p-4 rounded-lg border border-border hover:bg-accent/50 transition-colors"
          >
            <link.icon className="size-5 text-muted-foreground" />
            <span className="text-xs font-medium">{link.label}</span>
          </Link>
        ))}
      </div>

      {/* QR Pass Dialog */}
      <Dialog open={qrOpen} onOpenChange={setQrOpen}>
        <DialogContent className="sm:max-w-xs">
          <DialogHeader>
            <DialogTitle className="text-center">Ваш QR-пропуск</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col items-center gap-4 py-4">
            {userId && (
              <div className="bg-white p-4 rounded-xl">
                <QRCodeSVG value={userId} size={200} level="H" />
              </div>
            )}
            <p className="text-sm text-muted-foreground text-center">
              Покажите этот код администратору для check-in
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ── TRAINER Dashboard ─────────────────────────────────────────────────────

function TrainerDashboard() {
  const router = useRouter();
  const todayStr = toMoscowDateStr(new Date());

  const todaySchedule = useApiData(() =>
    api.get<{ items: ClassOut[] }>(`/classes?date_from=${todayStr}&date_to=${todayStr}&page=1&per_page=20`)
  );
  const upcoming = useApiData(() =>
    api.get<{ items: ClassOut[] }>(`/classes?date_from=${todayStr}&page=1&per_page=10`)
  );
  const stats = useApiData(() => api.get<{ total_group_classes: number; total_pt_sessions: number; average_attendance: number }>("/trainers/me/stats"));

  const todayClasses = (todaySchedule.data?.items ?? []).sort(
    (a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime()
  );
  const upcomingClasses = (upcoming.data?.items ?? []).sort(
    (a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime()
  );
  const nextClass = upcomingClasses.find((c) => new Date(c.start_time) > new Date());

  // Find class that is currently happening (±15 min from start/end)
  const now = new Date();
  const currentClass = todayClasses.find((cls) => {
    const start = new Date(cls.start_time);
    const end = new Date(cls.end_time);
    return now >= new Date(start.getTime() - 15 * 60000) && now <= new Date(end.getTime() + 15 * 60000);
  });

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-5xl">
      {/* Current class — quick attendance */}
      {currentClass && (
        <Card className="border-primary/50 bg-primary/5">
          <CardContent className="p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <Badge variant="outline" className="text-[10px] border-primary/30 text-primary bg-primary/10">
                    Идёт сейчас
                  </Badge>
                </div>
                <p className="text-sm font-semibold truncate">{currentClass.class_type_name ?? "Занятие"}</p>
                <p className="text-xs text-muted-foreground">
                  {formatTime(currentClass.start_time)} – {formatTime(currentClass.end_time)}
                  {currentClass.location && ` · ${currentClass.location}`}
                  {" · "}{currentClass.booked_count}/{currentClass.capacity} записано
                </p>
              </div>
              <Button size="sm" onClick={() => router.push(`/schedule/${currentClass.id}`)}>
                <ScanLine className="size-4 mr-1.5" />
                Отметить
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-3">
        <StatCard
          label="Занятий сегодня"
          value={todayClasses.length}
          icon={Calendar}
          loading={todaySchedule.loading}
        />
        <StatCard
          label="ПТ-клиентов"
          value={stats.data?.total_pt_sessions ?? 0}
          icon={UserCheck}
          loading={stats.loading}
        />
        <StatCard
          label="Средняя посещаемость"
          value={stats.data?.average_attendance ? `${Math.round(stats.data.average_attendance)}%` : "—"}
          icon={BarChart3}
          loading={stats.loading}
        />
      </div>

      {/* Today's schedule */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <Card className="md:col-span-3">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Расписание на сегодня</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            {todaySchedule.loading ? (
              <div className="space-y-2">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex gap-3 py-2">
                    <Skeleton className="w-12 h-4" />
                    <div className="flex-1 space-y-1">
                      <Skeleton className="h-4 w-40" />
                      <Skeleton className="h-3 w-24" />
                    </div>
                  </div>
                ))}
              </div>
            ) : todayClasses.length === 0 ? (
              <EmptyState
                icon={Calendar}
                title="Сегодня нет занятий"
                description="Отдыхайте или проверьте расписание на другие дни"
                className="py-8"
              />
            ) : (
              <div className="space-y-1">
                {todayClasses.map((cls) => {
                  const isPast = new Date(cls.end_time) < new Date();
                  return (
                    <div
                      key={cls.id}
                      className={cn(
                        "flex items-center gap-3 py-2 px-2 -mx-2 rounded-lg hover:bg-accent/50 transition-colors cursor-pointer",
                        isPast && "opacity-50"
                      )}
                      onClick={() => router.push(`/schedule/${cls.id}`)}
                    >
                      <span className="text-xs tabular-nums text-muted-foreground w-12 shrink-0">
                        {formatTime(cls.start_time)}
                      </span>
                      <div className="w-0.5 h-8 rounded-full bg-primary shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{cls.class_type_name ?? "Занятие"}</p>
                        <p className="text-xs text-muted-foreground">
                          {cls.booked_count}/{cls.capacity} записано
                          {cls.location && ` · ${cls.location}`}
                        </p>
                      </div>
                      <ChevronRight className="size-4 text-muted-foreground shrink-0" />
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Next class detail */}
        <Card className="md:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Ближайшее занятие</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            {upcoming.loading ? (
              <div className="space-y-2 py-4">
                <Skeleton className="h-5 w-36" />
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-4 w-24" />
              </div>
            ) : nextClass ? (
              <div className="py-2 space-y-2">
                <p className="text-base font-semibold">{nextClass.class_type_name ?? "Занятие"}</p>
                <div className="text-sm text-muted-foreground space-y-1">
                  <div className="flex items-center gap-1.5">
                    <Calendar className="size-3.5" />
                    <span>{formatDateShort(nextClass.start_time)}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Clock className="size-3.5" />
                    <span>{formatTime(nextClass.start_time)} – {formatTime(nextClass.end_time)}</span>
                  </div>
                  {nextClass.location && (
                    <div className="flex items-center gap-1.5">
                      <MapPin className="size-3.5" />
                      <span>{nextClass.location}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-1.5">
                    <Users className="size-3.5" />
                    <span>{nextClass.booked_count}/{nextClass.capacity} записано</span>
                  </div>
                </div>
                <Button size="sm" className="mt-2" onClick={() => router.push(`/schedule/${nextClass.id}`)}>
                  Подробнее
                </Button>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground py-4">Нет ближайших занятий</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Quick links */}
      <div className="grid grid-cols-2 gap-3">
        <Link
          href="/clients"
          className="flex flex-col items-center gap-2 p-4 rounded-lg border border-border hover:bg-accent/50 transition-colors"
        >
          <UserCheck className="size-5 text-muted-foreground" />
          <span className="text-xs font-medium">Мои клиенты</span>
        </Link>
        <Link
          href="/salary"
          className="flex flex-col items-center gap-2 p-4 rounded-lg border border-border hover:bg-accent/50 transition-colors"
        >
          <Wallet className="size-5 text-muted-foreground" />
          <span className="text-xs font-medium">Зарплата</span>
        </Link>
      </div>
    </div>
  );
}

// ── ADMIN Dashboard ───────────────────────────────────────────────────────

function AdminDashboard() {
  const router = useRouter();
  const todayStr = toMoscowDateStr(new Date());

  const checkins = useApiData(() => api.get<CheckInOut[]>("/check-in/today"));
  const summary = useApiData(() => api.get<SummaryReportOut>("/reports/summary"));
  const classes = useApiData(() => api.get<{ items: ClassOut[] }>(`/classes?date_from=${todayStr}&limit=3&page=1&per_page=3`));

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-5xl">
      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <StatCard
          label="Check-in сегодня"
          value={checkins.data?.length ?? 0}
          icon={ScanLine}
          loading={checkins.loading}
          className="cursor-pointer"
        />
        <StatCard
          label="Активных абонементов"
          value={summary.data?.total_active_memberships ?? 0}
          icon={CreditCard}
          loading={summary.loading}
        />
        <StatCard
          label="Выручка (месяц)"
          value={summary.data ? formatMoney(summary.data.revenue_this_month) : "—"}
          icon={Wallet}
          loading={summary.loading}
        />
      </div>

      {/* Quick actions + Upcoming classes */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-medium">Последние check-in</CardTitle>
            <Button variant="ghost" size="sm" className="text-xs h-7" asChild>
              <Link href="/reception">Рецепция</Link>
            </Button>
          </CardHeader>
          <CardContent className="pt-0">
            {checkins.loading ? (
              <div className="space-y-2">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex gap-3 py-1.5">
                    <Skeleton className="h-4 w-12" />
                    <Skeleton className="h-4 flex-1" />
                  </div>
                ))}
              </div>
            ) : (checkins.data?.length ?? 0) === 0 ? (
              <p className="text-sm text-muted-foreground py-4">Сегодня ещё нет check-in&apos;ов</p>
            ) : (
              <div className="space-y-1">
                {checkins.data!.slice(0, 5).map((ci: CheckInOut) => (
                  <div
                    key={ci.id}
                    className="flex items-center justify-between py-1.5 px-2 -mx-2 rounded-lg"
                  >
                    <span className="text-sm truncate flex-1">{ci.user_name ?? "Клиент"}</span>
                    <span className="text-xs text-muted-foreground tabular-nums shrink-0">
                      {formatTime(ci.checked_in_at)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">Ближайшие занятия</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            {classes.loading ? (
              <div className="space-y-2">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex gap-3 py-1.5">
                    <Skeleton className="h-4 w-12" />
                    <Skeleton className="h-4 flex-1" />
                  </div>
                ))}
              </div>
            ) : (classes.data?.items?.length ?? 0) === 0 ? (
              <p className="text-sm text-muted-foreground py-4">Нет запланированных занятий</p>
            ) : (
              <div className="space-y-1">
                {classes.data!.items.map((cls) => (
                  <div
                    key={cls.id}
                    className="flex items-center gap-3 py-1.5 px-2 -mx-2 rounded-lg hover:bg-accent/50 transition-colors cursor-pointer"
                    onClick={() => router.push(`/schedule/${cls.id}`)}
                  >
                    <span className="text-xs tabular-nums text-muted-foreground w-10 shrink-0">
                      {formatTime(cls.start_time)}
                    </span>
                    <span className="text-sm truncate flex-1">{cls.class_type_name ?? "Занятие"}</span>
                    <span className="text-xs text-muted-foreground">
                      {cls.booked_count}/{cls.capacity}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// ── SUPERADMIN Dashboard ──────────────────────────────────────────────────

function SuperadminDashboard() {
  const router = useRouter();
  const todayStr = toMoscowDateStr(new Date());
  const summary = useApiData(() => api.get<SummaryReportOut>("/reports/summary"));
  const checkins = useApiData(() => api.get<CheckInOut[]>("/check-in/today"));
  const classes = useApiData(() => api.get<{ items: ClassOut[] }>(`/classes?date_from=${todayStr}&limit=3&page=1&per_page=3`));
  const revenueTrend = useApiData(() => api.get<RevenueTrendOut[]>("/reports/revenue-trend?months=6"));

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-5xl">
      {/* Stats grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {/* Revenue with sparkline */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Выручка (месяц)</CardTitle>
            <Wallet className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {summary.loading ? "—" : formatMoney(summary.data?.revenue_this_month ?? 0)}
            </div>
            <div className="h-8 mt-2">
              {revenueTrend.loading ? (
                <Skeleton className="h-8 w-full" />
              ) : revenueTrend.data && revenueTrend.data.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={revenueTrend.data}>
                    <Line
                      type="monotone"
                      dataKey="revenue"
                      stroke="#8884d8"
                      strokeWidth={2}
                      dot={false}
                    />
                    <Tooltip
                      formatter={(value: number) => [formatMoney(value), "Выручка"]}
                      labelFormatter={(label) => `Месяц: ${label}`}
                    />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="text-xs text-muted-foreground">Нет данных</div>
              )}
            </div>
          </CardContent>
        </Card>
        
        <StatCard
          label="Активных абонементов"
          value={summary.data?.total_active_memberships ?? 0}
          icon={CreditCard}
          loading={summary.loading}
        />
        <StatCard
          label="Заморожено"
          value={summary.data?.total_frozen_memberships ?? 0}
          icon={CreditCard}
          loading={summary.loading}
        />
        <StatCard
          label="Тренеров"
          value={summary.data?.total_trainers ?? 0}
          icon={UserCheck}
          loading={summary.loading}
        />
      </div>

      {/* Recent check-ins + Upcoming classes */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-medium">Последние check-in</CardTitle>
            <Button variant="ghost" size="sm" className="text-xs h-7" asChild>
              <Link href="/reception">Рецепция</Link>
            </Button>
          </CardHeader>
          <CardContent className="pt-0">
            {checkins.loading ? (
              <div className="space-y-2">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex gap-3 py-1.5">
                    <Skeleton className="h-4 w-12" />
                    <Skeleton className="h-4 flex-1" />
                  </div>
                ))}
              </div>
            ) : (checkins.data?.length ?? 0) === 0 ? (
              <p className="text-sm text-muted-foreground py-4">Сегодня ещё нет check-in&apos;ов</p>
            ) : (
              <div className="space-y-1">
                {checkins.data!.slice(0, 5).map((ci: CheckInOut) => (
                  <div
                    key={ci.id}
                    className="flex items-center justify-between py-1.5 px-2 -mx-2 rounded-lg"
                  >
                    <span className="text-sm truncate flex-1">{ci.user_name ?? "Клиент"}</span>
                    <span className="text-xs text-muted-foreground tabular-nums shrink-0">
                      {formatTime(ci.checked_in_at)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-medium">Ближайшие занятия</CardTitle>
            <Button variant="ghost" size="sm" className="text-xs h-7" asChild>
              <Link href="/schedule">Расписание</Link>
            </Button>
          </CardHeader>
          <CardContent className="pt-0">
            {classes.loading ? (
              <div className="space-y-2">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex gap-3 py-1.5">
                    <Skeleton className="h-4 w-12" />
                    <Skeleton className="h-4 flex-1" />
                  </div>
                ))}
              </div>
            ) : (classes.data?.items?.length ?? 0) === 0 ? (
              <p className="text-sm text-muted-foreground py-4">Нет запланированных занятий</p>
            ) : (
              <div className="space-y-1">
                {classes.data!.items.map((cls) => (
                  <div
                    key={cls.id}
                    className="flex items-center gap-3 py-1.5 px-2 -mx-2 rounded-lg hover:bg-accent/50 transition-colors cursor-pointer"
                    onClick={() => router.push(`/schedule/${cls.id}`)}
                  >
                    <span className="text-xs tabular-nums text-muted-foreground w-10 shrink-0">
                      {formatTime(cls.start_time)}
                    </span>
                    <span className="text-sm truncate flex-1">{cls.class_type_name ?? "Занятие"}</span>
                    <span className="text-xs text-muted-foreground">
                      {cls.booked_count}/{cls.capacity}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────

export default function DashboardPage() {
  const { role } = useAuth();

  let content;
  switch (role) {
    case "client":
      content = <ClientDashboard />;
      break;
    case "trainer":
      content = <TrainerDashboard />;
      break;
    case "admin":
      content = <AdminDashboard />;
      break;
    case "superadmin":
      content = <SuperadminDashboard />;
      break;
    default:
      content = <ClientDashboard />;
  }

  return (
    <>
      {content}
      <ChatEntryButton context="Я на главной странице. Помоги мне разобраться." />
    </>
  );
}
