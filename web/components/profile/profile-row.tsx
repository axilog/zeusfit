"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight, LogOut } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useAuth } from "@/components/auth-guard";
import { api } from "@/lib/api-client";
import { cn } from "@/lib/utils";

export function ProfileRow({
  icon: Icon,
  label,
  value,
  href,
  onClick,
  destructive,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value?: React.ReactNode;
  href?: string;
  onClick?: () => void;
  destructive?: boolean;
}) {
  const router = useRouter();

  return (
    <button
      className={cn(
        "flex items-center gap-3 w-full px-4 py-3 text-left hover:bg-accent/50 transition-colors",
        destructive && "text-destructive"
      )}
      onClick={() => {
        if (onClick) onClick();
        else if (href) router.push(href);
      }}
    >
      <Icon className="size-4 shrink-0" />
      <span className="text-sm flex-1">{label}</span>
      {value && <span className="text-sm text-muted-foreground">{value}</span>}
      {href && <ChevronRight className="size-4 text-muted-foreground shrink-0" />}
    </button>
  );
}

export function LogoutRow({ onLogout }: { onLogout: () => Promise<void> }) {
  const [loading, setLoading] = useState(false);

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <button className="flex items-center gap-3 w-full px-4 py-3 text-left text-destructive hover:bg-accent/50 transition-colors">
          <LogOut className="size-4 shrink-0" />
          <span className="text-sm flex-1">Выйти</span>
        </button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Выйти из аккаунта?</AlertDialogTitle>
          <AlertDialogDescription>
            Вам потребуется заново войти в систему.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Отмена</AlertDialogCancel>
          <AlertDialogAction
            disabled={loading}
            onClick={async (e) => {
              e.preventDefault();
              setLoading(true);
              await onLogout();
              setLoading(false);
            }}
          >
            {loading ? "Выход…" : "Выйти"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function useLogout() {
  const { logout } = useAuth();

  return useCallback(async () => {
    try {
      await api.post("/auth/logout");
    } catch {
      // ignore
    }
    logout();
  }, [logout]);
}
