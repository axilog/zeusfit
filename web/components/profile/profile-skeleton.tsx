"use client";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export function ProfileSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="p-4 md:p-6 max-w-xl mx-auto space-y-4">
      <div className="flex items-center gap-4">
        <Skeleton className="size-16 rounded-full" />
        <div className="space-y-2">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-4 w-28" />
        </div>
      </div>
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-12 w-full rounded-lg" />
      ))}
    </div>
  );
}

export function ProfileError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="p-6 text-center">
      <p className="text-sm text-muted-foreground">
        Не удалось загрузить профиль
      </p>
      <Button variant="outline" size="sm" className="mt-2" onClick={onRetry}>
        Повторить
      </Button>
    </div>
  );
}
