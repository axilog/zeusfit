"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronsUpDown,
  LogOut,
  User,
  Settings,
  Bell,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { api } from "@/lib/api-client";
import { logout } from "@/lib/chat-store";
import type { UserOut } from "@/lib/types";

// Только для <img src> статики — изображения тянутся напрямую с API.
const API_BASE = (
  process.env.NEXT_PUBLIC_STATIC_BASE ?? "http://localhost:8000"
).replace(/\/$/, "");

const ROLE_LABELS: Record<string, string> = {
  superadmin: "Суперадмин",
  admin: "Администратор",
  trainer: "Тренер",
  client: "Клиент",
};

export function NavUser() {
  const { isMobile } = useSidebar();
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [name, setName] = useState("Пользователь");
  const [role, setRole] = useState("");
  const [rawRole, setRawRole] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  useEffect(() => {
    const firstName = localStorage.getItem("user_firstName") ?? "";
    const lastName = localStorage.getItem("user_lastName") ?? "";
    const userRole = localStorage.getItem("user_role") ?? "";
    const fullName = [firstName, lastName].filter(Boolean).join(" ") || "Пользователь";
    setName(fullName);
    setRole(ROLE_LABELS[userRole] ?? userRole);
    setRawRole(userRole);
    setMounted(true);

    // Load avatar from API
    api.get<UserOut>("/users/me")
      .then((u) => {
        if (u.photo_url) setAvatarUrl(`${API_BASE}${u.photo_url}`);
        // Update name in case localStorage is stale, and self-heal the cache
        const fresh = [u.first_name, u.last_name].filter(Boolean).join(" ");
        if (fresh) setName(fresh);
        if (u.first_name) localStorage.setItem("user_firstName", u.first_name);
        if (u.last_name) localStorage.setItem("user_lastName", u.last_name);
      })
      .catch(() => {});
  }, []);

  const initials = name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  if (!mounted) {
    return (
      <SidebarMenu>
        <SidebarMenuItem>
          <SidebarMenuButton size="lg">
            <Avatar className="h-8 w-8 rounded-lg shrink-0">
              <AvatarFallback className="rounded-lg bg-primary/10 text-primary text-xs font-semibold">
                П
              </AvatarFallback>
            </Avatar>
            <div className="grid flex-1 text-left text-sm leading-tight">
              <span className="truncate font-medium">Загрузка...</span>
            </div>
          </SidebarMenuButton>
        </SidebarMenuItem>
      </SidebarMenu>
    );
  }

  const avatarBlock = (
    <Avatar className="h-8 w-8 rounded-lg shrink-0">
      <AvatarImage src={avatarUrl ?? undefined} alt={name} />
      <AvatarFallback className="rounded-lg bg-primary/10 text-primary text-xs font-semibold">
        {initials}
      </AvatarFallback>
    </Avatar>
  );

  const infoBlock = (
    <div className="grid flex-1 text-left text-sm leading-tight">
      <span className="truncate font-medium">{name}</span>
      {role && (
        <span className="truncate text-xs text-muted-foreground">{role}</span>
      )}
    </div>
  );

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
              tooltip={name}
            >
              {avatarBlock}
              {infoBlock}
              <ChevronsUpDown className="ml-auto size-4 shrink-0" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg"
            side={isMobile ? "bottom" : "right"}
            align="end"
            sideOffset={4}
          >
            <DropdownMenuLabel className="p-0 font-normal">
              <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                {avatarBlock}
                {infoBlock}
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />

            <DropdownMenuGroup>
              <DropdownMenuItem onClick={() => router.push("/profile")}>
                <User className="size-4" />
                Профиль
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => router.push("/notifications")}>
                <Bell className="size-4" />
                Уведомления
              </DropdownMenuItem>
              {rawRole === "superadmin" && (
                <DropdownMenuItem onClick={() => router.push("/settings")}>
                  <Settings className="size-4" />
                  Настройки клуба
                </DropdownMenuItem>
              )}
            </DropdownMenuGroup>

            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={logout}
              className="text-destructive focus:text-destructive"
            >
              <LogOut className="size-4" />
              Выйти
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
