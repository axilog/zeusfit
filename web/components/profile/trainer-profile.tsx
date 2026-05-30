"use client";

import { Bell, UserCheck, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { api } from "@/lib/api-client";
import { useApiData } from "@/hooks/use-api-data";
import type { UserOut } from "@/lib/types";

import { AvatarSection } from "./avatar-section";
import { ProfileRow, LogoutRow, useLogout } from "./profile-row";
import { ProfileSkeleton, ProfileError } from "./profile-skeleton";

export function TrainerProfile() {
  const handleLogout = useLogout();
  const user = useApiData(() => api.get<UserOut>("/users/me"));

  if (user.loading) return <ProfileSkeleton rows={3} />;
  if (!user.data) return <ProfileError onRetry={user.refetch} />;

  return (
    <div className="p-4 md:p-6 max-w-xl mx-auto space-y-2">
      <div className="px-4 py-4">
        <AvatarSection user={user.data} onUpdate={(u) => user.setData(u)} />
        {user.data.specializations && user.data.specializations.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-3">
            {user.data.specializations.map((spec) => (
              <Badge key={spec} variant="secondary" className="text-xs">
                {spec}
              </Badge>
            ))}
          </div>
        )}
        {user.data.bio && (
          <p className="text-sm text-muted-foreground mt-2">{user.data.bio}</p>
        )}
      </div>

      <Separator />
      <ProfileRow icon={Bell} label="Уведомления" href="/notifications" />
      <Separator />
      <ProfileRow icon={UserCheck} label="Мои клиенты" href="/clients" />
      <ProfileRow icon={Wallet} label="Зарплата" href="/salary" />
      <Separator />
      <LogoutRow onLogout={handleLogout} />
    </div>
  );
}
