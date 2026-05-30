"use client";

import { usePathname, useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/lib/types";
import {
  LayoutDashboard,
  Calendar,
  MessageSquare,
  User,
  ScanLine,
  BarChart3,
  Menu,
  Users,
  CreditCard,
  Dumbbell,
  ShoppingBag,
  Wallet,
  Settings,
  Shield,
  ClipboardList,
} from "lucide-react";
import { useState } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";

interface TabItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

function getTabs(role: UserRole): TabItem[] {
  switch (role) {
    case "client":
      return [
        { label: "Главная", href: "/dashboard", icon: LayoutDashboard },
        { label: "Расписание", href: "/schedule", icon: Calendar },
        { label: "ИИ-чат", href: "/c", icon: MessageSquare },
        { label: "Аккаунт", href: "/profile", icon: User },
      ];

    case "trainer":
      return [
        { label: "Главная", href: "/dashboard", icon: LayoutDashboard },
        { label: "Расписание", href: "/schedule", icon: Calendar },
        { label: "ИИ-чат", href: "/c", icon: MessageSquare },
        { label: "Аккаунт", href: "/profile", icon: User },
      ];

    case "admin":
      return [
        { label: "Главная", href: "/dashboard", icon: LayoutDashboard },
        { label: "Рецепция", href: "/reception", icon: ScanLine },
        { label: "ИИ-чат", href: "/c", icon: MessageSquare },
        { label: "Расписание", href: "/schedule", icon: Calendar },
        { label: "Ещё", href: "#more", icon: Menu },
      ];

    case "superadmin":
      return [
        { label: "Главная", href: "/dashboard", icon: LayoutDashboard },
        { label: "Рецепция", href: "/reception", icon: ScanLine },
        { label: "ИИ-чат", href: "/c", icon: MessageSquare },
        { label: "Отчёты", href: "/finance", icon: BarChart3 },
        { label: "Ещё", href: "#more", icon: Menu },
      ];
  }
}

const MORE_ITEMS: Record<string, TabItem[]> = {
  admin: [
    { label: "Пользователи", href: "/users", icon: Users },
    { label: "Абонементы", href: "/memberships", icon: CreditCard },
    { label: "Перс. тренировки", href: "/pt", icon: Dumbbell },
    { label: "Магазин", href: "/shop/services", icon: ShoppingBag },
    { label: "Финансы", href: "/finance", icon: Wallet },
    { label: "Аккаунт", href: "/profile", icon: User },
  ],
  superadmin: [
    { label: "Пользователи", href: "/users", icon: Users },
    { label: "Абонементы", href: "/memberships", icon: CreditCard },
    { label: "Перс. тренировки", href: "/pt", icon: Dumbbell },
    { label: "Магазин", href: "/shop/services", icon: ShoppingBag },
    { label: "Финансы", href: "/finance", icon: Wallet },
    { label: "Настройки клуба", href: "/settings", icon: Settings },
    { label: "Аудит", href: "/audit", icon: Shield },
    { label: "Аккаунт", href: "/profile", icon: User },
  ],
};

interface BottomTabBarProps {
  role: UserRole;
}

export function BottomTabBar({ role }: BottomTabBarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [moreOpen, setMoreOpen] = useState(false);
  const tabs = getTabs(role);

  return (
    <>
      <nav aria-label="Основная навигация" className="md:hidden fixed bottom-0 inset-x-0 z-50 border-t border-border bg-card pb-[env(safe-area-inset-bottom)]">
        <div className="flex items-center justify-around h-14">
          {tabs.map((tab) => {
            const isMore = tab.href === "#more";
            const isActive = !isMore && (
              pathname === tab.href ||
              (tab.href !== "/dashboard" && pathname.startsWith(tab.href + "/"))
            );

            return (
              <button
                key={tab.href}
                onClick={() => {
                  if (isMore) {
                    setMoreOpen(true);
                  } else {
                    router.push(tab.href);
                  }
                }}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center justify-center gap-0.5 min-w-[44px] min-h-[44px] transition-colors",
                  isActive
                    ? "text-foreground"
                    : "text-muted-foreground"
                )}
              >
                <tab.icon className="size-5" />
                <span className="text-[11px] font-medium">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* "Ещё" Sheet для admin/superadmin */}
      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="pb-[env(safe-area-inset-bottom)]">
          <SheetHeader>
            <SheetTitle className="text-sm">Навигация</SheetTitle>
          </SheetHeader>
          <div className="grid grid-cols-3 gap-3 py-4">
            {(MORE_ITEMS[role] ?? []).map((item) => (
              <button
                key={item.href}
                onClick={() => {
                  router.push(item.href);
                  setMoreOpen(false);
                }}
                className="flex flex-col items-center gap-1.5 py-3 rounded-lg hover:bg-accent transition-colors"
              >
                <item.icon className="size-5 text-muted-foreground" />
                <span className="text-xs text-foreground">{item.label}</span>
              </button>
            ))}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
