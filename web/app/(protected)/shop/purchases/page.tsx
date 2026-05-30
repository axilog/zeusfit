"use client";

import { useState } from "react";
import { ShoppingBag, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/empty-state";
import { MoneyDisplay } from "@/components/money-display";
import { SkeletonCard } from "@/components/skeletons";
import { api } from "@/lib/api-client";
import { useApiData } from "@/hooks/use-api-data";
import { formatDateShort } from "@/lib/format";
import type { PaymentOut, PaginatedResponse } from "@/lib/types";

export default function PurchasesPage() {
  const [page, setPage] = useState(1);

  const { data, loading } = useApiData<PaginatedResponse<PaymentOut>>(
    () => api.paginated("/balance/history", page, 40),
    [page],
  );

  const servicePurchases = (data?.items ?? []).filter(
    (p) => p.type === "service_purchase",
  );
  const productPurchases = (data?.items ?? []).filter(
    (p) => p.type === "product_purchase",
  );
  const canLoadMore = data ? data.page < data.pages : false;

  return (
    <div className="space-y-4">
      <Tabs defaultValue="services" className="space-y-3">
        <TabsList className="w-full grid grid-cols-2">
          <TabsTrigger value="services">Услуги</TabsTrigger>
          <TabsTrigger value="products">Товары</TabsTrigger>
        </TabsList>

        <TabsContent value="services" className="mt-0 space-y-2">
          {loading ? (
            <div className="space-y-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <SkeletonCard key={i} />
              ))}
            </div>
          ) : !servicePurchases.length ? (
            <EmptyState
              icon={ShoppingBag}
              title="Нет продаж услуг"
              description="Проданные услуги появятся здесь"
            />
          ) : (
            <div className="space-y-2">
              {servicePurchases.map((purchase) => (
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
            </div>
          )}
        </TabsContent>

        <TabsContent value="products" className="mt-0 space-y-2">
          {loading ? (
            <div className="space-y-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <SkeletonCard key={i} />
              ))}
            </div>
          ) : !productPurchases.length ? (
            <EmptyState
              icon={Package}
              title="Нет продаж товаров"
              description="Проданные товары появятся здесь"
            />
          ) : (
            <div className="space-y-2">
              {productPurchases.map((purchase) => (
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
            </div>
          )}
        </TabsContent>
      </Tabs>

      {canLoadMore && (
        <Button
          variant="outline"
          size="sm"
          onClick={() => setPage((p) => p + 1)}
          className="w-full"
        >
          Показать ещё
        </Button>
      )}
    </div>
  );
}
