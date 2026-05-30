"use client";

import { Pencil, Trash2, Clock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MoneyDisplay } from "@/components/money-display";
import { cn } from "@/lib/utils";

interface ShopItemCardProps {
  name: string;
  description?: string | null;
  category?: string | null;
  price: number;
  isActive: boolean;
  editMode: boolean;
  isSuperadmin: boolean;
  purchaseDisabled: boolean;
  purchaseLabel: string;
  onPurchase: () => void;
  onEdit: () => void;
  onDelete: () => void;
  stockQuantity?: number | null;
  durationMinutes?: number | null;
}

export function ShopItemCard({
  name,
  description,
  category,
  price,
  isActive,
  editMode,
  isSuperadmin,
  purchaseDisabled,
  purchaseLabel,
  onPurchase,
  onEdit,
  onDelete,
  stockQuantity,
  durationMinutes,
}: ShopItemCardProps) {
  const isProduct = stockQuantity !== undefined;
  const inStock = stockQuantity == null || stockQuantity > 0;
  const available = isProduct ? inStock : true;

  return (
    <Card
      className={cn(
        "group flex flex-col relative",
        !available && !editMode && "opacity-60",
        editMode && "border-dashed",
        !isActive && "opacity-60",
      )}
    >
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <CardTitle className="text-sm">{name}</CardTitle>
          <div className="flex items-center gap-1 shrink-0">
            {!isActive && editMode && (
              <Badge variant="outline" className="text-xs">
                {isProduct ? "Скрыт" : "Скрыта"}
              </Badge>
            )}
            {category && (
              <Badge variant="secondary" className="text-xs">
                {category}
              </Badge>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col justify-between gap-3">
        {description && (
          <p className="text-xs text-muted-foreground line-clamp-2">
            {description}
          </p>
        )}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex flex-col gap-0.5">
              <MoneyDisplay amount={price} className="text-sm font-semibold" />
              {isProduct && (
                <span
                  className={cn(
                    "text-xs",
                    inStock
                      ? "text-muted-foreground"
                      : "text-destructive font-medium",
                  )}
                >
                  {stockQuantity != null
                    ? inStock
                      ? `В наличии: ${stockQuantity}`
                      : "Нет в наличии"
                    : "\u221E"}
                </span>
              )}
            </div>
            {durationMinutes && (
              <span className="text-xs text-muted-foreground flex items-center gap-0.5">
                <Clock className="size-3" />
                {durationMinutes} мин
              </span>
            )}
          </div>

          {editMode && isSuperadmin ? (
            <div className="flex gap-1">
              <Button
                size="sm"
                variant="outline"
                className="h-8 px-2.5 gap-1.5"
                onClick={onEdit}
              >
                <Pencil className="size-3.5" />
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-8 px-2.5 text-destructive hover:text-destructive hover:bg-destructive/10 border-destructive/30"
                onClick={onDelete}
              >
                <Trash2 className="size-3.5" />
              </Button>
            </div>
          ) : (
            !editMode && (
              <Button
                size="sm"
                disabled={!available || purchaseDisabled}
                onClick={onPurchase}
              >
                {purchaseLabel}
              </Button>
            )
          )}
        </div>
      </CardContent>
    </Card>
  );
}