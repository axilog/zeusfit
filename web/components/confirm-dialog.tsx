"use client";

import { useState, useEffect, useCallback } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  variant?: "standard" | "destructive" | "critical";
  confirmText?: string;
  cancelText?: string;
  confirmValue?: string;
  onConfirm: () => void;
  delay?: number;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  variant = "standard",
  confirmText = "Подтвердить",
  cancelText = "Отмена",
  confirmValue,
  onConfirm,
  delay,
}: ConfirmDialogProps) {
  const [checked, setChecked] = useState(false);
  const [inputValue, setInputValue] = useState("");
  const [countdown, setCountdown] = useState(0);

  const effectiveDelay = delay ?? (variant === "destructive" || variant === "critical" ? 3 : 0);

  useEffect(() => {
    if (open && effectiveDelay > 0) {
      setCountdown(effectiveDelay);
      const interval = setInterval(() => {
        setCountdown((prev) => {
          if (prev <= 1) {
            clearInterval(interval);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(interval);
    }
    if (!open) {
      setChecked(false);
      setInputValue("");
      setCountdown(0);
    }
  }, [open, effectiveDelay]);

  const canConfirm = useCallback(() => {
    if (countdown > 0) return false;
    if (variant === "destructive" && !checked) return false;
    if (variant === "critical") {
      if (!checked) return false;
      if (confirmValue && inputValue !== confirmValue) return false;
    }
    return true;
  }, [countdown, variant, checked, confirmValue, inputValue]);

  const isDestructive = variant === "destructive" || variant === "critical";

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>

        {isDestructive && (
          <div className="space-y-3">
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <Checkbox
                checked={checked}
                onCheckedChange={(v) => setChecked(v === true)}
              />
              <span>Я понимаю, что это действие необратимо</span>
            </label>

            {variant === "critical" && confirmValue && (
              <div className="space-y-1.5">
                <p className="text-xs text-muted-foreground">
                  Введите «{confirmValue}» для подтверждения
                </p>
                <Input
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder={confirmValue}
                />
              </div>
            )}
          </div>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel>{cancelText}</AlertDialogCancel>
          <AlertDialogAction
            onClick={onConfirm}
            disabled={!canConfirm()}
            className={cn(
              isDestructive &&
                "bg-destructive text-destructive-foreground hover:bg-destructive/90"
            )}
          >
            {countdown > 0 ? `${confirmText} (${countdown})` : confirmText}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
