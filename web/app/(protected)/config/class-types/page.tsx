"use client";

import { useState } from "react";
import { Palette, Plus, Pencil, Trash2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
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
import { EmptyState } from "@/components/empty-state";
import { useAuth } from "@/components/auth-guard";
import { api, ApiError } from "@/lib/api-client";
import { useApiData } from "@/hooks/use-api-data";
import { getErrorMessage } from "@/lib/error-messages";
import { toast } from "sonner";
import type { ClassTypeOut } from "@/lib/types";

export default function ClassTypesPage() {
  const { role } = useAuth();
  const { data: types, loading, refetch } = useApiData<ClassTypeOut[]>(
    () => api.get("/class-types"),
    [],
  );

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ClassTypeOut | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ClassTypeOut | null>(null);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [sortOrder, setSortOrder] = useState(0);

  if (role !== "superadmin") {
    return (
      <div className="p-6">
        <EmptyState icon={Palette} title="Доступ запрещён" description="Только для SUPERADMIN" />
      </div>
    );
  }

  const openCreate = () => {
    setEditing(null); setName(""); setSlug(""); setDescription("");
    setIsActive(true); setSortOrder(0);
    setDialogOpen(true);
  };

  const openEdit = (ct: ClassTypeOut) => {
    setEditing(ct); setName(ct.name); setSlug(ct.slug);
    setDescription(ct.description ?? "");
    setIsActive(ct.is_active); setSortOrder(ct.sort_order);
    setDialogOpen(true);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const body = {
        name,
        slug: slug || name.toLowerCase().replace(/\s+/g, "-"),
        description: description || null,
        is_active: isActive,
        sort_order: sortOrder,
      };
      if (editing) {
        await api.patch(`/class-types/${editing.id}`, body);
        toast.success("Тип занятия обновлён");
      } else {
        await api.post("/class-types", body);
        toast.success("Тип занятия создан");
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
      await api.delete(`/class-types/${deleteTarget.id}`);
      toast.success("Тип занятия удалён");
      setDeleteTarget(null);
      refetch();
    } catch (e) {
      toast.error(e instanceof ApiError ? getErrorMessage(e.errorCode) : "Ошибка удаления");
    }
  };

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-lg font-semibold text-foreground">Типы занятий</h1>
        <p className="text-sm text-muted-foreground">Управление типами групповых занятий</p>
      </div>

      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center justify-between mb-4">
            <p className="text-sm text-muted-foreground">
              Типы занятий используются при создании расписания
            </p>
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-4 w-4 mr-1" /> Добавить тип
            </Button>
          </div>

          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex gap-4">
                  {Array.from({ length: 5 }).map((_, j) => (
                    <Skeleton key={j} className="h-8 flex-1" />
                  ))}
                </div>
              ))}
            </div>
          ) : !types?.length ? (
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
                    <TableCell>
                      <Badge variant={ct.is_active ? "default" : "secondary"}>
                        {ct.is_active ? "Активен" : "Выключен"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(ct)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => setDeleteTarget(ct)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? "Редактировать тип" : "Новый тип занятия"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div><Label>Название</Label><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Йога" /></div>
            <div>
              <Label>Псевдоним</Label><Input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="yoga" />
              <p className="text-xs text-muted-foreground mt-1">Авто-генерация из названия если пусто</p>
            </div>
            <div><Label>Описание</Label><Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Занятия йогой" /></div>
            <div className="flex items-center justify-between"><Label>Активен</Label><Switch checked={isActive} onCheckedChange={setIsActive} /></div>
            <div><Label>Порядок сортировки</Label><Input type="number" value={sortOrder} onChange={(e) => setSortOrder(Number(e.target.value))} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Отмена</Button>
            <Button onClick={handleSave} disabled={saving || !name.trim()}>{saving ? "Сохранение..." : "Сохранить"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(o) => !o && setDeleteTarget(null)}
        title="Удалить тип занятия"
        description={`Удалить тип «${deleteTarget?.name}»? Это действие нельзя отменить.`}
        variant="destructive"
        confirmText="Удалить"
        onConfirm={handleDelete}
        delay={3}
      />
    </div>
  );
}
