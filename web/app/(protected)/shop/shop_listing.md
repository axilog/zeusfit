# 📂 Листинг: `/Users/sanaxis/Desktop/zeusfit/web/app/(protected)/shop`

> Сгенерировано: 2026-03-30 11:42:46

## 🗂 Структура

```
shop/
├── products/
│   └── page.tsx  (24.6 KB)
├── purchases/
│   └── page.tsx  (9.0 KB)
├── services/
│   └── page.tsx  (23.0 KB)
└── page.tsx  (254.0 B)
```

---

## 📄 Содержимое файлов

### `products/page.tsx`

```tsx
"use client";

import { useEffect, useState, useCallback } from "react";
import {
  Search,
  Package,
  Minus,
  Plus,
  Pencil,
  Trash2,
  X,
  UserSearch,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { MoneyDisplay } from "@/components/money-display";
import { EmptyState } from "@/components/empty-state";
import { PurchaseConfirmDialog } from "@/components/purchase-confirm-dialog";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { SkeletonGrid } from "@/components/skeletons";
import { useAuth } from "@/components/auth-guard";
import { api, ApiError } from "@/lib/api-client";
import { getErrorMessage } from "@/lib/error-messages";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import type { ProductOut, BalanceOut, UserOut, PaginatedResponse } from "@/lib/types";

// ── Hook ──────────────────────────────────────────────────────────────────

function useApiData<T>(fetcher: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const refetch = useCallback(() => {
    setLoading(true);
    setError(null);
    fetcher()
      .then(setData)
      .catch((e) => {
        if (e instanceof ApiError) setError(e.errorCode);
        else setError("NETWORK_ERROR");
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { refetch(); }, [refetch]);
  return { data, loading, error, refetch, setData };
}

// ── Product form ──────────────────────────────────────────────────────────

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

export default function ShopProductsPage() {
  const { role } = useAuth();
  const isAdmin = role === "admin" || role === "superadmin";
  const isSuperadmin = role === "superadmin";

  const { data: products, loading, refetch: refetchProducts } = useApiData<ProductOut[]>(
    () => api.get("/products"),
    []
  );
  const { data: balance } = useApiData<BalanceOut>(
    () => api.get("/balance/my"),
    []
  );

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [purchaseProduct, setPurchaseProduct] = useState<ProductOut | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [purchaseLoading, setPurchaseLoading] = useState(false);
  const [purchaseError, setPurchaseError] = useState<string | null>(null);

  // ── Admin: client selection ───────────────────────────────────────────
  const [clientSearch, setClientSearch] = useState("");
  const [clientResults, setClientResults] = useState<UserOut[] | null>(null);
  const [selectedClient, setSelectedClient] = useState<UserOut | null>(null);
  const [clientPanelOpen, setClientPanelOpen] = useState(false);

  useEffect(() => {
    if (!clientSearch.trim()) { setClientResults(null); return; }
    const timer = setTimeout(async () => {
      try {
        const res = await api.get<PaginatedResponse<UserOut>>(
          `/users?search=${encodeURIComponent(clientSearch)}&per_page=10`
        );
        setClientResults(res.items);
      } catch {
        setClientResults(null);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [clientSearch]);

  // ── Superadmin: edit mode ─────────────────────────────────────────────
  const [editMode, setEditMode] = useState(false);
  const [editDialog, setEditDialog] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductOut | null>(null);
  const [form, setForm] = useState<ProductForm>(emptyProductForm);
  const [formLoading, setFormLoading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ProductOut | null>(null);

  function openCreate() {
    setEditingProduct(null);
    setForm(emptyProductForm);
    setEditDialog(true);
  }

  function openEdit(p: ProductOut) {
    setEditingProduct(p);
    setForm(productToForm(p));
    setEditDialog(true);
  }

  async function handleFormSubmit() {
    if (!form.name.trim() || !form.price) return;
    setFormLoading(true);
    try {
      const body = {
        name: form.name.trim(),
        description: form.description.trim() || null,
        category: form.category.trim() || null,
        price: Math.round(parseFloat(form.price)),
        stock_quantity: form.stock_unlimited ? null : (form.stock_quantity ? parseInt(form.stock_quantity) : 0),
        is_active: form.is_active,
      };
      if (editingProduct) {
        await api.patch(`/products/${editingProduct.id}`, body);
        toast.success("Товар обновлён");
      } else {
        await api.post("/products", body);
        toast.success("Товар создан");
      }
      setEditDialog(false);
      refetchProducts();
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
      refetchProducts();
    } catch (e) {
      if (e instanceof ApiError) toast.error(getErrorMessage(e.errorCode));
    }
  }

  // ── Filtering ─────────────────────────────────────────────────────────
  const allProducts = products ?? [];
  const visibleProducts = editMode ? allProducts : allProducts.filter((p) => p.is_active);

  const categories = Array.from(
    new Set(visibleProducts.map((p) => p.category).filter(Boolean))
  ) as string[];

  const filtered = visibleProducts.filter((p) => {
    const matchSearch =
      !search ||
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.description?.toLowerCase().includes(search.toLowerCase());
    const matchCategory = !categoryFilter || p.category === categoryFilter;
    return matchSearch && matchCategory;
  });

  // ── Purchase ──────────────────────────────────────────────────────────
  const purchaseDisabled = isAdmin && !selectedClient;

  function openPurchase(product: ProductOut) {
    setPurchaseProduct(product);
    setQuantity(1);
    setPurchaseError(null);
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
      if (isAdmin && selectedClient) {
        body.user_id = selectedClient.id;
      }
      await api.post(`/products/${purchaseProduct.id}/purchase`, body);
      toast.success("Товар куплен");
      setPurchaseProduct(null);
      refetchProducts();
    } catch (e) {
      if (e instanceof ApiError) {
        setPurchaseError(e.errorCode);
        toast.error(getErrorMessage(e.errorCode));
      }
    } finally {
      setPurchaseLoading(false);
    }
  }

  const inStock = (p: ProductOut) => p.stock_quantity == null || p.stock_quantity > 0;
  const maxQty = purchaseProduct?.stock_quantity ?? 99;

  return (
    <div className="mx-auto max-w-5xl p-4 md:p-6 flex flex-col gap-6">
      {/* ── Admin: Client Selection Banner ─────────────────────────────── */}
      {isAdmin && (
        <div className="sticky top-0 z-30 bg-background/95 backdrop-blur border rounded-lg p-3 flex items-center gap-3 shadow-sm">
          {!selectedClient ? (
            <>
              <UserSearch className="size-5 text-muted-foreground shrink-0" />
              <span className="text-sm text-muted-foreground">Выберите клиента для продажи</span>
              <Button
                size="sm"
                variant="outline"
                className="ml-auto"
                onClick={() => { setClientPanelOpen(true); setClientSearch(""); setClientResults(null); }}
              >
                Выбрать клиента
              </Button>
            </>
          ) : (
            <>
              <Avatar className="size-8 shrink-0">
                <AvatarFallback className="text-xs">
                  {selectedClient.first_name[0]}
                  {selectedClient.last_name[0]}
                </AvatarFallback>
              </Avatar>
              <div className="flex flex-col min-w-0">
                <span className="text-sm font-medium truncate">
                  {selectedClient.first_name} {selectedClient.last_name}
                </span>
                <span className="text-xs text-muted-foreground">{selectedClient.phone}</span>
              </div>
              <Button
                size="sm"
                variant="ghost"
                className="ml-auto"
                onClick={() => { setClientPanelOpen(true); setClientSearch(""); setClientResults(null); }}
              >
                Изменить
              </Button>
              <Button
                size="icon"
                variant="ghost"
                className="size-7"
                onClick={() => setSelectedClient(null)}
              >
                <X className="size-4" />
              </Button>
            </>
          )}
        </div>
      )}

      {/* Client search dialog */}
      <Dialog open={clientPanelOpen} onOpenChange={setClientPanelOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Поиск клиента</DialogTitle>
          </DialogHeader>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              placeholder="Имя, телефон..."
              value={clientSearch}
              onChange={(e) => setClientSearch(e.target.value)}
              className="pl-9"
              autoFocus
            />
          </div>
          {clientResults && clientResults.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-4">Ничего не найдено</p>
          )}
          {clientResults && clientResults.length > 0 && (
            <div className="max-h-64 overflow-y-auto -mx-1 space-y-1">
              {clientResults.map((u) => (
                <button
                  key={u.id}
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-md hover:bg-accent text-left"
                  onClick={() => {
                    setSelectedClient(u);
                    setClientPanelOpen(false);
                  }}
                >
                  <Avatar className="size-8 shrink-0">
                    <AvatarFallback className="text-xs">
                      {u.first_name[0]}{u.last_name[0]}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex flex-col min-w-0">
                    <span className="text-sm font-medium truncate">{u.first_name} {u.last_name}</span>
                    <span className="text-xs text-muted-foreground">{u.phone}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">Товары</h1>
        {isSuperadmin && (
          <div className="flex items-center gap-3">
            {editMode && (
              <Button size="sm" variant="outline" onClick={openCreate}>
                <Plus className="size-4 mr-1" />
                Добавить товар
              </Button>
            )}
            <div className="flex items-center gap-2">
              <Label htmlFor="edit-mode-p" className="text-xs text-muted-foreground cursor-pointer">
                Редактирование
              </Label>
              <Switch
                id="edit-mode-p"
                checked={editMode}
                onCheckedChange={setEditMode}
              />
            </div>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            placeholder="Поиск товаров..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        {categories.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            <button
              onClick={() => setCategoryFilter(null)}
              className={cn(
                "px-3 py-1 text-xs rounded-full border transition-colors",
                !categoryFilter
                  ? "bg-primary text-primary-foreground border-primary"
                  : "border-border text-muted-foreground hover:border-primary/50"
              )}
            >
              Все
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategoryFilter(cat === categoryFilter ? null : cat)}
                className={cn(
                  "px-3 py-1 text-xs rounded-full border transition-colors",
                  categoryFilter === cat
                    ? "bg-primary text-primary-foreground border-primary"
                    : "border-border text-muted-foreground hover:border-primary/50"
                )}
              >
                {cat}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Grid */}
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
          {filtered.map((product) => {
            const available = inStock(product);
            return (
              <Card
                key={product.id}
                className={cn(
                  "flex flex-col relative",
                  !available && !editMode && "opacity-60",
                  editMode && "border-dashed",
                  !product.is_active && "opacity-60"
                )}
              >
                {/* Edit/Delete buttons */}
                {editMode && isSuperadmin && (
                  <div className="absolute top-2 right-2 flex gap-1 z-10">
                    <Button
                      size="icon"
                      variant="ghost"
                      className="size-7"
                      onClick={() => openEdit(product)}
                    >
                      <Pencil className="size-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="size-7 text-destructive hover:text-destructive"
                      onClick={() => setDeleteTarget(product)}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                )}

                <CardHeader className="pb-2">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-sm">{product.name}</CardTitle>
                    <div className="flex items-center gap-1 shrink-0">
                      {!product.is_active && editMode && (
                        <Badge variant="outline" className="text-xs">Скрыт</Badge>
                      )}
                      {product.category && (
                        <Badge variant="secondary" className="text-xs">
                          {product.category}
                        </Badge>
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="flex-1 flex flex-col justify-between gap-3">
                  {product.description && (
                    <p className="text-xs text-muted-foreground line-clamp-2">
                      {product.description}
                    </p>
                  )}
                  <div className="flex items-center justify-between">
                    <div className="flex flex-col gap-0.5">
                      <MoneyDisplay amount={product.price} className="text-sm font-semibold" />
                      <span
                        className={cn(
                          "text-xs",
                          available ? "text-muted-foreground" : "text-destructive font-medium"
                        )}
                      >
                        {product.stock_quantity != null
                          ? available
                            ? `В наличии: ${product.stock_quantity}`
                            : "Нет в наличии"
                          : "\u221E"}
                      </span>
                    </div>
                    {!editMode && (
                      <Button
                        size="sm"
                        disabled={!available || purchaseDisabled}
                        onClick={() => openPurchase(product)}
                      >
                        {isAdmin ? "Продать" : "Купить"}
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Purchase Dialog with quantity */}
      <PurchaseConfirmDialog
        open={!!purchaseProduct}
        onOpenChange={(open) => !open && setPurchaseProduct(null)}
        title={isAdmin && selectedClient ? `Продажа для ${selectedClient.first_name} ${selectedClient.last_name}` : "Покупка товара"}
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

      {/* ── Superadmin: Add/Edit Dialog ────────────────────────────────── */}
      <Dialog open={editDialog} onOpenChange={setEditDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingProduct ? "Редактировать товар" : "Новый товар"}</DialogTitle>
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

      {/* ── Superadmin: Delete confirm ─────────────────────────────────── */}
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
```

### `purchases/page.tsx`

```tsx
"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { ShoppingBag, ArrowLeft } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MoneyDisplay } from "@/components/money-display";
import { EmptyState } from "@/components/empty-state";
import { SkeletonCard } from "@/components/skeletons";
import { useAuth } from "@/components/auth-guard";
import { api, ApiError } from "@/lib/api-client";
import { formatDateShort } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { PaymentOut, PaginatedResponse } from "@/lib/types";

// ── Hook ──────────────────────────────────────────────────────────────────

function useApiData<T>(fetcher: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const refetch = useCallback(() => {
    setLoading(true);
    setError(null);
    fetcher()
      .then(setData)
      .catch((e) => {
        if (e instanceof ApiError) setError(e.errorCode);
        else setError("NETWORK_ERROR");
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { refetch(); }, [refetch]);
  return { data, loading, error, refetch, setData };
}

// ── Status ────────────────────────────────────────────────────────────────

const PURCHASE_STATUS_LABELS: Record<string, string> = {
  purchased: "Куплено",
  completed: "Выполнено",
  cancelled: "Отменено",
  refunded: "Возврат",
};

const PURCHASE_STATUS_COLORS: Record<string, string> = {
  purchased: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  completed: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
  cancelled: "bg-muted text-muted-foreground",
  refunded: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300",
};

export default function ShopPurchasesPage() {
  useAuth();

  // Service purchases from payment history
  const [servicePage, setServicePage] = useState(1);
  const [allServicePurchases, setAllServicePurchases] = useState<PaymentOut[]>([]);
  const [hasMoreServices, setHasMoreServices] = useState(false);
  const { data: serviceData, loading: servicesLoading } =
    useApiData<PaginatedResponse<PaymentOut>>(
      () => api.paginated("/balance/history/my", servicePage, 20),
      [servicePage]
    );

  useEffect(() => {
    if (serviceData) {
      const servicePurchases = serviceData.items.filter(
        (p) => p.type === "service_purchase"
      );
      setAllServicePurchases((prev) =>
        servicePage === 1 ? servicePurchases : [...prev, ...servicePurchases]
      );
      setHasMoreServices(serviceData.page < serviceData.pages);
    }
  }, [serviceData, servicePage]);

  // Product purchases
  const [productPage, setProductPage] = useState(1);
  const [allProductPurchases, setAllProductPurchases] = useState<PaymentOut[]>([]);
  const [hasMoreProducts, setHasMoreProducts] = useState(false);
  const { data: productData, loading: productsLoading } =
    useApiData<PaginatedResponse<PaymentOut>>(
      () => api.paginated("/balance/history/my", productPage, 20),
      [productPage]
    );

  useEffect(() => {
    if (productData) {
      const productPurchases = productData.items.filter(
        (p) => p.type === "product_purchase"
      );
      setAllProductPurchases((prev) =>
        productPage === 1 ? productPurchases : [...prev, ...productPurchases]
      );
      setHasMoreProducts(productData.page < productData.pages);
    }
  }, [productData, productPage]);

  return (
    <div className="mx-auto max-w-4xl p-4 md:p-6 flex flex-col gap-6">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" asChild className="-ml-2">
          <Link href="/shop/services">
            <ArrowLeft data-icon="inline-start" />
            Магазин
          </Link>
        </Button>
        <span className="text-muted-foreground">/</span>
        <h1 className="text-lg font-semibold">Мои покупки</h1>
      </div>

      <Tabs defaultValue="services" className="flex flex-col gap-4">
        <TabsList className="w-full grid grid-cols-2">
          <TabsTrigger value="services">Услуги</TabsTrigger>
          <TabsTrigger value="products">Товары</TabsTrigger>
        </TabsList>

        {/* ── Services Tab ─────────────────────────────────────────── */}
        <TabsContent value="services" className="flex flex-col gap-3 mt-0">
          {servicesLoading && !allServicePurchases.length ? (
            <div className="flex flex-col gap-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <SkeletonCard key={i} />
              ))}
            </div>
          ) : !allServicePurchases.length ? (
            <EmptyState
              icon={ShoppingBag}
              title="Нет покупок"
              description="Посмотрите каталог услуг и товаров"
              cta={{ label: "К услугам", href: "/shop/services" }}
            />
          ) : (
            <div className="flex flex-col gap-2">
              {allServicePurchases.map((purchase) => (
                <Card key={purchase.id}>
                  <CardContent className="flex items-center justify-between py-3 px-4">
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span className="text-sm font-medium truncate">
                        {purchase.description ?? "Услуга"}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {formatDateShort(purchase.created_at)}
                      </span>
                    </div>
                    <MoneyDisplay
                      amount={Math.abs(purchase.amount)}
                      className="text-sm font-medium"
                    />
                  </CardContent>
                </Card>
              ))}
              {hasMoreServices && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setServicePage((p) => p + 1)}
                  className="w-full"
                >
                  Показать ещё
                </Button>
              )}
            </div>
          )}
        </TabsContent>

        {/* ── Products Tab ─────────────────────────────────────────── */}
        <TabsContent value="products" className="flex flex-col gap-3 mt-0">
          {productsLoading && !allProductPurchases.length ? (
            <div className="flex flex-col gap-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <SkeletonCard key={i} />
              ))}
            </div>
          ) : !allProductPurchases.length ? (
            <EmptyState
              icon={ShoppingBag}
              title="Нет покупок"
              description="Посмотрите каталог товаров"
              cta={{ label: "К товарам", href: "/shop/products" }}
            />
          ) : (
            <div className="flex flex-col gap-2">
              {allProductPurchases.map((purchase) => (
                <Card key={purchase.id}>
                  <CardContent className="flex items-center justify-between py-3 px-4">
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span className="text-sm font-medium truncate">
                        {purchase.description ?? "Товар"}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {formatDateShort(purchase.created_at)}
                      </span>
                    </div>
                    <MoneyDisplay
                      amount={Math.abs(purchase.amount)}
                      className="text-sm font-medium"
                    />
                  </CardContent>
                </Card>
              ))}
              {hasMoreProducts && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setProductPage((p) => p + 1)}
                  className="w-full"
                >
                  Показать ещё
                </Button>
              )}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
```

### `services/page.tsx`

```tsx
"use client";

import { useEffect, useState, useCallback } from "react";
import {
  Search,
  ShoppingBag,
  Clock,
  Pencil,
  Trash2,
  Plus,
  X,
  UserSearch,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { MoneyDisplay } from "@/components/money-display";
import { EmptyState } from "@/components/empty-state";
import { PurchaseConfirmDialog } from "@/components/purchase-confirm-dialog";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { SkeletonGrid } from "@/components/skeletons";
import { useAuth } from "@/components/auth-guard";
import { api, ApiError } from "@/lib/api-client";
import { formatMoney } from "@/lib/format";
import { getErrorMessage } from "@/lib/error-messages";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import type { ServiceOut, BalanceOut, UserOut, PaginatedResponse } from "@/lib/types";

// ── Hook ──────────────────────────────────────────────────────────────────

function useApiData<T>(fetcher: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const refetch = useCallback(() => {
    setLoading(true);
    setError(null);
    fetcher()
      .then(setData)
      .catch((e) => {
        if (e instanceof ApiError) setError(e.errorCode);
        else setError("NETWORK_ERROR");
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { refetch(); }, [refetch]);
  return { data, loading, error, refetch, setData };
}

// ── Service form defaults ─────────────────────────────────────────────────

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

export default function ShopServicesPage() {
  const { role } = useAuth();
  const isAdmin = role === "admin" || role === "superadmin";
  const isSuperadmin = role === "superadmin";

  const { data: services, loading, refetch: refetchServices } = useApiData<ServiceOut[]>(
    () => api.get("/services"),
    []
  );
  const { data: balance } = useApiData<BalanceOut>(
    () => api.get("/balance/my"),
    []
  );

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [purchaseService, setPurchaseService] = useState<ServiceOut | null>(null);
  const [purchaseLoading, setPurchaseLoading] = useState(false);
  const [purchaseError, setPurchaseError] = useState<string | null>(null);

  // ── Admin: client selection ───────────────────────────────────────────
  const [clientSearch, setClientSearch] = useState("");
  const [clientResults, setClientResults] = useState<UserOut[] | null>(null);
  const [selectedClient, setSelectedClient] = useState<UserOut | null>(null);
  const [clientPanelOpen, setClientPanelOpen] = useState(false);

  useEffect(() => {
    if (!clientSearch.trim()) { setClientResults(null); return; }
    const timer = setTimeout(async () => {
      try {
        const res = await api.get<PaginatedResponse<UserOut>>(
          `/users?search=${encodeURIComponent(clientSearch)}&per_page=10`
        );
        setClientResults(res.items);
      } catch {
        setClientResults(null);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [clientSearch]);

  // ── Superadmin: edit mode ─────────────────────────────────────────────
  const [editMode, setEditMode] = useState(false);
  const [editDialog, setEditDialog] = useState(false);
  const [editingService, setEditingService] = useState<ServiceOut | null>(null);
  const [form, setForm] = useState<ServiceForm>(emptyServiceForm);
  const [formLoading, setFormLoading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ServiceOut | null>(null);

  function openCreate() {
    setEditingService(null);
    setForm(emptyServiceForm);
    setEditDialog(true);
  }

  function openEdit(s: ServiceOut) {
    setEditingService(s);
    setForm(serviceToForm(s));
    setEditDialog(true);
  }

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
      setEditDialog(false);
      refetchServices();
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
      refetchServices();
    } catch (e) {
      if (e instanceof ApiError) toast.error(getErrorMessage(e.errorCode));
    }
  }

  // ── Filtering ─────────────────────────────────────────────────────────
  const allServices = services ?? [];
  const visibleServices = editMode ? allServices : allServices.filter((s) => s.is_active);

  const categories = Array.from(
    new Set(visibleServices.map((s) => s.category).filter(Boolean))
  ) as string[];

  const filtered = visibleServices.filter((s) => {
    const matchSearch =
      !search ||
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.description?.toLowerCase().includes(search.toLowerCase());
    const matchCategory = !categoryFilter || s.category === categoryFilter;
    return matchSearch && matchCategory;
  });

  // ── Purchase ──────────────────────────────────────────────────────────
  const purchaseDisabled = isAdmin && !selectedClient;

  async function handlePurchase(bonusAmount: number) {
    if (!purchaseService) return;
    setPurchaseLoading(true);
    setPurchaseError(null);
    try {
      const body: Record<string, unknown> = { bonus_amount: bonusAmount };
      if (isAdmin && selectedClient) {
        body.user_id = selectedClient.id;
      }
      await api.post(`/services/${purchaseService.id}/purchase`, body);
      toast.success("Услуга куплена");
      setPurchaseService(null);
      refetchServices();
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
    <div className="mx-auto max-w-5xl p-4 md:p-6 flex flex-col gap-6">
      {/* ── Admin: Client Selection Banner ─────────────────────────────── */}
      {isAdmin && (
        <div className="sticky top-0 z-30 bg-background/95 backdrop-blur border rounded-lg p-3 flex items-center gap-3 shadow-sm">
          {!selectedClient ? (
            <>
              <UserSearch className="size-5 text-muted-foreground shrink-0" />
              <span className="text-sm text-muted-foreground">Выберите клиента для продажи</span>
              <Button
                size="sm"
                variant="outline"
                className="ml-auto"
                onClick={() => { setClientPanelOpen(true); setClientSearch(""); setClientResults(null); }}
              >
                Выбрать клиента
              </Button>
            </>
          ) : (
            <>
              <Avatar className="size-8 shrink-0">
                <AvatarFallback className="text-xs">
                  {selectedClient.first_name[0]}
                  {selectedClient.last_name[0]}
                </AvatarFallback>
              </Avatar>
              <div className="flex flex-col min-w-0">
                <span className="text-sm font-medium truncate">
                  {selectedClient.first_name} {selectedClient.last_name}
                </span>
                <span className="text-xs text-muted-foreground">{selectedClient.phone}</span>
              </div>
              <Button
                size="sm"
                variant="ghost"
                className="ml-auto"
                onClick={() => { setClientPanelOpen(true); setClientSearch(""); setClientResults(null); }}
              >
                Изменить
              </Button>
              <Button
                size="icon"
                variant="ghost"
                className="size-7"
                onClick={() => setSelectedClient(null)}
              >
                <X className="size-4" />
              </Button>
            </>
          )}
        </div>
      )}

      {/* Client search dialog */}
      <Dialog open={clientPanelOpen} onOpenChange={setClientPanelOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Поиск клиента</DialogTitle>
          </DialogHeader>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              placeholder="Имя, телефон..."
              value={clientSearch}
              onChange={(e) => setClientSearch(e.target.value)}
              className="pl-9"
              autoFocus
            />
          </div>
          {clientResults && clientResults.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-4">Ничего не найдено</p>
          )}
          {clientResults && clientResults.length > 0 && (
            <div className="max-h-64 overflow-y-auto -mx-1 space-y-1">
              {clientResults.map((u) => (
                <button
                  key={u.id}
                  className="w-full flex items-center gap-3 px-3 py-2 rounded-md hover:bg-accent text-left"
                  onClick={() => {
                    setSelectedClient(u);
                    setClientPanelOpen(false);
                  }}
                >
                  <Avatar className="size-8 shrink-0">
                    <AvatarFallback className="text-xs">
                      {u.first_name[0]}{u.last_name[0]}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex flex-col min-w-0">
                    <span className="text-sm font-medium truncate">{u.first_name} {u.last_name}</span>
                    <span className="text-xs text-muted-foreground">{u.phone}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">Услуги</h1>
        {isSuperadmin && (
          <div className="flex items-center gap-3">
            {editMode && (
              <Button size="sm" variant="outline" onClick={openCreate}>
                <Plus className="size-4 mr-1" />
                Добавить услугу
              </Button>
            )}
            <div className="flex items-center gap-2">
              <Label htmlFor="edit-mode" className="text-xs text-muted-foreground cursor-pointer">
                Редактирование
              </Label>
              <Switch
                id="edit-mode"
                checked={editMode}
                onCheckedChange={setEditMode}
              />
            </div>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            placeholder="Поиск услуг..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        {categories.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            <button
              onClick={() => setCategoryFilter(null)}
              className={cn(
                "px-3 py-1 text-xs rounded-full border transition-colors",
                !categoryFilter
                  ? "bg-primary text-primary-foreground border-primary"
                  : "border-border text-muted-foreground hover:border-primary/50"
              )}
            >
              Все
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategoryFilter(cat === categoryFilter ? null : cat)}
                className={cn(
                  "px-3 py-1 text-xs rounded-full border transition-colors",
                  categoryFilter === cat
                    ? "bg-primary text-primary-foreground border-primary"
                    : "border-border text-muted-foreground hover:border-primary/50"
                )}
              >
                {cat}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Grid */}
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
            <Card
              key={service.id}
              className={cn(
                "flex flex-col relative",
                editMode && "border-dashed",
                !service.is_active && "opacity-60"
              )}
            >
              {/* Edit/Delete buttons */}
              {editMode && isSuperadmin && (
                <div className="absolute top-2 right-2 flex gap-1 z-10">
                  <Button
                    size="icon"
                    variant="ghost"
                    className="size-7"
                    onClick={() => openEdit(service)}
                  >
                    <Pencil className="size-3.5" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="size-7 text-destructive hover:text-destructive"
                    onClick={() => setDeleteTarget(service)}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              )}

              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-sm">{service.name}</CardTitle>
                  <div className="flex items-center gap-1 shrink-0">
                    {!service.is_active && editMode && (
                      <Badge variant="outline" className="text-xs">Скрыта</Badge>
                    )}
                    {service.category && (
                      <Badge variant="secondary" className="text-xs">
                        {service.category}
                      </Badge>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="flex-1 flex flex-col justify-between gap-3">
                {service.description && (
                  <p className="text-xs text-muted-foreground line-clamp-2">
                    {service.description}
                  </p>
                )}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <MoneyDisplay amount={service.price} className="text-sm font-semibold" />
                    {service.duration_minutes && (
                      <span className="text-xs text-muted-foreground flex items-center gap-0.5">
                        <Clock className="size-3" />
                        {service.duration_minutes} мин
                      </span>
                    )}
                  </div>
                  {!editMode && (
                    <Button
                      size="sm"
                      disabled={purchaseDisabled}
                      onClick={() => setPurchaseService(service)}
                    >
                      {isAdmin ? "Продать" : "Купить"}
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Purchase Dialog */}
      <PurchaseConfirmDialog
        open={!!purchaseService}
        onOpenChange={(open) => !open && setPurchaseService(null)}
        title={isAdmin && selectedClient ? `Продажа для ${selectedClient.first_name} ${selectedClient.last_name}` : "Покупка услуги"}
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

      {/* ── Superadmin: Add/Edit Dialog ────────────────────────────────── */}
      <Dialog open={editDialog} onOpenChange={setEditDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingService ? "Редактировать услугу" : "Новая услуга"}</DialogTitle>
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
                id="is-active"
                checked={form.is_active}
                onCheckedChange={(v) => setForm({ ...form, is_active: v })}
              />
              <Label htmlFor="is-active" className="cursor-pointer">Активна</Label>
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

      {/* ── Superadmin: Delete confirm ─────────────────────────────────── */}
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
```

### `page.tsx`

```tsx
"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function ShopPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/shop/services");
  }, [router]);
  return null;
}
```

---

> **Итого:** 4 файлов | ✅ 4 прочитано | ⏭ 0 бинарных | ⏭ 0 слишком больших | ❌ 0 ошибок
