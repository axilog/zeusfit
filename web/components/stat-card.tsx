import type { LucideIcon } from "lucide-react";
import { TrendingUp, TrendingDown } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface StatCardProps {
  value: number | string;
  label: string;
  trend?: number;
  icon?: LucideIcon;
  loading?: boolean;
  className?: string;
}

export function StatCard({ value, label, trend, icon: Icon, loading, className }: StatCardProps) {
  if (loading) {
    return (
      <Card className={cn("p-4", className)}>
        <CardContent className="p-0 space-y-2">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-6 w-16" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={cn("p-4", className)}>
      <CardContent className="p-0 space-y-1">
        <div className="flex items-center gap-1.5">
          {Icon && <Icon className="size-3.5 text-muted-foreground" />}
          <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            {label}
          </span>
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-[19px] font-semibold tabular-nums leading-tight">
            {value}
          </span>
          {trend !== undefined && trend !== 0 && (
            <span
              className={cn(
                "inline-flex items-center gap-0.5 rounded px-1 py-0.5 text-xs",
                trend > 0
                  ? "bg-success-subtle text-success-subtle-foreground"
                  : "bg-destructive-subtle text-destructive-subtle-foreground"
              )}
            >
              {trend > 0 ? (
                <TrendingUp className="size-3" />
              ) : (
                <TrendingDown className="size-3" />
              )}
              {trend > 0 ? "+" : ""}
              {trend}%
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
