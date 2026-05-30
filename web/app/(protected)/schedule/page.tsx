"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Calendar as CalendarIcon,
  Clock,
  Users,
  ChevronRight,
  ChevronLeft,
  Plus,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EmptyState } from "@/components/empty-state";
import { CountdownBadge } from "@/components/countdown-badge";
import { ChatEntryButton } from "@/components/chat-entry-button";
import { useAuth } from "@/components/auth-guard";
import { api, ApiError } from "@/lib/api-client";
import { useApiData } from "@/hooks/use-api-data";
import {
  formatTime,
  formatDateShort,
  formatRelativeDate,
  pluralize,
  toMoscowDateStr,
  moscowWeekdayIndex,
  mskWeekDates,
  shiftDateStr,
} from "@/lib/format";
import { cn } from "@/lib/utils";
import { getErrorMessage } from "@/lib/error-messages";
import { toast } from "sonner";
import type {
  ClassOut,
  ClassTypeOut,
  BookingOut,
  PTSessionOut,
  TrainerPublicOut,
  PaginatedResponse,
} from "@/lib/types";

// ── Hooks ─────────────────────────────────────────────────────────────────

// Календарь оперирует строками "YYYY-MM-DD" в МСК — единая семантика
// дня по всему приложению, без TZ-сдвигов и Date.getDay() из локали браузера.

const DAY_NAMES_SHORT = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

// ── Booking status ────────────────────────────────────────────────────────

const BOOKING_STATUS_LABELS: Record<string, string> = {
  confirmed: "Подтверждена",
  cancelled: "Отменена",
  attended: "Посещена",
  no_show: "Неявка",
  late_cancel: "Поздняя отмена",
};

const BOOKING_STATUS_COLORS: Record<string, string> = {
  confirmed: "bg-booking-confirmed text-booking-confirmed-foreground",
  cancelled: "bg-booking-cancelled text-booking-cancelled-foreground",
  attended: "bg-booking-attended text-booking-attended-foreground",
  no_show: "bg-booking-no-show text-booking-no-show-foreground",
  late_cancel: "bg-booking-late-cancel text-booking-late-cancel-foreground",
};

// ── Schedule Tab ──────────────────────────────────────────────────────────

function ScheduleTab({ isTrainer = false, isStaff = false }: { isTrainer?: boolean; isStaff?: boolean }) {
  const router = useRouter();
  const [viewMode, setViewMode] = useState<"today" | "week">("week");
  const [weekRef, setWeekRef] = useState<string>(() => toMoscowDateStr(new Date()));
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [trainerFilter, setTrainerFilter] = useState<string>("all");
  const weekDates = useMemo(() => mskWeekDates(weekRef), [weekRef]);
  const todayStr = toMoscowDateStr(new Date());

  const dateFrom = viewMode === "today" ? todayStr : weekDates[0];
  const dateTo = viewMode === "today" ? todayStr : weekDates[6];

  // Staff: GET /classes (all club classes)
  // Trainer: GET /trainers/me/schedule
  // Client: GET /classes/my-available
  const allClasses = useApiData(
    () => {
      if (!isStaff) return Promise.resolve(null);
      let url = `/classes?page=1&per_page=100&date_from=${dateFrom}&date_to=${dateTo}`;
      if (typeFilter !== "all") url += `&class_type_id=${typeFilter}`;
      if (trainerFilter !== "all") url += `&trainer_id=${trainerFilter}`;
      return api.get<PaginatedResponse<ClassOut>>(url);
    },
    [isStaff, dateFrom, dateTo, typeFilter, trainerFilter]
  );

  const trainerSchedule = useApiData(
    () =>
      isTrainer
        ? api.get<ClassOut[]>(`/trainers/me/schedule?date_from=${dateFrom}&date_to=${dateTo}`)
        : Promise.resolve(null),
    [isTrainer, dateFrom, dateTo]
  );

  const clientClasses = useApiData(
    () => {
      if (isTrainer || isStaff) return Promise.resolve(null);
      let url = `/classes/my-available?page=1&per_page=100&date_from=${dateFrom}&date_to=${dateTo}`;
      if (typeFilter !== "all") url += `&class_type_id=${typeFilter}`;
      return api.get<PaginatedResponse<ClassOut>>(url);
    },
    [isTrainer, isStaff, dateFrom, dateTo, typeFilter]
  );

  // Unified items list
  const classItems: ClassOut[] = isStaff
    ? (allClasses.data?.items ?? [])
    : isTrainer
      ? (trainerSchedule.data ?? [])
      : (clientClasses.data?.items ?? []);
  const isLoading = isStaff
    ? allClasses.loading
    : isTrainer
      ? trainerSchedule.loading
      : clientClasses.loading;

  const classTypes = useApiData(() => api.get<ClassTypeOut[]>("/class-types"));
  const trainers = useApiData(() =>
    isStaff ? api.get<TrainerPublicOut[]>("/trainers") : Promise.resolve(null),
    [isStaff],
  );

  const prevWeek = () => setWeekRef(shiftDateStr(weekRef, -7));
  const nextWeek = () => setWeekRef(shiftDateStr(weekRef, 7));

  const classesByDate = useMemo(() => {
    const map = new Map<string, ClassOut[]>();
    classItems.forEach((cls) => {
      const dateKey = toMoscowDateStr(cls.start_time);
      if (!map.has(dateKey)) map.set(dateKey, []);
      map.get(dateKey)!.push(cls);
    });
    map.forEach((items) => items.sort((a, b) => a.start_time.localeCompare(b.start_time)));
    return map;
  }, [classItems]);

  const displayDates: string[] = viewMode === "today" ? [todayStr] : weekDates;

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-lg border border-border overflow-hidden">
          <button
            onClick={() => setViewMode("today")}
            className={cn(
              "px-3 py-1.5 text-xs font-medium transition-colors",
              viewMode === "today" ? "bg-primary text-primary-foreground" : "hover:bg-accent"
            )}
          >
            Сегодня
          </button>
          <button
            onClick={() => setViewMode("week")}
            className={cn(
              "px-3 py-1.5 text-xs font-medium transition-colors",
              viewMode === "week" ? "bg-primary text-primary-foreground" : "hover:bg-accent"
            )}
          >
            Неделя
          </button>
        </div>

        {viewMode === "week" && (
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={prevWeek}>
              <ChevronLeft className="size-4" />
            </Button>
            <span className="text-xs text-muted-foreground min-w-[120px] text-center">
              {formatDateShort(weekDates[0])} — {formatDateShort(weekDates[6])}
            </span>
            <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={nextWeek}>
              <ChevronRight className="size-4" />
            </Button>
          </div>
        )}

        {!isTrainer && (
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="w-[160px] h-8 text-xs">
              <SelectValue placeholder="Тип занятия" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Все типы</SelectItem>
              {(classTypes.data ?? []).filter((t) => t.is_active).map((t) => (
                <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        {isStaff && (
          <Select value={trainerFilter} onValueChange={setTrainerFilter}>
            <SelectTrigger className="w-[180px] h-8 text-xs">
              <SelectValue placeholder="Тренер" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Все тренеры</SelectItem>
              {(trainers.data ?? []).map((t) => (
                <SelectItem key={t.id} value={t.id}>{t.first_name} {t.last_name ?? ""}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      {/* Classes */}
      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="space-y-2">
              <Skeleton className="h-4 w-24" />
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                {[1, 2, 3].map((j) => (
                  <Skeleton key={j} className="h-20 rounded-lg" />
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : classItems.length === 0 ? (
        <EmptyState
          icon={CalendarIcon}
          title={isTrainer ? "Нет занятий в расписании" : "Нет доступных занятий"}
          description={isTrainer ? "Занятия появятся после добавления администратором" : "Попробуйте изменить фильтры или выбрать другую неделю"}
          className="py-12"
        />
      ) : (
        <div className="space-y-5">
          {displayDates.map((dateKey) => {
            const dayClasses = classesByDate.get(dateKey) ?? [];
            const isToday = dateKey === todayStr;

            return (
              <div key={dateKey}>
                <div className="flex items-center gap-2 mb-2">
                  <span className={cn("text-sm font-medium", isToday && "text-primary")}>
                    {DAY_NAMES_SHORT[moscowWeekdayIndex(dateKey)]},{" "}
                    {formatDateShort(dateKey)}
                  </span>
                  {isToday && (
                    <Badge variant="outline" className="text-[10px] h-5">Сегодня</Badge>
                  )}
                  <span className="text-xs text-muted-foreground">
                    {dayClasses.length} {pluralize(dayClasses.length, "занятие", "занятия", "занятий")}
                  </span>
                </div>

                {dayClasses.length === 0 ? (
                  <p className="text-xs text-muted-foreground pl-2 py-2">Нет занятий</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                    {dayClasses.map((cls) => (
                      <Card
                        key={cls.id}
                        className="p-3 cursor-pointer hover:bg-accent/50 transition-colors"
                        onClick={() => router.push(`/schedule/${cls.id}`)}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium truncate">
                              {cls.class_type_name ?? "Занятие"}
                            </p>
                            <div className="flex items-center gap-1.5 mt-1 text-xs text-muted-foreground">
                              <Clock className="size-3 shrink-0" />
                              <span>{formatTime(cls.start_time)} – {formatTime(cls.end_time)}</span>
                            </div>
                            {cls.trainer_name && (
                              <p className="text-xs text-muted-foreground mt-0.5 truncate">
                                {cls.trainer_name}
                              </p>
                            )}
                          </div>
                          <div className="text-right shrink-0">
                            {(isTrainer || isStaff) ? (
                              <span className="text-xs tabular-nums text-muted-foreground flex items-center gap-1 justify-end">
                                <Users className="size-3" />
                                {cls.booked_count}/{cls.capacity}
                              </span>
                            ) : (
                              <span className={cn(
                                "text-xs tabular-nums",
                                cls.available_spots === 0
                                  ? "text-destructive-subtle-foreground"
                                  : cls.available_spots <= 3
                                    ? "text-warning-subtle-foreground"
                                    : "text-muted-foreground"
                              )}>
                                {cls.available_spots}/{cls.capacity}
                              </span>
                            )}
                            {cls.location && (
                              <p className="text-[10px] text-muted-foreground mt-0.5">
                                {cls.location}
                              </p>
                            )}
                          </div>
                        </div>
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── My Bookings Tab ───────────────────────────────────────────────────────

function MyBookingsTab() {
  const router = useRouter();
  const [showPast, setShowPast] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const bookings = useApiData(() =>
    api.get<PaginatedResponse<BookingOut>>("/bookings/my?page=1&per_page=50")
  );
  const ptSessions = useApiData(() =>
    api.get<PaginatedResponse<PTSessionOut>>("/personal-training/sessions/my?page=1&per_page=50")
  );

  const upcoming = (bookings.data?.items ?? []).filter((b) => b.status === "confirmed");
  const past = (bookings.data?.items ?? []).filter((b) => b.status !== "confirmed");
  const upcomingPT = (ptSessions.data?.items ?? []).filter((s) => s.status === "scheduled");

  async function cancelBooking(id: string) {
    setCancellingId(id);
    try {
      await api.delete(`/bookings/${id}`);
      toast.success("Запись отменена");
      bookings.refetch();
    } catch (e) {
      if (e instanceof ApiError) {
        toast.error(e.errorCode === "LATE_CANCEL_PENALTY"
          ? "Запись отменена. Начислен штраф за позднюю отмену."
          : "Ошибка отмены записи"
        );
      } else {
        toast.error("Ошибка отмены записи");
      }
    } finally {
      setCancellingId(null);
    }
  }

  const isLoading = bookings.loading || ptSessions.loading;

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-medium mb-2">Предстоящие</h3>
        {isLoading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-16 rounded-lg" />
            ))}
          </div>
        ) : upcoming.length === 0 && upcomingPT.length === 0 ? (
          <EmptyState
            icon={CalendarIcon}
            title="Нет предстоящих записей"
            description="Запишитесь на занятие из расписания"
            className="py-8"
          />
        ) : (
          <div className="space-y-2">
            {upcoming.map((booking) => (
              <Card key={booking.id} className="p-3">
                <div className="flex items-center gap-3">
                  <div className="size-9 rounded-lg bg-info-subtle flex items-center justify-center shrink-0">
                    <CalendarIcon className="size-4 text-info-subtle-foreground" />
                  </div>
                  <div
                    className="flex-1 min-w-0 cursor-pointer"
                    onClick={() => router.push(`/schedule/${booking.class_id}`)}
                  >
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
                          <span className="truncate">{booking.trainer_name}</span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {booking.class_start_time && (
                      <CountdownBadge
                        deadline={new Date(booking.class_start_time)}
                        label=""
                        className="hidden sm:flex"
                      />
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs text-destructive hover:text-destructive"
                      disabled={cancellingId === booking.id}
                      onClick={() => cancelBooking(booking.id)}
                    >
                      {cancellingId === booking.id ? "..." : "Отменить"}
                    </Button>
                  </div>
                </div>
              </Card>
            ))}

            {upcomingPT.map((session) => (
              <Card key={session.id} className="p-3">
                <div className="flex items-center gap-3">
                  <div className="size-9 rounded-lg bg-warning-subtle flex items-center justify-center shrink-0">
                    <Users className="size-4 text-warning-subtle-foreground" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium">Персональная тренировка</p>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <span>{formatRelativeDate(session.start_time)}</span>
                      <span>·</span>
                      <span>{formatTime(session.start_time)} – {formatTime(session.end_time)}</span>
                      {session.trainer_name && (
                        <>
                          <span>·</span>
                          <span className="truncate">{session.trainer_name}</span>
                        </>
                      )}
                    </div>
                  </div>
                  <CountdownBadge
                    deadline={new Date(session.start_time)}
                    label=""
                    className="hidden sm:flex"
                  />
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {past.length > 0 && (
        <div>
          <button
            onClick={() => setShowPast(!showPast)}
            className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            <ChevronRight className={cn("size-4 transition-transform", showPast && "rotate-90")} />
            Прошедшие ({past.length})
          </button>
          {showPast && (
            <div className="space-y-2 mt-2">
              {past.map((booking) => (
                <Card key={booking.id} className="p-3 opacity-70">
                  <div className="flex items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm truncate">{booking.class_name ?? "Занятие"}</p>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        {booking.class_start_time && (
                          <span>{formatDateShort(booking.class_start_time)}, {formatTime(booking.class_start_time)}</span>
                        )}
                      </div>
                    </div>
                    <Badge
                      variant="outline"
                      className={cn("text-[10px] border-0 shrink-0", BOOKING_STATUS_COLORS[booking.status])}
                    >
                      {BOOKING_STATUS_LABELS[booking.status]}
                    </Badge>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Create Class Dialog ───────────────────────────────────────────────────

function CreateClassDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onCreated: () => void;
}) {
  const { data: classTypes } = useApiData<ClassTypeOut[]>(() => api.get("/class-types"), []);
  const { data: trainers } = useApiData<TrainerPublicOut[]>(() => api.get("/trainers"), []);

  const [classTypeId, setClassTypeId] = useState("");
  const [trainerId, setTrainerId] = useState("");
  const [date, setDate] = useState("");
  const [startTime, setStartTime] = useState("10:00");
  const [endTime, setEndTime] = useState("11:00");
  const [capacity, setCapacity] = useState("15");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

  const handleCreate = async () => {
    if (!classTypeId || !trainerId || !date || !startTime || !endTime) {
      toast.error("Заполните обязательные поля");
      return;
    }
    setSaving(true);
    try {
      await api.post("/classes", {
        class_type_id: classTypeId,
        trainer_id: trainerId,
        start_time: `${date}T${startTime}:00`,
        end_time: `${date}T${endTime}:00`,
        capacity: parseInt(capacity) || 15,
        location: location || null,
        description: description || null,
      });
      toast.success("Занятие создано");
      onOpenChange(false);
      onCreated();
      // Reset
      setClassTypeId(""); setTrainerId(""); setDate(""); setStartTime("10:00");
      setEndTime("11:00"); setCapacity("15"); setLocation(""); setDescription("");
    } catch (e) {
      toast.error(e instanceof ApiError ? getErrorMessage(e.errorCode) : "Ошибка создания");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Новое занятие</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>Тип занятия *</Label>
            <Select value={classTypeId} onValueChange={setClassTypeId}>
              <SelectTrigger><SelectValue placeholder="Выберите тип" /></SelectTrigger>
              <SelectContent>
                {classTypes?.filter((ct) => ct.is_active).map((ct) => (
                  <SelectItem key={ct.id} value={ct.id}>{ct.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Тренер *</Label>
            <Select value={trainerId} onValueChange={setTrainerId}>
              <SelectTrigger><SelectValue placeholder="Выберите тренера" /></SelectTrigger>
              <SelectContent>
                {trainers?.map((t) => (
                  <SelectItem key={t.id} value={t.id}>{t.first_name} {t.last_name ?? ""}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Дата *</Label>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} min={new Date().toISOString().split("T")[0]} />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div><Label>Начало *</Label><Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} /></div>
            <div><Label>Конец *</Label><Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} /></div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div><Label>Вместимость</Label><Input type="number" value={capacity} onChange={(e) => setCapacity(e.target.value)} min={1} /></div>
            <div><Label>Зал</Label><Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Зал 1" /></div>
          </div>
          <div>
            <Label>Описание</Label>
            <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Утренняя йога" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Отмена</Button>
          <Button onClick={handleCreate} disabled={saving || !classTypeId || !trainerId || !date}>
            {saving ? "Создание..." : "Создать"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────

export default function SchedulePage() {
  const { role } = useAuth();
  const isClient = role === "client";
  const isTrainer = role === "trainer";
  const isStaff = role === "admin" || role === "superadmin";
  const [createOpen, setCreateOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  return (
    <div className="p-4 md:p-6 max-w-6xl">
      {isStaff && (
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-lg font-semibold">Расписание</h1>
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4 mr-1" /> Создать занятие
          </Button>
        </div>
      )}

      {isClient ? (
        <Tabs defaultValue="schedule" className="space-y-4">
          <TabsList>
            <TabsTrigger value="schedule">Расписание</TabsTrigger>
            <TabsTrigger value="bookings">Мои записи</TabsTrigger>
          </TabsList>
          <TabsContent value="schedule">
            <ScheduleTab key={refreshKey} isTrainer={false} />
          </TabsContent>
          <TabsContent value="bookings">
            <MyBookingsTab />
          </TabsContent>
        </Tabs>
      ) : (
        <ScheduleTab key={refreshKey} isTrainer={isTrainer} isStaff={isStaff} />
      )}

      {isStaff && (
        <CreateClassDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          onCreated={() => setRefreshKey((k) => k + 1)}
        />
      )}

      <ChatEntryButton context="Я на странице расписания. Помоги записаться на занятие или узнать расписание." />
    </div>
  );
}
