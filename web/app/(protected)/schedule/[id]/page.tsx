"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Clock,
  MapPin,
  Users,
  User,
  Check,
  X,
  Loader2,
  Pencil,
  Trash2,
  ScanLine,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { QrScanner } from "@/components/qr-scanner";
import { useAuth } from "@/components/auth-guard";
import { api, ApiError } from "@/lib/api-client";
import { useApiData } from "@/hooks/use-api-data";
import { formatTime, formatDate, formatDateShort, pluralize, toMoscowInputs } from "@/lib/format";
import { getErrorMessage } from "@/lib/error-messages";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import type { ClassOut, ClassTypeOut, TrainerPublicOut, BookingOut, PaginatedResponse } from "@/lib/types";

interface Participant {
  booking_id: string;
  user_id: string;
  first_name: string;
  last_name: string | null;
  status: string;
  scanned: boolean;
}

// ── Hook ──────────────────────────────────────────────────────────────────

// ── Class Status ──────────────────────────────────────────────────────────

const CLASS_STATUS_LABELS: Record<string, string> = {
  scheduled: "Запланировано",
  in_progress: "Идёт",
  completed: "Завершено",
  cancelled: "Отменено",
};

const CLASS_STATUS_COLORS: Record<string, string> = {
  scheduled: "bg-info-subtle text-info-subtle-foreground",
  in_progress: "bg-success-subtle text-success-subtle-foreground",
  completed: "bg-muted text-muted-foreground",
  cancelled: "bg-destructive-subtle text-destructive-subtle-foreground",
};

// ── Error messages ────────────────────────────────────────────────────────

const BOOKING_ERROR_MESSAGES: Record<string, string> = {
  CLASS_FULL: "Мест больше нет",
  CLIENT_CONFLICT: "У вас уже есть запись на это время",
  MEMBERSHIP_LEVEL_INSUFFICIENT: "Ваш абонемент не включает групповые занятия",
  OUTSIDE_TIME_WINDOW: "Ваш абонемент не действует в это время",
  MEMBERSHIP_REQUIRED: "Для записи необходим абонемент",
  MEMBERSHIP_FROZEN: "Абонемент заморожен",
  ALREADY_BOOKED: "Вы уже записаны на это занятие",
};

// ── Edit Class Dialog ─────────────────────────────────────────────────────

function EditClassDialog({
  open,
  onOpenChange,
  cls,
  onUpdated,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  cls: ClassOut;
  onUpdated: () => void;
}) {
  const { data: classTypes } = useApiData<ClassTypeOut[]>(() => api.get("/class-types"), []);
  const { data: trainers } = useApiData<TrainerPublicOut[]>(() => api.get("/trainers"), []);

  // Разбираем ISO-время занятия в МСК-инпуты для формы редактирования.
  // slice(0,10)/slice(11,16) сработали бы только при строгом "+03:00" в ответе бэка;
  // toMoscowInputs не зависит от формата UTC-offset.
  const { date: startDate, time: startTimeStr } = toMoscowInputs(cls.start_time);
  const { time: endTimeStr } = toMoscowInputs(cls.end_time);

  const [classTypeId, setClassTypeId] = useState(cls.class_type_id);
  const [trainerId, setTrainerId] = useState(cls.trainer_id);
  const [date, setDate] = useState(startDate);
  const [startTime, setStartTime] = useState(startTimeStr);
  const [endTime, setEndTime] = useState(endTimeStr);
  const [capacity, setCapacity] = useState(String(cls.capacity));
  const [location, setLocation] = useState(cls.location ?? "");
  const [description, setDescription] = useState(cls.description ?? "");
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!classTypeId || !trainerId || !date || !startTime || !endTime) {
      toast.error("Заполните обязательные поля");
      return;
    }
    setSaving(true);
    try {
      await api.patch(`/classes/${cls.id}`, {
        class_type_id: classTypeId,
        trainer_id: trainerId,
        start_time: `${date}T${startTime}:00`,
        end_time: `${date}T${endTime}:00`,
        capacity: parseInt(capacity) || 15,
        location: location || null,
        description: description || null,
      });
      toast.success("Занятие обновлено");
      onOpenChange(false);
      onUpdated();
    } catch (e) {
      toast.error(e instanceof ApiError ? getErrorMessage(e.errorCode) : "Ошибка обновления");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Редактировать занятие</DialogTitle>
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
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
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
            <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Описание занятия" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Отмена</Button>
          <Button onClick={handleSave} disabled={saving || !classTypeId || !trainerId || !date}>
            {saving ? "Сохранение..." : "Сохранить"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────

export default function ClassDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { role, userId } = useAuth();

  const classData = useApiData(() => api.get<ClassOut>(`/classes/${id}`), [id]);
  const myBookings = useApiData(() =>
    api.get<PaginatedResponse<BookingOut>>("/bookings/my?page=1&per_page=100")
  );
  const isStaff = role === "admin" || role === "superadmin" || role === "trainer";
  const participants = useApiData<Participant[]>(
    () => isStaff ? api.get(`/classes/${id}/participants`) : Promise.resolve([]),
    [id, isStaff],
  );

  const [booking, setBooking] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [cancelClassOpen, setCancelClassOpen] = useState(false);
  const [cancellingClass, setCancellingClass] = useState(false);
  const [scanSheetOpen, setScanSheetOpen] = useState(false);
  const [scanStatus, setScanStatus] = useState<{ message: string; type: "idle" | "success" | "error" }>({
    message: "Наведите камеру на QR-код",
    type: "idle",
  });
  const [scanResults, setScanResults] = useState<Array<{ name: string; ok: boolean; message: string }>>([]);
  const isAdmin = role === "admin" || role === "superadmin";
  const isTrainer = role === "trainer";

  // Find if user is booked for this class
  const myBooking = (myBookings.data?.items ?? []).find(
    (b) => b.class_id === id && b.status === "confirmed"
  );

  const cls = classData.data;
  const isBookable = cls?.status === "scheduled" && (cls?.available_spots ?? 0) > 0;
  const isPast = cls ? new Date(cls.end_time) < new Date() : false;

  async function handleBook() {
    setBooking(true);
    try {
      await api.post("/bookings", { class_id: id });
      toast.success("Вы записаны на занятие!");
      classData.refetch();
      myBookings.refetch();
    } catch (e) {
      if (e instanceof ApiError) {
        const msg = BOOKING_ERROR_MESSAGES[e.errorCode] ?? "Ошибка записи";
        if (e.errorCode === "MEMBERSHIP_REQUIRED") {
          toast.error(msg, {
            action: {
              label: "Купить абонемент",
              onClick: () => router.push("/membership/plans"),
            },
          });
        } else if (e.errorCode === "ALREADY_BOOKED") {
          toast.info(msg);
          myBookings.refetch();
        } else {
          toast.error(msg);
        }
      } else {
        toast.error("Ошибка записи на занятие");
      }
    } finally {
      setBooking(false);
    }
  }

  async function handleCancelBooking() {
    if (!myBooking) return;
    setCancelling(true);
    try {
      await api.delete(`/bookings/${myBooking.id}`);
      toast.success("Запись отменена");
      classData.refetch();
      myBookings.refetch();
    } catch (e) {
      if (e instanceof ApiError && e.errorCode === "LATE_CANCEL_PENALTY") {
        toast.warning("Запись отменена. Начислен штраф за позднюю отмену.");
        classData.refetch();
        myBookings.refetch();
      } else {
        toast.error("Ошибка отмены записи");
      }
    } finally {
      setCancelling(false);
      setCancelDialogOpen(false);
    }
  }

  async function handleTrainerScan(value: string) {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(value)) {
      setScanStatus({ message: "Неверный QR-код", type: "error" });
      setTimeout(() => setScanStatus({ message: "Наведите камеру на QR-код", type: "idle" }), 2500);
      return;
    }
    try {
      const result = await api.post<{ user_name: string; message: string; attendance_recorded: boolean }>("/check-in/scan", {
        user_id: value,
        class_id: id,
      });
      const ok = result.attendance_recorded;
      setScanResults((prev) => [{ name: result.user_name, ok, message: result.message }, ...prev]);
      setScanStatus({
        message: `${result.user_name} — ${ok ? "Отмечен" : result.message}`,
        type: ok ? "success" : "error",
      });
      if (ok) {
        participants.refetch();
      }
    } catch (e) {
      const msg = e instanceof ApiError ? getErrorMessage(e.errorCode) : "Ошибка сканирования";
      setScanStatus({ message: msg, type: "error" });
      setScanResults((prev) => [{ name: "?", ok: false, message: msg }, ...prev]);
    }
    setTimeout(() => setScanStatus({ message: "Наведите камеру на QR-код", type: "idle" }), 3000);
  }

  async function handleCancelClass() {
    setCancellingClass(true);
    try {
      await api.delete(`/classes/${id}`);
      toast.success("Занятие отменено");
      router.push("/schedule");
    } catch (e) {
      toast.error(e instanceof ApiError ? getErrorMessage(e.errorCode) : "Ошибка отмены занятия");
    } finally {
      setCancellingClass(false);
      setCancelClassOpen(false);
    }
  }

  // Loading
  if (classData.loading) {
    return (
      <div className="p-4 md:p-6 max-w-3xl space-y-4">
        <div className="flex items-center gap-2">
          <Skeleton className="h-8 w-8 rounded-md" />
          <Skeleton className="h-5 w-48" />
        </div>
        <Skeleton className="h-48 rounded-lg" />
        <Skeleton className="h-12 rounded-lg" />
      </div>
    );
  }

  // Error
  if (classData.error || !cls) {
    return (
      <div className="p-4 md:p-6 max-w-3xl">
        <Button variant="ghost" size="sm" onClick={() => router.back()}>
          <ArrowLeft className="size-4 mr-1" /> Назад
        </Button>
        <div className="py-12 text-center">
          <p className="text-sm text-muted-foreground">Занятие не найдено</p>
          <Button variant="outline" size="sm" className="mt-2" onClick={() => router.push("/schedule")}>
            К расписанию
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 max-w-3xl space-y-4">
      {/* Back */}
      <Button variant="ghost" size="sm" className="gap-1 -ml-2" onClick={() => router.back()}>
        <ArrowLeft className="size-4" /> Назад
      </Button>

      {/* Class info */}
      <Card>
        <CardContent className="p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 className="text-lg font-semibold">{cls.class_type_name ?? "Занятие"}</h1>
              {cls.description && (
                <p className="text-sm text-muted-foreground mt-1">{cls.description}</p>
              )}
            </div>
            <Badge
              variant="outline"
              className={cn("text-xs border-0 shrink-0", CLASS_STATUS_COLORS[cls.status])}
            >
              {CLASS_STATUS_LABELS[cls.status]}
            </Badge>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Clock className="size-4 shrink-0" />
              <div>
                <p>{formatDate(cls.start_time)}</p>
                <p className="font-medium text-foreground">
                  {formatTime(cls.start_time)} – {formatTime(cls.end_time)}
                </p>
              </div>
            </div>

            {cls.trainer_name && (
              <div className="flex items-center gap-2 text-muted-foreground">
                <User className="size-4 shrink-0" />
                <span>{cls.trainer_name}</span>
              </div>
            )}

            {cls.location && (
              <div className="flex items-center gap-2 text-muted-foreground">
                <MapPin className="size-4 shrink-0" />
                <span>{cls.location}</span>
              </div>
            )}

            <div className="flex items-center gap-2 text-muted-foreground">
              <Users className="size-4 shrink-0" />
              <span>
                {cls.booked_count}/{cls.capacity} записано
                {cls.available_spots > 0 && (
                  <span className="ml-1 text-success-subtle-foreground">
                    ({cls.available_spots} {pluralize(cls.available_spots, "место", "места", "мест")})
                  </span>
                )}
                {cls.available_spots === 0 && (
                  <span className="ml-1 text-destructive-subtle-foreground">
                    (мест нет)
                  </span>
                )}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Admin actions */}
      {isAdmin && cls.status === "scheduled" && (
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={() => setEditOpen(true)}
          >
            <Pencil className="size-3.5" /> Редактировать
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5 text-destructive hover:text-destructive hover:bg-destructive/10"
            onClick={() => setCancelClassOpen(true)}
          >
            <Trash2 className="size-3.5" /> Отменить занятие
          </Button>
        </div>
      )}

      {/* Booking action — CLIENT only */}
      {role === "client" && !isPast && cls.status === "scheduled" && (
        <div>
          {myBooking ? (
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                className="flex-1 border-success text-success-subtle-foreground hover:bg-success-subtle"
                disabled
              >
                <Check className="size-4 mr-2" /> Вы записаны
              </Button>
              <Button
                variant="outline"
                className="text-destructive hover:bg-destructive-subtle"
                onClick={() => setCancelDialogOpen(true)}
                disabled={cancelling}
              >
                {cancelling ? <Loader2 className="size-4 animate-spin" /> : "Отменить запись"}
              </Button>
            </div>
          ) : (
            <Button
              className="w-full h-12 text-base"
              disabled={!isBookable || booking}
              onClick={handleBook}
            >
              {booking ? (
                <Loader2 className="size-4 animate-spin mr-2" />
              ) : null}
              {cls.available_spots === 0 ? "Мест нет" : "Записаться"}
            </Button>
          )}
        </div>
      )}

      {isPast && (
        <p className="text-sm text-muted-foreground text-center py-2">
          Занятие уже прошло
        </p>
      )}

      {cls.status === "cancelled" && (
        <p className="text-sm text-destructive-subtle-foreground text-center py-2">
          Занятие отменено
        </p>
      )}

      {/* Participants list — admin/trainer only */}
      {isStaff && (
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <Users className="size-4" />
                Записавшиеся ({participants.loading ? "..." : participants.data?.length ?? 0})
              </CardTitle>
              {isTrainer && cls?.status !== "completed" && cls?.status !== "cancelled" && (
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs gap-1.5"
                  onClick={() => setScanSheetOpen(true)}
                >
                  <ScanLine className="size-3.5" /> Отметить
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            {participants.loading ? (
              <div className="space-y-2 py-2">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex items-center gap-3">
                    <Skeleton className="size-8 rounded-full" />
                    <Skeleton className="h-4 w-32" />
                  </div>
                ))}
              </div>
            ) : !participants.data?.length ? (
              <p className="text-sm text-muted-foreground py-4 text-center">
                Пока никто не записался
              </p>
            ) : (
              <div className="divide-y divide-border">
                {participants.data.map((p) => (
                  <div key={p.booking_id} className="flex items-center gap-3 py-2">
                    <Avatar className="size-8">
                      <AvatarFallback className="text-xs">
                        {(p.first_name[0] ?? "") + (p.last_name?.[0] ?? "")}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">
                        {p.first_name} {p.last_name ?? ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {p.scanned && (
                        <Badge variant="secondary" className="text-xs bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300">
                          <Check className="size-3 mr-0.5" />Отмечен
                        </Badge>
                      )}
                      <Badge variant="outline" className="text-xs capitalize">
                        {p.status === "confirmed" ? "записан" : p.status === "cancelled" ? "отменён" : p.status}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Cancel booking dialog */}
      <ConfirmDialog
        open={cancelDialogOpen}
        onOpenChange={setCancelDialogOpen}
        title="Отменить запись?"
        description="Вы уверены, что хотите отменить запись на это занятие? При поздней отмене может быть начислен штраф."
        variant="destructive"
        confirmText="Отменить запись"
        onConfirm={handleCancelBooking}
      />

      {/* Edit class dialog — admin only */}
      {isAdmin && cls && (
        <EditClassDialog
          open={editOpen}
          onOpenChange={setEditOpen}
          cls={cls}
          onUpdated={() => classData.refetch()}
        />
      )}

      {/* Cancel class dialog — admin only */}
      <ConfirmDialog
        open={cancelClassOpen}
        onOpenChange={setCancelClassOpen}
        title="Отменить занятие?"
        description={`Занятие «${cls?.class_type_name ?? ""}» будет отменено. ${
          (cls?.booked_count ?? 0) > 0
            ? `Записанные клиенты (${cls?.booked_count}) получат уведомление об отмене.`
            : ""
        } Это действие нельзя отменить.`}
        variant="destructive"
        confirmText={cancellingClass ? "Отмена..." : "Отменить занятие"}
        onConfirm={handleCancelClass}
      />

      {/* Trainer scan sheet */}
      <Sheet open={scanSheetOpen} onOpenChange={setScanSheetOpen}>
        <SheetContent side="right" className="w-full sm:max-w-md flex flex-col gap-4">
          <SheetHeader>
            <SheetTitle>Отметить участников</SheetTitle>
          </SheetHeader>

          <QrScanner
            onScan={handleTrainerScan}
            statusMessage={scanStatus.message}
            status={scanStatus.type}
          />

          {/* Scan results */}
          {scanResults.length > 0 && (
            <div className="flex-1 overflow-y-auto">
              <p className="text-xs text-muted-foreground mb-2">
                Отмечено: {scanResults.filter((r) => r.ok).length}
              </p>
              <div className="space-y-1">
                {scanResults.map((r, i) => (
                  <div
                    key={i}
                    className={cn(
                      "flex items-center gap-2 text-sm px-2 py-1.5 rounded",
                      r.ok
                        ? "bg-green-50 dark:bg-green-950/20"
                        : "bg-red-50 dark:bg-red-950/20",
                    )}
                  >
                    {r.ok ? (
                      <Check className="size-3.5 text-green-600 shrink-0" />
                    ) : (
                      <X className="size-3.5 text-red-600 shrink-0" />
                    )}
                    <span className="truncate">{r.name}</span>
                    {!r.ok && (
                      <span className="text-xs text-muted-foreground ml-auto shrink-0">{r.message}</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
