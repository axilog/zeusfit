"use client";

import { useEffect, useState } from "react";
import { Clock } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface CountdownBadgeProps {
  deadline: Date;
  label: string;
  className?: string;
}

function getTimeLeft(deadline: Date) {
  const now = new Date();
  const diffMs = deadline.getTime() - now.getTime();
  if (diffMs <= 0) return { expired: true, hours: 0, minutes: 0, diffMs: 0 };
  const hours = Math.floor(diffMs / (1000 * 60 * 60));
  const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
  return { expired: false, hours, minutes, diffMs };
}

function formatRemaining(hours: number, minutes: number): string {
  if (hours > 0) return `через ${hours}ч ${minutes}мин`;
  return `через ${minutes}мин`;
}

export function CountdownBadge({ deadline, label, className }: CountdownBadgeProps) {
  const [timeLeft, setTimeLeft] = useState(() => getTimeLeft(deadline));

  useEffect(() => {
    const interval = setInterval(() => {
      setTimeLeft(getTimeLeft(deadline));
    }, 60_000);
    return () => clearInterval(interval);
  }, [deadline]);

  const variant = timeLeft.expired
    ? "expired"
    : timeLeft.hours >= 2
      ? "safe"
      : timeLeft.hours >= 1
        ? "warning"
        : "danger";

  const variantClasses = {
    safe: "bg-success-subtle text-success-subtle-foreground",
    warning: "bg-warning-subtle text-warning-subtle-foreground",
    danger: "bg-destructive-subtle text-destructive-subtle-foreground",
    expired: "bg-muted text-muted-foreground",
  };

  return (
    <Badge
      variant="outline"
      className={cn(
        "gap-1 border-0 text-xs font-normal",
        variantClasses[variant],
        className
      )}
    >
      <Clock className="size-3" />
      <span>{label}</span>
      {!timeLeft.expired && (
        <span className="font-medium">
          {formatRemaining(timeLeft.hours, timeLeft.minutes)}
        </span>
      )}
      {timeLeft.expired && <span>истекло</span>}
    </Badge>
  );
}
