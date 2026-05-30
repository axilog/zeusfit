"use client";

import { createContext, useContext, useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ClientSelector } from "@/components/shop/client-selector";
import { useAuth } from "@/components/auth-guard";
import { api } from "@/lib/api-client";
import { useApiData } from "@/hooks/use-api-data";
import type { BalanceOut, UserOut } from "@/lib/types";

interface ShopContextValue {
  isAdmin: boolean;
  isSuperadmin: boolean;
  editMode: boolean;
  selectedClient: UserOut | null;
  balance: BalanceOut | null;
  createDialogOpen: boolean;
  setCreateDialogOpen: (open: boolean) => void;
}

const ShopContext = createContext<ShopContextValue | null>(null);

export function useShopContext() {
  const ctx = useContext(ShopContext);
  if (!ctx) throw new Error("useShopContext must be used within ShopLayout");
  return ctx;
}

const TAB_ROUTES = [
  { value: "services", label: "Услуги", path: "/shop/services" },
  { value: "products", label: "Товары", path: "/shop/products" },
  { value: "purchases", label: "Продажи", path: "/shop/purchases" },
] as const;

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  const { role } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const isAdmin = role === "admin" || role === "superadmin";
  const isSuperadmin = role === "superadmin";

  const [selectedClient, setSelectedClient] = useState<UserOut | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);

  const { data: balance } = useApiData<BalanceOut>(() =>
    selectedClient
      ? api.get(`/balance/${selectedClient.id}`)
      : api.get("/balance/my"),
    [selectedClient?.id],
  );

  // Block non-admin roles
  useEffect(() => {
    if (role === "trainer" || role === "client") {
      router.replace("/dashboard");
    }
  }, [role, router]);

  if (role === "trainer" || role === "client") return null;

  const activeTab =
    TAB_ROUTES.find((t) => pathname.startsWith(t.path))?.value ?? "services";

  const showAddButton =
    isSuperadmin && editMode && (activeTab === "services" || activeTab === "products");

  return (
    <ShopContext.Provider
      value={{
        isAdmin,
        isSuperadmin,
        editMode,
        selectedClient,
        balance,
        createDialogOpen,
        setCreateDialogOpen,
      }}
    >
      <div className="mx-auto max-w-5xl p-4 md:p-6 flex flex-col gap-6">
        <ClientSelector
          selectedClient={selectedClient}
          onSelect={setSelectedClient}
        />

        <div className="flex items-center justify-between">
          <h1 className="text-lg font-semibold">Магазин</h1>
          {isSuperadmin && (
            <div className="flex items-center gap-2">
              <Label
                htmlFor="edit-mode"
                className="text-xs text-muted-foreground cursor-pointer"
              >
                Редактирование
              </Label>
              <Switch
                id="edit-mode"
                checked={editMode}
                onCheckedChange={setEditMode}
              />
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <Tabs
              value={activeTab}
              onValueChange={(val) => {
                const route = TAB_ROUTES.find((t) => t.value === val);
                if (route) router.push(route.path);
              }}
            >
              <TabsList>
                {TAB_ROUTES.map((tab) => (
                  <TabsTrigger key={tab.value} value={tab.value}>
                    {tab.label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>

            {showAddButton && (
              <Button
                size="sm"
                variant="outline"
                className="shrink-0"
                onClick={() => setCreateDialogOpen(true)}
              >
                <Plus className="size-4 sm:mr-1" />
                <span className="hidden sm:inline">
                  {activeTab === "services" ? "Добавить услугу" : "Добавить товар"}
                </span>
              </Button>
            )}
          </div>

          {children}
        </div>
      </div>
    </ShopContext.Provider>
  );
}
