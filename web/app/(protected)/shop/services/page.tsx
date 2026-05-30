"use client";

import { useState } from "react";
import { ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/empty-state";
import { PurchaseConfirmDialog } from "@/components/purchase-confirm-dialog";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { SkeletonGrid } from "@/components/skeletons";
import { CategoryFilter } from "@/components/shop/category-filter";
import { ShopItemCard } from "@/components/shop/shop-item-card";
import { useShopContext } from "../layout";
import { api, ApiError } from "@/lib/api-client";
import { useApiData } from "@/hooks/use-api-data";
import { getErrorMessage } from "@/lib/error-messages";
import { toast } from "sonner";
import type { ServiceOut } from "@/lib/types";

interface ServiceForm {
  name: string;
  description: string;
  category: string;
  price: string;
  duration_minutes: string;
  is_active: boolean;
}

const emptyServiceForm: ServiceForm = {
  name: "",
  description: "",
  category: "",
  price: "",
  duration_minutes: "",
  is_active: true,
};

function serviceToForm(s: ServiceOut): ServiceForm {
  return {
    name: s.name,
    description: s.description ?? "",
    category: s.category ?? "",
    price: String(s.price),
    duration_minutes: s.duration_minutes != null ? String(s.duration_minutes) : "",
    is_active: s.is_active,
  };
}

export default function ServicesPage() {
  const {
    isAdmin,
    isSuperadmin,
    editMode,
    selectedClient,
    balance,
    createDialogOpen,
    setCreateDialogOpen,
  } = useShopContext();

  const { data: services, loading, refetch } = useApiData<ServiceOut[]>(
    () => api.get("/services"),
  );

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [purchaseService, setPurchaseService] = useState<ServiceOut | null>(null);
  const [purchaseLoading, setPurchaseLoading] = useState(false);
  const [purchaseError, setPurchaseError] = useState<string | null>(null);

  const [editingService, setEditingService] = useState<ServiceOut | null>(null);
  const [form, setForm] = useState<ServiceForm>(emptyServiceForm);
  const [formLoading, setFormLoading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ServiceOut | null>(null);

  const editDialogOpen = createDialogOpen || !!editingService;

  function handleEditDialogChange(open: boolean) {
    if (!open) {
      setEditingService(null);
      setForm(emptyServiceForm);
      setCreateDialogOpen(false);
    }
  }

  function openEdit(s: ServiceOut) {
    setEditingService(s);
    setForm(serviceToForm(s));
  }

  const allServices = services ?? [];
  const visibleServices = editMode ? allServices : allServices.filter((s) => s.is_active);

  const categories = Array.from(
    new Set(visibleServices.map((s) => s.category).filter(Boolean)),
  ) as string[];

  const filtered = visibleServices.filter((s) => {
    const matchSearch =
      !search ||
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.description?.toLowerCase().includes(search.toLowerCase());
    const matchCategory = !categoryFilter || s.category === categoryFilter;
    return matchSearch && matchCategory;
  });

  const purchaseDisabled = !selectedClient;
  const purchaseLabel = "Продать";

  async function handleFormSubmit() {
    if (!form.name.trim() || !form.price) return;
    setFormLoading(true);
    try {
      const body = {
        name: form.name.trim(),
        description: form.description.trim() || null,
        category: form.category.trim() || null,
        price: Math.round(parseFloat(form.price)),
        duration_minutes: form.duration_minutes ? parseInt(form.duration_minutes) : null,
        is_active: form.is_active,
      };
      if (editingService) {
        await api.patch(`/services/${editingService.id}`, body);
        toast.success("Услуга обновлена");
      } else {
        await api.post("/services", body);
        toast.success("Услуга создана");
      }
      handleEditDialogChange(false);
      refetch();
    } catch (e) {
      if (e instanceof ApiError) toast.error(getErrorMessage(e.errorCode));
    } finally {
      setFormLoading(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    try {
      await api.delete(`/services/${deleteTarget.id}`);
      toast.success("Услуга удалена");
      setDeleteTarget(null);
      refetch();
    } catch (e) {
      if (e instanceof ApiError) toast.error(getErrorMessage(e.errorCode));
    }
  }

  async function handlePurchase(bonusAmount: number) {
    if (!purchaseService) return;
    setPurchaseLoading(true);
    setPurchaseError(null);
    try {
      const body: Record<string, unknown> = { bonus_amount: bonusAmount };
      if (selectedClient) body.user_id = selectedClient.id;
      await api.post(`/services/${purchaseService.id}/purchase`, body);
      toast.success("Услуга продана");
      setPurchaseService(null);
      refetch();
    } catch (e) {
      if (e instanceof ApiError) {
        setPurchaseError(e.errorCode);
        toast.error(getErrorMessage(e.errorCode));
      }
    } finally {
      setPurchaseLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <CategoryFilter
        search={search}
        onSearchChange={setSearch}
        categories={categories}
        activeCategory={categoryFilter}
        onCategoryChange={setCategoryFilter}
        placeholder="Поиск услуг..."
      />

      {loading ? (
        <SkeletonGrid />
      ) : !filtered.length ? (
        <EmptyState
          icon={ShoppingBag}
          title="Нет доступных услуг"
          description={search ? "Попробуйте изменить поиск" : "Услуги клуба появятся здесь"}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((service) => (
            <ShopItemCard
              key={service.id}
              name={service.name}
              description={service.description}
              category={service.category}
              price={service.price}
              isActive={service.is_active}
              editMode={editMode}
              isSuperadmin={isSuperadmin}
              purchaseDisabled={purchaseDisabled}
              purchaseLabel={purchaseLabel}
              durationMinutes={service.duration_minutes}
              onPurchase={() => setPurchaseService(service)}
              onEdit={() => openEdit(service)}
              onDelete={() => setDeleteTarget(service)}
            />
          ))}
        </div>
      )}

      <PurchaseConfirmDialog
        open={!!purchaseService}
        onOpenChange={(open) => !open && setPurchaseService(null)}
        title={
          selectedClient
            ? `Продажа для ${selectedClient.first_name} ${selectedClient.last_name}`
            : "Продажа услуги"
        }
        summary={
          purchaseService
            ? [{ label: purchaseService.name, value: purchaseService.price }]
            : []
        }
        bonusBalance={balance?.bonus_balance ?? 0}
        onConfirm={handlePurchase}
        loading={purchaseLoading}
        error={purchaseError}
      />

      <Dialog open={editDialogOpen} onOpenChange={handleEditDialogChange}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingService ? "Редактировать услугу" : "Новая услуга"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Название *</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Название услуги"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Описание</Label>
              <textarea
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Описание услуги"
                rows={3}
                className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 resize-none"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Категория</Label>
              <Input
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                placeholder="Категория"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Цена (руб.) *</Label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                  placeholder="0.00"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Длительность (мин)</Label>
                <Input
                  type="number"
                  min="0"
                  value={form.duration_minutes}
                  onChange={(e) => setForm({ ...form, duration_minutes: e.target.value })}
                  placeholder="60"
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Switch
                id="is-active-s"
                checked={form.is_active}
                onCheckedChange={(v) => setForm({ ...form, is_active: v })}
              />
              <Label htmlFor="is-active-s" className="cursor-pointer">Активна</Label>
            </div>
            <Button
              className="w-full"
              onClick={handleFormSubmit}
              disabled={formLoading || !form.name.trim() || !form.price}
            >
              {formLoading ? "Сохранение..." : editingService ? "Сохранить" : "Создать"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Удалить услугу"
        description={`Удалить услугу «${deleteTarget?.name ?? ""}»? Это действие необратимо.`}
        variant="destructive"
        confirmText="Удалить"
        delay={3}
        onConfirm={handleDelete}
      />
    </div>
  );
}
