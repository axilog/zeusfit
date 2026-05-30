import { cn } from "@/lib/utils";
import { formatMoney } from "@/lib/format";

interface MoneyDisplayProps {
  amount: number;
  showSign?: boolean;
  className?: string;
}

export function MoneyDisplay({ amount, showSign = false, className }: MoneyDisplayProps) {
  const isNegative = amount < 0;

  return (
    <span
      className={cn(
        "tabular-nums",
        isNegative && "text-destructive-subtle-foreground",
        className
      )}
    >
      {formatMoney(amount, showSign)}
    </span>
  );
}
