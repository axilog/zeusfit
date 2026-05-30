"use client";

import { Slider } from "@/components/ui/slider";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { formatBonuses } from "@/lib/format";

interface BonusAmountInputProps {
  value: number;
  maxValue: number;
  onChange: (value: number) => void;
  className?: string;
}

export function BonusAmountInput({
  value,
  maxValue,
  onChange,
  className,
}: BonusAmountInputProps) {
  const isDisabled = maxValue <= 0;

  const handleSliderChange = (values: number[]) => {
    onChange(values[0]);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const num = parseInt(e.target.value, 10);
    if (isNaN(num)) {
      onChange(0);
    } else {
      onChange(Math.min(Math.max(0, num), maxValue));
    }
  };

  return (
    <div className={cn("space-y-2", className)}>
      <Label className="text-sm font-medium">Списать бонусы</Label>
      <div className="flex items-center gap-3">
        <Slider
          value={[value]}
          min={0}
          max={maxValue}
          step={1}
          onValueChange={handleSliderChange}
          disabled={isDisabled}
          className="flex-1"
        />
        <Input
          type="number"
          value={value}
          onChange={handleInputChange}
          disabled={isDisabled}
          min={0}
          max={maxValue}
          className="w-20 tabular-nums text-center"
        />
      </div>
      <p className="text-xs text-muted-foreground">
        Доступно: {formatBonuses(maxValue)}
      </p>
    </div>
  );
}
