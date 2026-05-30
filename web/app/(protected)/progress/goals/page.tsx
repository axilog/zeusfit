"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Target,
  Plus,
  Pencil,
  Trash2,
  ArrowLeft,
  ChevronDown,
  Loader2,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { EmptyState } from "@/components/empty-state";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { SkeletonCard } from "@/components/skeletons";
import { useAuth } from "@/components/auth-guard";
import { api, ApiError } from "@/lib/api-client";
import { useApiData } from "@/hooks/use-api-data";
import { formatDate } from "@/lib/format";
import { getErrorMessage } from "@/lib/error-messages";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import type { GoalOut, GoalCreate } from "@/lib/types";

// ── Hook ──────────────────────────────────────────────────────────────────

function isOverdue(targetDate: string | null): boolean {
  if (!targetDate) return false;
  return new Date(targetDate) < new Date();
}

export default function GoalsPage() {
  const { role } = useAuth();
  const router = useRouter();
  const isStaff = role === "admin" || role === "superadmin";
  useEffect(() => { if (isStaff) router.replace("/dashboard"); }, [isStaff, router]);

  const { data: goals, loading, refetch } = useApiData<GoalOut[]>(
    () => api.get("/goals"),
    []
  );

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editGoal, setEditGoal] = useState<GoalOut | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [completedOpen, setCompletedOpen] = useState(false);

  const [form, setForm] = useState({
    title: "",
    description: "",
    target_date: "",
  });

  const active = (goals ?? []).filter((g) => !g.is_completed);
  const completed = (goals ?? []).filter((g) => g.is_completed);

  function openCreate() {
    setEditGoal(null);
    setForm({ title: "", description: "", target_date: "" });
    setDialogOpen(true);
  }

  function openEdit(goal: GoalOut) {
    setEditGoal(goal);
    setForm({
      title: goal.title,
      description: goal.description ?? "",
      target_date: goal.target_date ?? "",
    });
    setDialogOpen(true);
  }

  async function handleSave() {
    if (!form.title.trim()) {
      toast.error("Введите название цели");
      return;
    }
    setSaving(true);
    try {
      const body: GoalCreate = {
        title: form.title.trim(),
        description: form.description.trim() || null,
        target_date: form.target_date || null,
      };

      if (editGoal) {
        await api.patch(`/goals/${editGoal.id}`, body);
        toast.success("Цель обновлена");
      } else {
        await api.post("/goals", body);
        toast.success("Цель создана");
      }
      setDialogOpen(false);
      refetch();
    } catch (e) {
      if (e instanceof ApiError) toast.error(getErrorMessage(e.errorCode));
    } finally {
      setSaving(false);
    }
  }

  async function toggleComplete(goal: GoalOut) {
    try {
      await api.patch(`/goals/${goal.id}`, {
        is_completed: !goal.is_completed,
      });
      refetch();
    } catch (e) {
      if (e instanceof ApiError) toast.error(getErrorMessage(e.errorCode));
    }
  }

  async function handleDelete() {
    if (!deleteId) return;
    try {
      await api.delete(`/goals/${deleteId}`);
      toast.success("Цель удалена");
      setDeleteId(null);
      refetch();
    } catch (e) {
      if (e instanceof ApiError) toast.error(getErrorMessage(e.errorCode));
    }
  }

  return (
    <div className="mx-auto max-w-xl p-4 md:p-6 flex flex-col gap-6">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" asChild className="-ml-2">
          <Link href="/progress">
            <ArrowLeft data-icon="inline-start" />
            Прогресс
          </Link>
        </Button>
        <span className="text-muted-foreground">/</span>
        <h1 className="text-lg font-semibold">Цели</h1>
      </div>

      <div className="flex items-center justify-end">
        <Button size="sm" onClick={openCreate} className="hidden md:flex">
          <Plus data-icon="inline-start" />
          Создать цель
        </Button>
      </div>

      {loading ? (
        <div className="flex flex-col gap-3">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : !goals?.length ? (
        <EmptyState
          icon={Target}
          title="Нет целей"
          description="Поставьте цель для мотивации"
        />
      ) : (
        <div className="flex flex-col gap-4">
          {/* Active goals */}
          {active.length > 0 && (
            <div className="flex flex-col gap-2">
              <h2 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Активные
              </h2>
              {active.map((goal) => (
                <GoalCard
                  key={goal.id}
                  goal={goal}
                  onToggle={() => toggleComplete(goal)}
                  onEdit={() => openEdit(goal)}
                  onDelete={() => setDeleteId(goal.id)}
                />
              ))}
            </div>
          )}

          {/* Completed goals */}
          {completed.length > 0 && (
            <Collapsible open={completedOpen} onOpenChange={setCompletedOpen}>
              <CollapsibleTrigger asChild>
                <Button variant="ghost" size="sm" className="w-full justify-between">
                  Выполненные ({completed.length})
                  <ChevronDown
                    className={cn("transition-transform", completedOpen && "rotate-180")}
                  />
                </Button>
              </CollapsibleTrigger>
              <CollapsibleContent className="flex flex-col gap-2 mt-2">
                {completed.map((goal) => (
                  <GoalCard
                    key={goal.id}
                    goal={goal}
                    onToggle={() => toggleComplete(goal)}
                    onEdit={() => openEdit(goal)}
                    onDelete={() => setDeleteId(goal.id)}
                  />
                ))}
              </CollapsibleContent>
            </Collapsible>
          )}
        </div>
      )}

      {/* FAB on mobile */}
      <button
        onClick={openCreate}
        className="md:hidden fixed bottom-20 right-4 size-12 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-lg z-40"
      >
        <Plus className="size-5" />
      </button>

      {/* ── Create/Edit Dialog ───────────────────────────────────────── */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-[400px]">
          <DialogHeader>
            <DialogTitle>{editGoal ? "Редактировать цель" : "Создать цель"}</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label>Название *</Label>
              <Input
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="Похудеть на 5 кг"
                maxLength={200}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label>Описание</Label>
              <textarea
                className="flex min-h-[60px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                placeholder="Подробности..."
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label>Дедлайн</Label>
              <Input
                type="date"
                value={form.target_date}
                onChange={(e) => setForm((f) => ({ ...f, target_date: e.target.value }))}
              />
            </div>
            <Button onClick={handleSave} disabled={saving} className="w-full">
              {saving ? (
                <>
                  <Loader2 className="animate-spin" data-icon="inline-start" />
                  Сохранение...
                </>
              ) : editGoal ? (
                "Сохранить"
              ) : (
                "Создать"
              )}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* ── Delete Confirm ───────────────────────────────────────────── */}
      <ConfirmDialog
        open={!!deleteId}
        onOpenChange={(open) => !open && setDeleteId(null)}
        title="Удалить цель?"
        description="Цель будет удалена навсегда."
        confirmText="Удалить"
        onConfirm={handleDelete}
      />
    </div>
  );
}

// ── GoalCard component ─────────────────────────────────────────────────

function GoalCard({
  goal,
  onToggle,
  onEdit,
  onDelete,
}: {
  goal: GoalOut;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const overdue = !goal.is_completed && isOverdue(goal.target_date);

  return (
    <Card className={cn(goal.is_completed && "opacity-60")}>
      <CardContent className="flex items-start gap-3 py-3 px-4">
        <Checkbox
          checked={goal.is_completed}
          onCheckedChange={() => onToggle()}
          className="mt-0.5"
        />
        <div className="flex-1 min-w-0 flex flex-col gap-0.5">
          <h3
            className={cn(
              "text-sm font-medium",
              goal.is_completed && "line-through text-muted-foreground"
            )}
          >
            {goal.title}
          </h3>
          {goal.description && (
            <p className="text-xs text-muted-foreground line-clamp-2">
              {goal.description}
            </p>
          )}
          {goal.target_date && (
            <span
              className={cn(
                "text-xs",
                overdue ? "text-destructive font-medium" : "text-muted-foreground"
              )}
            >
              {overdue ? "Просрочено — " : "До "}
              {formatDate(goal.target_date)}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <Button variant="ghost" size="icon" className="size-8" onClick={onEdit} aria-label="Редактировать цель">
            <Pencil />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-8 text-destructive"
            onClick={onDelete}
            aria-label="Удалить цель"
          >
            <Trash2 />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
