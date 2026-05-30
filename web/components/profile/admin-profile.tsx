"use client";

import {
  Bell,
  Users,
  BarChart3,
  Shield,
  Receipt,
  ClipboardList,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useAuth } from "@/components/auth-guard";
import { api } from "@/lib/api-client";
import { useApiData } from "@/hooks/use-api-data";
import type { UserOut } from "@/lib/types";

import { AvatarSection } from "./avatar-section";
import { ProfileRow, LogoutRow, useLogout } from "./profile-row";
import { ProfileSkeleton, ProfileError } from "./profile-skeleton";

export function AdminProfile() {
  const { role } = useAuth();
  const handleLogout = useLogout();
  const user = useApiData(() => api.get<UserOut>("/users/me"));

  const isSuperAdmin = role === "superadmin";

  if (user.loading) return <ProfileSkeleton rows={4} />;
  if (!user.data) return <ProfileError onRetry={user.refetch} />;

  return (
    <div className="p-4 md:p-6 max-w-xl mx-auto space-y-2">
      <div className="px-4 py-4">
        <AvatarSection user={user.data} onUpdate={(u) => user.setData(u)} />
        <Badge variant="outline" className="mt-2 text-xs">
          {isSuperAdmin ? "Суперадмин" : "Администратор"}
        </Badge>
      </div>

      <Separator />
      <ProfileRow icon={Bell} label="Уведомления" href="/notifications" />
      <Separator />

      <ProfileRow icon={Users} label="Пользователи" href="/users" />
      <ProfileRow icon={BarChart3} label="Дашборд" href="/dashboard" />
      <ProfileRow icon={Receipt} label="Финансы" href="/finance" />

      {isSuperAdmin && (
        <>
          <Separator />
          <ProfileRow icon={Shield} label="Конфигурация" href="/config" />
          <ProfileRow icon={ClipboardList} label="Аудит" href="/audit" />
        </>
      )}

      <Separator />
      <LogoutRow onLogout={handleLogout} />
    </div>
  );
}
