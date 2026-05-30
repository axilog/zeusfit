"use client";

import { useState } from "react";
import { Package } from "lucide-react";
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
import type { ProductOut } from "@/lib/types";

interface ProductForm {
  name: string;
  description: string;
  category: string;
  price: string;
  stock_quantity: string;
  stock_unlimited: boolean;
  is_active: boolean;
}

const emptyProductForm: ProductForm = {
  name: "",
  description: "",
  category: "",
  price: "",
  stock_quantity: "",
  stock_unlimited: true,
  is_active: true,
};

function productToForm(p: ProductOut): ProductForm {
  return {
    name: p.name,
    description: p.description ?? "",
    category: p.category ?? "",
    price: String(p.price),
    stock_quantity: p.stock_quantity != null ? String(p.stock_quantity) : "",
    stock_unlimited: p.stock_quantity == null,
    is_active: p.is_active,
  };
}

export default function ProductsPage() {
  const {
    isSuperadmin,
    editMode,
    selectedClient,
    balance,
    createDialogOpen,
    setCreateDialogOpen,
  } = useShopContext();

  const { data: products, loading, refetch } = useApiData<ProductOut[]>(
    () => api.get("/products"),
  );

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [purchaseProduct, setPurchaseProduct] = useState<ProductOut | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [purchaseLoading, setPurchaseLoading] = useState(false);
  const [purchaseError, setPurchaseError] = useState<string | null>(null);

  const [editingProduct, setEditingProduct] = useState<ProductOut | null>(null);
  const [form, setForm] = useState<ProductForm>(emptyProductForm);
  const [formLoading, setFormLoading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ProductOut | null>(null);

  const editDialogOpen = createDialogOpen || !!editingProduct;

  function handleEditDialogChange(open: boolean) {
    if (!open) {
      setEditingProduct(null);
      setForm(emptyProductForm);
      setCreateDialogOpen(false);
    }
  }

  function openEdit(p: ProductOut) {
    setEditingProduct(p);
    setForm(productToForm(p));
  }

  const allProducts = products ?? [];
  const visibleProducts = editMode ? allProducts : allProducts.filter((p) => p.is_active);

  const categories = Array.from(
    new Set(visibleProducts.map((p) => p.category).filter(Boolean)),
  ) as string[];

  const filtered = visibleProducts.filter((p) => {
    const matchSearch =
      !search ||
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.description?.toLowerCase().includes(search.toLowerCase());
    const matchCategory = !categoryFilter || p.category === categoryFilter;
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
        stock_quantity: form.stock_unlimited
          ? null
          : form.stock_quantity
            ? parseInt(form.stock_quantity)
            : 0,
        is_active: form.is_active,
      };
      if (editingProduct) {
        await api.patch(`/products/${editingProduct.id}`, body);
        toast.success("Товар обновлён");
      } else {
        await api.post("/products", body);
        toast.success("Товар создан");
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
      await api.delete(`/products/${deleteTarget.id}`);
      toast.success("Товар удалён");
      setDeleteTarget(null);
      refetch();
    } catch (e) {
      if (e instanceof ApiError) toast.error(getErrorMessage(e.errorCode));
    }
  }

  async function handlePurchase(bonusAmount: number) {
    if (!purchaseProduct) return;
    setPurchaseLoading(true);
    setPurchaseError(null);
    try {
      const body: Record<string, unknown> = {
        quantity,
        bonus_amount: bonusAmount,
      };
      if (selectedClient) body.user_id = selectedClient.id;
      await api.post(`/products/${purchaseProduct.id}/purchase`, body);
      toast.success("Товар продан");
      setPurchaseProduct(null);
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
        placeholder="Поиск товаров..."
      />

      {loading ? (
        <SkeletonGrid />
      ) : !filtered.length ? (
        <EmptyState
          icon={Package}
          title="Нет доступных товаров"
          description={search ? "Попробуйте изменить поиск" : "Товары клуба появятся здесь"}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((product) => (
            <ShopItemCard
              key={product.id}
              name={product.name}
              description={product.description}
              category={product.category}
              price={product.price}
              isActive={product.is_active}
              editMode={editMode}
              isSuperadmin={isSuperadmin}
              purchaseDisabled={purchaseDisabled}
              purchaseLabel={purchaseLabel}
              stockQuantity={product.stock_quantity}
              onPurchase={() => {
                setPurchaseProduct(product);
                setQuantity(1);
                setPurchaseError(null);
              }}
              onEdit={() => openEdit(product)}
              onDelete={() => setDeleteTarget(product)}
            />
          ))}
        </div>
      )}

      <PurchaseConfirmDialog
        open={!!purchaseProduct}
        onOpenChange={(open) => !open && setPurchaseProduct(null)}
        title={
          selectedClient
            ? `Продажа для ${selectedClient.first_name} ${selectedClient.last_name}`
            : "Продажа товара"
        }
        summary={
          purchaseProduct
            ? [
                {
                  label: `${purchaseProduct.name}${quantity > 1 ? ` \u00d7${quantity}` : ""}`,
                  value: purchaseProduct.price * quantity,
                },
              ]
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
              {editingProduct ? "Редактировать товар" : "Новый товар"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Название *</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Название товара"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Описание</Label>
              <textarea
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Описание товара"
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
              <div className="flex items-center justify-between">
                <Label>Количество на складе</Label>
                <div className="flex items-center gap-2">
                  <Label htmlFor="stock-unlimited" className="text-xs text-muted-foreground cursor-pointer">
                    Безлимит
                  </Label>
                  <Switch
                    id="stock-unlimited"
                    checked={form.stock_unlimited}
                    onCheckedChange={(v) => setForm({ ...form, stock_unlimited: v, stock_quantity: "" })}
                  />
                </div>
              </div>
              {!form.stock_unlimited && (
                <Input
                  type="number"
                  min="0"
                  value={form.stock_quantity}
                  onChange={(e) => setForm({ ...form, stock_quantity: e.target.value })}
                  placeholder="0"
                />
              )}
            </div>
            <div className="flex items-center gap-2">
              <Switch
                id="is-active-p"
                checked={form.is_active}
                onCheckedChange={(v) => setForm({ ...form, is_active: v })}
              />
              <Label htmlFor="is-active-p" className="cursor-pointer">Активен</Label>
            </div>
            <Button
              className="w-full"
              onClick={handleFormSubmit}
              disabled={formLoading || !form.name.trim() || !form.price}
            >
              {formLoading ? "Сохранение..." : editingProduct ? "Сохранить" : "Создать"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Удалить товар"
        description={`Удалить товар «${deleteTarget?.name ?? ""}»? Это действие необратимо.`}
        variant="destructive"
        confirmText="Удалить"
        delay={3}
        onConfirm={handleDelete}
      />
    </div>
  );
}
