"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { MoneyDisplay } from "@/components/money-display";
import { BonusAmountInput } from "@/components/bonus-amount-input";
import { ErrorMessage } from "@/components/error-message";

interface PurchaseSummaryItem {
  label: string;
  value: number;
}

interface PurchaseConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  summary: PurchaseSummaryItem[];
  bonusBalance: number;
  onConfirm: (bonusAmount: number) => void;
  loading?: boolean;
  error?: string | null;
}

export function PurchaseConfirmDialog({
  open,
  onOpenChange,
  title,
  summary,
  bonusBalance,
  onConfirm,
  loading,
  error,
}: PurchaseConfirmDialogProps) {
  const [bonusAmount, setBonusAmount] = useState(0);

  const total = summary.reduce((acc, item) => acc + item.value, 0);
  const finalAmount = Math.max(0, total - bonusAmount);

  const handleConfirm = () => {
    onConfirm(bonusAmount);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[420px]">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>

        <div className="space-y-2">
          {summary.map((item) => (
            <div key={item.label} className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">{item.label}</span>
              <MoneyDisplay amount={item.value} />
            </div>
          ))}
        </div>

        <Separator />

        {bonusBalance > 0 && (
          <>
            <BonusAmountInput
              value={bonusAmount}
              maxValue={Math.min(bonusBalance, total)}
              onChange={setBonusAmount}
            />
            <Separator />
          </>
        )}

        <div className="flex items-center justify-between font-medium">
          <span>Итого</span>
          <MoneyDisplay amount={finalAmount} className="text-base font-semibold" />
        </div>

        {bonusAmount > 0 && (
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span>Бонусами</span>
            <span className="tabular-nums">-{bonusAmount} б.</span>
          </div>
        )}

        {error && <ErrorMessage error={error} variant="toast" />}

        <Button onClick={handleConfirm} disabled={loading} className="w-full mt-2">
          {loading ? "Обработка..." : "Подтвердить"}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
