"use client";

import { useState } from "react";
import {
  Layers,
  Clock,
  CalendarDays,
  DollarSign,
  Plus,
  Pencil,
  Trash2,
  Check,
  X,
  Star,
  Palette,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { MoneyDisplay } from "@/components/money-display";
import { EmptyState } from "@/components/empty-state";
import { useAuth } from "@/components/auth-guard";
import { api, ApiError } from "@/lib/api-client";
import { useApiData } from "@/hooks/use-api-data";
import { getErrorMessage } from "@/lib/error-messages";
import { toast } from "sonner";
import type {
  MembershipLevelOut,
  TimeWindowOut,
  MembershipDurationOut,
  BasePriceOut,
  PriceOverrideOut,
  ClassTypeOut,
} from "@/lib/types";

// ── Hook ──────────────────────────────────────────────────────────────────

// ── Skeleton ──────────────────────────────────────────────────────────────

function TableSkeleton({ rows = 5, cols = 4 }: { rows?: number; cols?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex gap-4">
          {Array.from({ length: cols }).map((_, j) => (
            <Skeleton key={j} className="h-8 flex-1" />
          ))}
        </div>
      ))}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// TAB 1: LEVELS
// ═══════════════════════════════════════════════════════════════════════════

function LevelsTab() {
  const { data: levels, loading, refetch } = useApiData<MembershipLevelOut[]>(
    () => api.get("/membership-levels"),
    [],
  );
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<MembershipLevelOut | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MembershipLevelOut | null>(null);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [groupAccess, setGroupAccess] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [sortOrder, setSortOrder] = useState(0);

  const openCreate = () => {
    setEditing(null);
    setName(""); setSlug(""); setDescription("");
    setGroupAccess(false); setIsActive(true); setSortOrder(0);
    setDialogOpen(true);
  };

  const openEdit = (level: MembershipLevelOut) => {
    setEditing(level);
    setName(level.name); setSlug(level.slug);
    setDescription(level.description ?? "");
    setGroupAccess(level.group_access); setIsActive(level.is_active);
    setSortOrder(level.sort_order);
    setDialogOpen(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const body = {
        name,
        slug: slug || name.toLowerCase().replace(/\s+/g, "-"),
        description: description || null,
        group_access: groupAccess,
        is_active: isActive,
        sort_order: sortOrder,
      };
      if (editing) {
        await api.patch(`/membership-levels/${editing.id}`, body);
        toast.success("Уровень обновлён");
      } else {
        await api.post("/membership-levels", body);
        toast.success("Уровень создан");
      }
      setDialogOpen(false);
      refetch();
    } catch (e) {
      toast.error(e instanceof ApiError ? getErrorMessage(e.errorCode) : "Ошибка сохранения");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await api.delete(`/membership-levels/${deleteTarget.id}`);
      toast.success("Уровень удалён");
      setDeleteTarget(null);
      refetch();
    } catch (e) {
      toast.error(e instanceof ApiError ? getErrorMessage(e.errorCode) : "Ошибка удаления");
    }
  };

  if (loading) return <TableSkeleton cols={6} />;

  return (
    <>
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm text-muted-foreground">Уровни определяют набор доступных зон клуба</p>
        <Button size="sm" onClick={openCreate}>
          <Plus className="h-4 w-4 mr-1" /> Добавить уровень
        </Button>
      </div>

      {!levels?.length ? (
        <EmptyState icon={Layers} title="Нет уровней" description="Создайте первый уровень абонемента" />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Название</TableHead>
              <TableHead>Псевдоним</TableHead>
              <TableHead>Групповые</TableHead>
              <TableHead>Порядок</TableHead>
              <TableHead>Статус</TableHead>
              <TableHead className="w-[100px]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {levels.sort((a, b) => a.sort_order - b.sort_order).map((level) => (
              <TableRow key={level.id}>
                <TableCell className="font-medium">{level.name}</TableCell>
                <TableCell className="text-muted-foreground font-mono text-xs">{level.slug}</TableCell>
                <TableCell>
                  <Badge variant={level.group_access ? "default" : "secondary"} className="text-xs">
                    {level.group_access ? "Да" : "Нет"}
                  </Badge>
                </TableCell>
                <TableCell>{level.sort_order}</TableCell>
                <TableCell>
                  <Badge variant={level.is_active ? "default" : "secondary"}>
                    {level.is_active ? "Активен" : "Выключен"}
                  </Badge>
                </TableCell>
                <TableCell>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(level)} aria-label="Редактировать">
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => setDeleteTarget(level)} aria-label="Удалить">
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Редактировать уровень" : "Новый уровень"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div><Label>Название</Label><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Стандарт" /></div>
            <div>
              <Label>Псевдоним</Label><Input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="standard" />
              <p className="text-xs text-muted-foreground mt-1">Авто-генерация из названия если пусто</p>
            </div>
            <div><Label>Описание</Label><Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Тренажёрный зал" /></div>
            <div className="flex items-center justify-between"><Label>Доступ к групповым</Label><Switch checked={groupAccess} onCheckedChange={setGroupAccess} /></div>
            <div className="flex items-center justify-between"><Label>Активен</Label><Switch checked={isActive} onCheckedChange={setIsActive} /></div>
            <div><Label>Порядок сортировки</Label><Input type="number" value={sortOrder} onChange={(e) => setSortOrder(Number(e.target.value))} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Отмена</Button>
            <Button onClick={handleSave} disabled={saving || !name.trim()}>{saving ? "Сохранение..." : "Сохранить"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)} title="Удалить уровень" description={`Удалить уровень «${deleteTarget?.name}»? Это действие нельзя отменить.`} variant="destructive" confirmText="Удалить" onConfirm={handleDelete} delay={3} />
    </>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// TAB 2: TIME WINDOWS
// ═══════════════════════════════════════════════════════════════════════════

function WindowsTab() {
  const { data: windows, loading, refetch } = useApiData<TimeWindowOut[]>(() => api.get("/time-windows"), []);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<TimeWindowOut | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TimeWindowOut | null>(null);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [startTime, setStartTime] = useState("06:00");
  const [endTime, setEndTime] = useState("23:00");
  const [isFullDay, setIsFullDay] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [sortOrder, setSortOrder] = useState(0);

  const openCreate = () => {
    setEditing(null); setName(""); setSlug("");
    setStartTime("06:00"); setEndTime("23:00");
    setIsFullDay(false); setIsActive(true); setSortOrder(0);
    setDialogOpen(true);
  };

  const openEdit = (w: TimeWindowOut) => {
    setEditing(w); setName(w.name); setSlug(w.slug);
    setStartTime(w.start_time?.slice(0, 5) ?? "06:00");
    setEndTime(w.end_time?.slice(0, 5) ?? "23:00");
    setIsFullDay(w.is_full_day); setIsActive(w.is_active); setSortOrder(w.sort_order);
    setDialogOpen(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const body = { name, slug: slug || name.toLowerCase().replace(/\s+/g, "-"), start_time: startTime + ":00", end_time: endTime + ":00", is_full_day: isFullDay, is_active: isActive, sort_order: sortOrder };
      if (editing) { await api.patch(`/time-windows/${editing.id}`, body); toast.success("Окно обновлено"); }
      else { await api.post("/time-windows", body); toast.success("Окно создано"); }
      setDialogOpen(false); refetch();
    } catch (e) {
      toast.error(e instanceof ApiError ? getErrorMessage(e.errorCode) : "Ошибка сохранения");
    } finally { setSaving(false); }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try { await api.delete(`/time-windows/${deleteTarget.id}`); toast.success("Окно удалено"); setDeleteTarget(null); refetch(); }
    catch (e) { toast.error(e instanceof ApiError ? getErrorMessage(e.errorCode) : "Ошибка удаления"); }
  };

  if (loading) return <TableSkeleton cols={7} />;

  return (
    <>
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm text-muted-foreground">Временные окна определяют допустимое время посещения</p>
        <Button size="sm" onClick={openCreate}><Plus className="h-4 w-4 mr-1" /> Добавить окно</Button>
      </div>

      {!windows?.length ? (
        <EmptyState icon={Clock} title="Нет окон" description="Создайте первое временное окно" />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Название</TableHead>
              <TableHead>Псевдоним</TableHead>
              <TableHead>Время</TableHead>
              <TableHead>Полный день</TableHead>
              <TableHead>Порядок</TableHead>
              <TableHead>Статус</TableHead>
              <TableHead className="w-[100px]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {windows.sort((a, b) => a.sort_order - b.sort_order).map((w) => (
              <TableRow key={w.id}>
                <TableCell className="font-medium">{w.name}</TableCell>
                <TableCell className="text-muted-foreground font-mono text-xs">{w.slug}</TableCell>
                <TableCell className="tabular-nums">{w.start_time?.slice(0, 5)} — {w.end_time?.slice(0, 5)}</TableCell>
                <TableCell><Badge variant={w.is_full_day ? "default" : "secondary"} className="text-xs">{w.is_full_day ? "Да" : "Нет"}</Badge></TableCell>
                <TableCell>{w.sort_order}</TableCell>
                <TableCell><Badge variant={w.is_active ? "default" : "secondary"}>{w.is_active ? "Активно" : "Выключено"}</Badge></TableCell>
                <TableCell>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(w)} aria-label="Редактировать"><Pencil className="h-3.5 w-3.5" /></Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => setDeleteTarget(w)} aria-label="Удалить"><Trash2 className="h-3.5 w-3.5" /></Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? "Редактировать окно" : "Новое окно"}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div><Label>Название</Label><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Полный день" /></div>
            <div><Label>Псевдоним</Label><Input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="full-day" /></div>
            <div className="grid grid-cols-2 gap-4">
              <div><Label>Начало</Label><Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} /></div>
              <div><Label>Конец</Label><Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} /></div>
            </div>
            <div className="flex items-center justify-between"><Label>Полный день</Label><Switch checked={isFullDay} onCheckedChange={setIsFullDay} /></div>
            <div className="flex items-center justify-between"><Label>Активно</Label><Switch checked={isActive} onCheckedChange={setIsActive} /></div>
            <div><Label>Порядок сортировки</Label><Input type="number" value={sortOrder} onChange={(e) => setSortOrder(Number(e.target.value))} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Отмена</Button>
            <Button onClick={handleSave} disabled={saving || !name.trim()}>{saving ? "Сохранение..." : "Сохранить"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)} title="Удалить окно" description={`Удалить окно «${deleteTarget?.name}»?`} variant="destructive" confirmText="Удалить" onConfirm={handleDelete} delay={3} />
    </>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// TAB 3: DURATIONS
// ═══════════════════════════════════════════════════════════════════════════

function DurationsTab() {
  const { data: durations, loading, refetch } = useApiData<MembershipDurationOut[]>(() => api.get("/membership-durations"), []);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<MembershipDurationOut | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MembershipDurationOut | null>(null);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [periodCount, setPeriodCount] = useState(1);
  const [discountMultiplier, setDiscountMultiplier] = useState("1.00");
  const [isActive, setIsActive] = useState(true);
  const [sortOrder, setSortOrder] = useState(0);

  const openCreate = () => {
    setEditing(null); setName(""); setSlug("");
    setPeriodCount(1); setDiscountMultiplier("1.00"); setIsActive(true); setSortOrder(0);
    setDialogOpen(true);
  };

  const openEdit = (d: MembershipDurationOut) => {
    setEditing(d); setName(d.name); setSlug(d.slug);
    setPeriodCount(d.period_count); setDiscountMultiplier(d.discount_multiplier);
    setIsActive(d.is_active); setSortOrder(d.sort_order);
    setDialogOpen(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const body = { name, slug: slug || name.toLowerCase().replace(/\s+/g, "-"), period_count: periodCount, discount_multiplier: parseFloat(discountMultiplier), is_active: isActive, sort_order: sortOrder };
      if (editing) { await api.patch(`/membership-durations/${editing.id}`, body); toast.success("Срок обновлён"); }
      else { await api.post("/membership-durations", body); toast.success("Срок создан"); }
      setDialogOpen(false); refetch();
    } catch (e) {
      toast.error(e instanceof ApiError ? getErrorMessage(e.errorCode) : "Ошибка сохранения");
    } finally { setSaving(false); }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try { await api.delete(`/membership-durations/${deleteTarget.id}`); toast.success("Срок удалён"); setDeleteTarget(null); refetch(); }
    catch (e) { toast.error(e instanceof ApiError ? getErrorMessage(e.errorCode) : "Ошибка удаления"); }
  };

  if (loading) return <TableSkeleton cols={6} />;

  return (
    <>
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm text-muted-foreground">Сроки определяют длительность абонемента и скидку</p>
        <Button size="sm" onClick={openCreate}><Plus className="h-4 w-4 mr-1" /> Добавить срок</Button>
      </div>

      {!durations?.length ? (
        <EmptyState icon={CalendarDays} title="Нет сроков" description="Создайте первый срок абонемента" />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Название</TableHead>
              <TableHead>Псевдоним</TableHead>
              <TableHead>Периодов</TableHead>
              <TableHead>Множитель</TableHead>
              <TableHead>Порядок</TableHead>
              <TableHead>Статус</TableHead>
              <TableHead className="w-[100px]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {durations.sort((a, b) => a.sort_order - b.sort_order).map((d) => (
              <TableRow key={d.id}>
                <TableCell className="font-medium">{d.name}</TableCell>
                <TableCell className="text-muted-foreground font-mono text-xs">{d.slug}</TableCell>
                <TableCell className="tabular-nums">{d.period_count}</TableCell>
                <TableCell className="tabular-nums">×{d.discount_multiplier}</TableCell>
                <TableCell>{d.sort_order}</TableCell>
                <TableCell><Badge variant={d.is_active ? "default" : "secondary"}>{d.is_active ? "Активен" : "Выключен"}</Badge></TableCell>
                <TableCell>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(d)} aria-label="Редактировать"><Pencil className="h-3.5 w-3.5" /></Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => setDeleteTarget(d)} aria-label="Удалить"><Trash2 className="h-3.5 w-3.5" /></Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? "Редактировать срок" : "Новый срок"}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div><Label>Название</Label><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="1 месяц" /></div>
            <div><Label>Псевдоним</Label><Input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="1-month" /></div>
            <div><Label>Количество периодов</Label><Input type="number" min={1} value={periodCount} onChange={(e) => setPeriodCount(Number(e.target.value))} /></div>
            <div>
              <Label>Множитель скидки</Label>
              <Input value={discountMultiplier} onChange={(e) => setDiscountMultiplier(e.target.value)} placeholder="1.00" />
              <p className="text-xs text-muted-foreground mt-1">1.00 = без скидки, 0.90 = скидка 10%</p>
            </div>
            <div className="flex items-center justify-between"><Label>Активен</Label><Switch checked={isActive} onCheckedChange={setIsActive} /></div>
            <div><Label>Порядок сортировки</Label><Input type="number" value={sortOrder} onChange={(e) => setSortOrder(Number(e.target.value))} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Отмена</Button>
            <Button onClick={handleSave} disabled={saving || !name.trim()}>{saving ? "Сохранение..." : "Сохранить"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)} title="Удалить срок" description={`Удалить срок «${deleteTarget?.name}»?`} variant="destructive" confirmText="Удалить" onConfirm={handleDelete} delay={3} />
    </>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// TAB 4: PRICES MATRIX
// ═══════════════════════════════════════════════════════════════════════════

function PricesTab() {
  const { data: levels } = useApiData<MembershipLevelOut[]>(() => api.get("/membership-levels"), []);
  const { data: windows } = useApiData<TimeWindowOut[]>(() => api.get("/time-windows"), []);
  const { data: prices, loading, refetch } = useApiData<BasePriceOut[]>(() => api.get("/base-prices"), []);

  const [editingCell, setEditingCell] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [saving, setSaving] = useState(false);

  const priceMap = new Map<string, BasePriceOut>();
  prices?.forEach((p) => priceMap.set(`${p.level_id}:${p.window_id}`, p));

  const activeLevels = levels?.filter((l) => l.is_active).sort((a, b) => a.sort_order - b.sort_order) ?? [];
  const activeWindows = windows?.filter((w) => w.is_active).sort((a, b) => a.sort_order - b.sort_order) ?? [];

  const handleCellClick = (levelId: string, windowId: string) => {
    const key = `${levelId}:${windowId}`;
    const existing = priceMap.get(key);
    setEditValue(existing ? String(existing.price) : "");
    setEditingCell(key);
  };

  const handleSavePrice = async () => {
    if (!editingCell) return;
    const [levelId, windowId] = editingCell.split(":");
    const price = parseInt(editValue);
    if (isNaN(price) || price <= 0) { toast.error("Введите корректную цену"); return; }
    setSaving(true);
    try {
      const existing = priceMap.get(editingCell);
      if (existing) { await api.patch(`/base-prices/${existing.id}`, { price }); }
      else { await api.post("/base-prices", { level_id: levelId, window_id: windowId, price }); }
      toast.success("Цена сохранена");
      setEditingCell(null); refetch();
    } catch (e) {
      toast.error(e instanceof ApiError ? getErrorMessage(e.errorCode) : "Ошибка сохранения");
    } finally { setSaving(false); }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") handleSavePrice();
    if (e.key === "Escape") setEditingCell(null);
  };

  if (loading || !levels || !windows) return <TableSkeleton cols={4} rows={4} />;

  return (
    <>
      <div className="mb-4">
        <p className="text-sm text-muted-foreground">Базовые цены за период. Кликните на ячейку для редактирования.</p>
      </div>

      {!activeLevels.length || !activeWindows.length ? (
        <EmptyState icon={DollarSign} title="Нет данных" description="Сначала создайте уровни и временные окна" />
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-[140px]">Уровень \ Окно</TableHead>
                {activeWindows.map((w) => (
                  <TableHead key={w.id} className="text-center min-w-[120px]">{w.name}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {activeLevels.map((level) => (
                <TableRow key={level.id}>
                  <TableCell className="font-medium">{level.name}</TableCell>
                  {activeWindows.map((win) => {
                    const key = `${level.id}:${win.id}`;
                    const price = priceMap.get(key);
                    const isEditing = editingCell === key;
                    return (
                      <TableCell key={win.id} className="text-center">
                        {isEditing ? (
                          <div className="flex items-center gap-1 justify-center">
                            <Input type="number" value={editValue} onChange={(e) => setEditValue(e.target.value)} onKeyDown={handleKeyDown} className="h-8 w-24 text-center" autoFocus />
                            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={handleSavePrice} disabled={saving} aria-label="Сохранить"><Check className="h-3.5 w-3.5" /></Button>
                            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setEditingCell(null)} aria-label="Отмена"><X className="h-3.5 w-3.5" /></Button>
                          </div>
                        ) : (
                          <button className="w-full text-center py-1 px-2 rounded hover:bg-muted transition-colors cursor-pointer" onClick={() => handleCellClick(level.id, win.id)}>
                            {price ? <MoneyDisplay amount={price.price} /> : <span className="text-muted-foreground">—</span>}
                          </button>
                        )}
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// TAB 5: PRICE OVERRIDES
// ═══════════════════════════════════════════════════════════════════════════

function PriceOverridesTab() {
  const { data: overrides, loading, refetch } = useApiData<PriceOverrideOut[]>(() => api.get("/price-overrides"), []);
  const { data: levels } = useApiData<MembershipLevelOut[]>(() => api.get("/membership-levels"), []);
  const { data: windows } = useApiData<TimeWindowOut[]>(() => api.get("/time-windows"), []);
  const { data: durations } = useApiData<MembershipDurationOut[]>(() => api.get("/membership-durations"), []);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<PriceOverrideOut | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PriceOverrideOut | null>(null);
  const [saving, setSaving] = useState(false);

  const [levelId, setLevelId] = useState("");
  const [windowId, setWindowId] = useState("");
  const [durationId, setDurationId] = useState("");
  const [customPrice, setCustomPrice] = useState("");
  const [name, setName] = useState("");
  const [isFeatured, setIsFeatured] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [sortOrder, setSortOrder] = useState(0);

  const openCreate = () => {
    setEditing(null); setLevelId(""); setWindowId(""); setDurationId("");
    setCustomPrice(""); setName(""); setIsFeatured(false); setIsActive(true); setSortOrder(0);
    setDialogOpen(true);
  };

  const openEdit = (t: PriceOverrideOut) => {
    setEditing(t); setLevelId(t.level_id); setWindowId(t.window_id); setDurationId(t.duration_id);
    setCustomPrice(t.custom_price != null ? String(t.custom_price) : "");
    setName(t.name ?? ""); setIsFeatured(t.is_featured); setIsActive(t.is_active); setSortOrder(t.sort_order);
    setDialogOpen(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      if (editing) {
        const body = { custom_price: customPrice ? parseInt(customPrice) : null, name: name || null, is_featured: isFeatured, is_active: isActive, sort_order: sortOrder };
        await api.patch(`/price-overrides/${editing.id}`, body);
        toast.success("Переопределение обновлено");
      } else {
        const body = { level_id: levelId, window_id: windowId, duration_id: durationId, custom_price: customPrice ? parseInt(customPrice) : null, name: name || null, is_featured: isFeatured, is_active: isActive, sort_order: sortOrder };
        await api.post("/price-overrides", body);
        toast.success("Переопределение создано");
      }
      setDialogOpen(false); refetch();
    } catch (e) {
      toast.error(e instanceof ApiError ? getErrorMessage(e.errorCode) : "Ошибка сохранения");
    } finally { setSaving(false); }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try { await api.delete(`/price-overrides/${deleteTarget.id}`); toast.success("Переопределение удалено"); setDeleteTarget(null); refetch(); }
    catch (e) { toast.error(e instanceof ApiError ? getErrorMessage(e.errorCode) : "Ошибка удаления"); }
  };

  if (loading) return <TableSkeleton cols={7} />;

  const activeLevels = levels?.filter((l) => l.is_active) ?? [];
  const activeWindows = windows?.filter((w) => w.is_active) ?? [];
  const activeDurations = durations?.filter((d) => d.is_active) ?? [];

  return (
    <>
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm text-muted-foreground">Переопределения цен и акционные предложения</p>
        <Button size="sm" onClick={openCreate}><Plus className="h-4 w-4 mr-1" /> Добавить</Button>
      </div>

      {!overrides?.length ? (
        <EmptyState icon={DollarSign} title="Нет переопределений" description="Добавьте акцию или кастомную цену для комбинации" />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Название</TableHead>
              <TableHead>Уровень</TableHead>
              <TableHead>Окно</TableHead>
              <TableHead>Срок</TableHead>
              <TableHead>Цена</TableHead>
              <TableHead>Акция</TableHead>
              <TableHead>Статус</TableHead>
              <TableHead className="w-[100px]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {overrides.sort((a, b) => a.sort_order - b.sort_order).map((t) => (
              <TableRow key={t.id}>
                <TableCell className="font-medium">{t.name ?? "—"}</TableCell>
                <TableCell>{t.level_name ?? "—"}</TableCell>
                <TableCell>{t.window_name ?? "—"}</TableCell>
                <TableCell>{t.duration_name ?? "—"}</TableCell>
                <TableCell>
                  {t.custom_price != null ? <MoneyDisplay amount={t.custom_price} /> : <span className="text-muted-foreground">авто</span>}
                </TableCell>
                <TableCell>{t.is_featured && <Star className="h-4 w-4 text-yellow-500 fill-yellow-500" />}</TableCell>
                <TableCell><Badge variant={t.is_active ? "default" : "secondary"}>{t.is_active ? "Активно" : "Выключено"}</Badge></TableCell>
                <TableCell>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(t)} aria-label="Редактировать"><Pencil className="h-3.5 w-3.5" /></Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => setDeleteTarget(t)} aria-label="Удалить"><Trash2 className="h-3.5 w-3.5" /></Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? "Редактировать" : "Новое переопределение"}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            {!editing && (
              <>
                <div>
                  <Label>Уровень</Label>
                  <Select value={levelId} onValueChange={setLevelId}>
                    <SelectTrigger><SelectValue placeholder="Выберите уровень" /></SelectTrigger>
                    <SelectContent>{activeLevels.map((l) => <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Временное окно</Label>
                  <Select value={windowId} onValueChange={setWindowId}>
                    <SelectTrigger><SelectValue placeholder="Выберите окно" /></SelectTrigger>
                    <SelectContent>{activeWindows.map((w) => <SelectItem key={w.id} value={w.id}>{w.name}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Срок</Label>
                  <Select value={durationId} onValueChange={setDurationId}>
                    <SelectTrigger><SelectValue placeholder="Выберите срок" /></SelectTrigger>
                    <SelectContent>{activeDurations.map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </>
            )}
            <div><Label>Название акции (необязательно)</Label><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Летняя скидка" /></div>
            <div>
              <Label>Кастомная цена (необязательно)</Label>
              <Input type="number" value={customPrice} onChange={(e) => setCustomPrice(e.target.value)} placeholder="Авто-расчёт" />
              <p className="text-xs text-muted-foreground mt-1">Оставьте пустым для расчёта из базовых цен</p>
            </div>
            <div className="flex items-center justify-between"><Label>Акционное предложение</Label><Switch checked={isFeatured} onCheckedChange={setIsFeatured} /></div>
            <div className="flex items-center justify-between"><Label>Активно</Label><Switch checked={isActive} onCheckedChange={setIsActive} /></div>
            <div><Label>Порядок сортировки</Label><Input type="number" value={sortOrder} onChange={(e) => setSortOrder(Number(e.target.value))} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Отмена</Button>
            <Button onClick={handleSave} disabled={saving || (!editing && (!levelId || !windowId || !durationId))}>{saving ? "Сохранение..." : "Сохранить"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)} title="Удалить переопределение" description={`Удалить переопределение «${deleteTarget?.name ?? "без названия"}»?`} variant="destructive" confirmText="Удалить" onConfirm={handleDelete} delay={3} />
    </>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// TAB 6: CLASS TYPES
// ═══════════════════════════════════════════════════════════════════════════

function ClassTypesTab() {
  const { data: types, loading, refetch } = useApiData<ClassTypeOut[]>(() => api.get("/class-types"), []);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ClassTypeOut | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ClassTypeOut | null>(null);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [sortOrder, setSortOrder] = useState(0);

  const openCreate = () => {
    setEditing(null); setName(""); setSlug(""); setDescription("");
    setIsActive(true); setSortOrder(0); setDialogOpen(true);
  };

  const openEdit = (ct: ClassTypeOut) => {
    setEditing(ct); setName(ct.name); setSlug(ct.slug);
    setDescription(ct.description ?? ""); setIsActive(ct.is_active);
    setSortOrder(ct.sort_order); setDialogOpen(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const body = { name, slug: slug || name.toLowerCase().replace(/\s+/g, "-"), description: description || null, is_active: isActive, sort_order: sortOrder };
      if (editing) { await api.patch(`/class-types/${editing.id}`, body); toast.success("Тип обновлён"); }
      else { await api.post("/class-types", body); toast.success("Тип создан"); }
      setDialogOpen(false); refetch();
    } catch (e) {
      toast.error(e instanceof ApiError ? getErrorMessage(e.errorCode) : "Ошибка сохранения");
    } finally { setSaving(false); }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try { await api.delete(`/class-types/${deleteTarget.id}`); toast.success("Тип удалён"); setDeleteTarget(null); refetch(); }
    catch (e) { toast.error(e instanceof ApiError ? getErrorMessage(e.errorCode) : "Ошибка удаления"); }
  };

  if (loading) return <TableSkeleton cols={5} />;

  return (
    <>
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm text-muted-foreground">Типы занятий используются при создании расписания</p>
        <Button size="sm" onClick={openCreate}><Plus className="h-4 w-4 mr-1" /> Добавить тип</Button>
      </div>

      {!types?.length ? (
        <EmptyState icon={Palette} title="Нет типов занятий" description="Создайте первый тип занятия" />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Название</TableHead>
              <TableHead>Псевдоним</TableHead>
              <TableHead>Описание</TableHead>
              <TableHead>Порядок</TableHead>
              <TableHead>Статус</TableHead>
              <TableHead className="w-[100px]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {types.sort((a, b) => a.sort_order - b.sort_order).map((ct) => (
              <TableRow key={ct.id}>
                <TableCell className="font-medium">{ct.name}</TableCell>
                <TableCell className="text-muted-foreground font-mono text-xs">{ct.slug}</TableCell>
                <TableCell className="text-sm text-muted-foreground max-w-[200px] truncate">{ct.description ?? "—"}</TableCell>
                <TableCell>{ct.sort_order}</TableCell>
                <TableCell><Badge variant={ct.is_active ? "default" : "secondary"}>{ct.is_active ? "Активен" : "Выключен"}</Badge></TableCell>
                <TableCell>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(ct)} aria-label="Редактировать"><Pencil className="h-3.5 w-3.5" /></Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => setDeleteTarget(ct)} aria-label="Удалить"><Trash2 className="h-3.5 w-3.5" /></Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? "Редактировать тип" : "Новый тип занятия"}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div><Label>Название</Label><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Йога" /></div>
            <div><Label>Псевдоним</Label><Input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="yoga" /><p className="text-xs text-muted-foreground mt-1">Авто-генерация если пусто</p></div>
            <div><Label>Описание</Label><Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Занятия йогой" /></div>
            <div className="flex items-center justify-between"><Label>Активен</Label><Switch checked={isActive} onCheckedChange={setIsActive} /></div>
            <div><Label>Порядок</Label><Input type="number" value={sortOrder} onChange={(e) => setSortOrder(Number(e.target.value))} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Отмена</Button>
            <Button onClick={handleSave} disabled={saving || !name.trim()}>{saving ? "Сохранение..." : "Сохранить"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)} title="Удалить тип занятия" description={`Удалить тип «${deleteTarget?.name}»?`} variant="destructive" confirmText="Удалить" onConfirm={handleDelete} delay={3} />
    </>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// MAIN PAGE
// ═══════════════════════════════════════════════════════════════════════════

export default function ConfigPage() {
  const { role } = useAuth();

  if (role !== "superadmin") {
    return (
      <div className="p-6">
        <EmptyState icon={Layers} title="Доступ запрещён" description="Только для SUPERADMIN" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-lg font-semibold text-foreground">Конфигурация</h1>
        <p className="text-sm text-muted-foreground">Управление абонементами, ценами и типами занятий</p>
      </div>

      <Tabs defaultValue="levels">
        <TabsList className="w-full justify-start">
          <TabsTrigger value="levels" className="gap-1.5"><Layers className="h-4 w-4" /> Уровни</TabsTrigger>
          <TabsTrigger value="windows" className="gap-1.5"><Clock className="h-4 w-4" /> Окна</TabsTrigger>
          <TabsTrigger value="durations" className="gap-1.5"><CalendarDays className="h-4 w-4" /> Сроки</TabsTrigger>
          <TabsTrigger value="prices" className="gap-1.5"><DollarSign className="h-4 w-4" /> Цены</TabsTrigger>
          <TabsTrigger value="overrides" className="gap-1.5"><DollarSign className="h-4 w-4" /> Акции</TabsTrigger>
          <TabsTrigger value="class-types" className="gap-1.5"><Palette className="h-4 w-4" /> Типы занятий</TabsTrigger>
        </TabsList>

        <Card className="mt-4">
          <CardContent className="pt-6">
            <TabsContent value="levels" className="mt-0"><LevelsTab /></TabsContent>
            <TabsContent value="windows" className="mt-0"><WindowsTab /></TabsContent>
            <TabsContent value="durations" className="mt-0"><DurationsTab /></TabsContent>
            <TabsContent value="prices" className="mt-0"><PricesTab /></TabsContent>
            <TabsContent value="overrides" className="mt-0"><PriceOverridesTab /></TabsContent>
            <TabsContent value="class-types" className="mt-0"><ClassTypesTab /></TabsContent>
          </CardContent>
        </Card>
      </Tabs>
    </div>
  );
}
