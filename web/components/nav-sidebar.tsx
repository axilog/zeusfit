"use client";

import { usePathname, useRouter } from "next/navigation";
import { NavUser } from "@/components/nav-user";
import type { UserRole } from "@/lib/types";
import {
  LayoutDashboard,
  Calendar,
  CreditCard,
  Dumbbell,
  TrendingUp,
  ShoppingBag,
  Receipt,
  MessageSquare,
  ScanLine,
  Users,
  Ticket,
  Settings,
  FileText,
  Wallet,
  UserCheck,
  Cog,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarSeparator,
  SidebarTrigger,
} from "@/components/ui/sidebar";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface NavSection {
  items: NavItem[];
  separator?: boolean;
}

function getNavSections(role: UserRole): NavSection[] {
  const common: NavSection = {
    separator: true,
    items: [{ label: "AI", href: "/c", icon: MessageSquare }],
  };

  switch (role) {
    case "client":
      return [
        {
          items: [
            { label: "Главная", href: "/dashboard", icon: LayoutDashboard },
            { label: "Расписание", href: "/schedule", icon: Calendar },
            { label: "Мой абонемент", href: "/membership", icon: CreditCard },
            { label: "Тренировки", href: "/training", icon: Dumbbell },
            { label: "Прогресс", href: "/progress", icon: TrendingUp },
            { label: "Операции", href: "/transactions", icon: Receipt },
          ],
        },
        common,
      ];

    case "trainer":
      return [
        {
          items: [
            { label: "Главная", href: "/dashboard", icon: LayoutDashboard },
            { label: "Моё расписание", href: "/schedule", icon: Calendar },
            { label: "Мои клиенты", href: "/clients", icon: UserCheck },
            { label: "Зарплата", href: "/salary", icon: Wallet },
          ],
        },
        common,
      ];

    case "admin":
      return [
        {
          items: [
            { label: "Главная", href: "/dashboard", icon: LayoutDashboard },
            { label: "Рецепция", href: "/reception", icon: ScanLine },
            { label: "Расписание", href: "/schedule", icon: Calendar },
            { label: "Пользователи", href: "/users", icon: Users },
            { label: "Абонементы", href: "/memberships", icon: Ticket },
            { label: "Перс. тренировки", href: "/pt", icon: Dumbbell },
            { label: "Магазин", href: "/shop/services", icon: ShoppingBag },
            { label: "Финансы", href: "/finance", icon: Wallet },
          ],
        },
        common,
      ];

    case "superadmin":
      return [
        {
          items: [
            { label: "Главная", href: "/dashboard", icon: LayoutDashboard },
            { label: "Рецепция", href: "/reception", icon: ScanLine },
            { label: "Расписание", href: "/schedule", icon: Calendar },
            { label: "Пользователи", href: "/users", icon: Users },
            { label: "Абонементы", href: "/memberships", icon: Ticket },
            { label: "Конфигурация", href: "/config", icon: Cog },
            { label: "Перс. тренировки", href: "/pt", icon: Dumbbell },
            { label: "Магазин", href: "/shop/services", icon: ShoppingBag },
            { label: "Финансы", href: "/finance", icon: Wallet },
            { label: "Настройки клуба", href: "/settings", icon: Settings },
            { label: "Аудит", href: "/audit", icon: FileText },
          ],
        },
        common,
      ];
  }
}

interface NavSidebarProps {
  role: UserRole;
}

export function NavSidebar({ role }: NavSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const sections = getNavSections(role);

  return (
    <Sidebar collapsible="icon" className="hidden md:flex">
      <SidebarHeader className="p-0">
        <div className="flex items-center justify-between h-12 border-b px-3 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-2">
          <span className="text-sm font-semibold group-data-[collapsible=icon]:hidden">
            ZeusFit
          </span>
          <SidebarTrigger className="size-7" />
        </div>
      </SidebarHeader>

      <SidebarContent>
        {sections.map((section, si) => (
          <div key={si}>
            {section.separator && <SidebarSeparator />}
            <SidebarGroup>
              <SidebarMenu>
                {section.items.map((item) => {
                  const shopBase = item.href.startsWith("/shop/");
                  const isActive = shopBase
                    ? pathname.startsWith("/shop/")
                    : pathname === item.href ||
                      (item.href !== "/dashboard" && pathname.startsWith(item.href + "/"));

                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        tooltip={item.label}
                        isActive={isActive}
                        onClick={() => router.push(item.href)}
                      >
                        <item.icon className="size-4" />
                        <span>{item.label}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroup>
          </div>
        ))}
      </SidebarContent>

      <SidebarFooter>
        <NavUser />
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
