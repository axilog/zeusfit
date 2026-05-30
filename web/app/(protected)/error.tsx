"use client";

import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ProtectedError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-20 px-4 text-center">
      <AlertTriangle className="size-10 text-destructive mb-4" />
      <h2 className="text-lg font-semibold mb-1">Произошла ошибка</h2>
      <p className="text-sm text-muted-foreground mb-6 max-w-sm">
        Что-то пошло не так при загрузке страницы. Попробуйте обновить или вернитесь на главную.
      </p>
      <div className="flex gap-2">
        <Button variant="outline" onClick={reset}>
          Попробовать снова
        </Button>
        <Button asChild>
          <a href="/dashboard">На главную</a>
        </Button>
      </div>
    </div>
  );
}
