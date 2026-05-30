"use client";

import { useState } from "react";
import {
  Bell,
  CreditCard,
  Receipt,
  Copy,
  Share2,
  Shield,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { api } from "@/lib/api-client";
import { formatMoney, formatBonuses } from "@/lib/format";
import { toast } from "sonner";
import { useApiData } from "@/hooks/use-api-data";
import type { UserOut, MembershipOut, BalanceOut, ReferralOut } from "@/lib/types";

import { AvatarSection } from "./avatar-section";
import { ProfileRow, LogoutRow, useLogout } from "./profile-row";
import { ProfileSkeleton, ProfileError } from "./profile-skeleton";

const MEMBERSHIP_STATUS: Record<string, string> = {
  active: "Активен",
  frozen: "Заморожен",
  expired: "Истёк",
  cancelled: "Отменён",
};

export function ClientProfile() {
  const handleLogout = useLogout();

  const user = useApiData(() => api.get<UserOut>("/users/me"));
  const membership = useApiData(() => api.get<MembershipOut | null>("/memberships/my"));
  const balance = useApiData(() => api.get<BalanceOut>("/balance/my"));
  const referral = useApiData(() => api.get<ReferralOut>("/users/me/referral"));

  const [privacyUpdating, setPrivacyUpdating] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function togglePrivacy(
    field: "show_last_name" | "show_photo" | "show_contacts"
  ) {
    if (!user.data) return;

    const prev = user.data[field];
    user.setData({ ...user.data, [field]: !prev });
    setPrivacyUpdating(field);

    try {
      const updated = await api.patch<UserOut>("/users/me/privacy", {
        [field]: !prev,
      });
      user.setData(updated);
    } catch {
      user.setData({ ...user.data, [field]: prev });
      toast.error("Ошибка обновления настроек");
    } finally {
      setPrivacyUpdating(null);
    }
  }

  async function copyReferralCode() {
    if (!referral.data) return;
    await navigator.clipboard.writeText(referral.data.referral_code);
    setCopied(true);
    toast.success("Код скопирован");
    setTimeout(() => setCopied(false), 2000);
  }

  if (user.loading) return <ProfileSkeleton rows={5} />;
  if (!user.data) return <ProfileError onRetry={user.refetch} />;

  return (
    <div className="p-4 md:p-6 max-w-xl mx-auto space-y-2">
      <div className="px-4 py-4">
        <AvatarSection user={user.data} onUpdate={(u) => user.setData(u)} />
      </div>

      <Separator />
      <ProfileRow icon={Bell} label="Уведомления" href="/notifications" />
      <Separator />

      {membership.loading ? (
        <div className="px-4 py-3">
          <Skeleton className="h-4 w-48" />
        </div>
      ) : membership.data ? (
        <ProfileRow
          icon={CreditCard}
          label="Мой абонемент"
          value={
            <span className="text-xs">
              {membership.data.level_name} · {MEMBERSHIP_STATUS[membership.data.status]}
            </span>
          }
          href="/membership"
        />
      ) : (
        <ProfileRow icon={CreditCard} label="Приобрести абонемент" href="/membership/plans" />
      )}

      <ProfileRow
        icon={Receipt}
        label="Операции"
        value={
          balance.loading ? (
            <Skeleton className="h-3.5 w-20" />
          ) : (
            <span className="text-xs tabular-nums">
              {formatMoney(balance.data?.balance ?? 0)} / {formatBonuses(balance.data?.bonus_balance ?? 0)}
            </span>
          )
        }
        href="/transactions"
      />

      <Separator />

      {/* Referral */}
      <div className="px-4 py-3 space-y-2">
        <p className="text-sm font-medium">Реферальная программа</p>
        {referral.loading ? (
          <Skeleton className="h-4 w-40" />
        ) : referral.data ? (
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <code className="text-sm bg-muted px-2 py-1 rounded font-mono">
                {referral.data.referral_code}
              </code>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 w-7 p-0"
                aria-label="Скопировать реферальный код"
                onClick={copyReferralCode}
              >
                {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
              </Button>
              {navigator.share && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 w-7 p-0"
                  aria-label="Поделиться реферальным кодом"
                  onClick={() => {
                    navigator
                      .share({
                        title: "ZeusFit",
                        text: `Присоединяйся к ZeusFit! Мой реферальный код: ${referral.data!.referral_code}`,
                        url: referral.data!.referral_link,
                      })
                      .catch(() => {});
                  }}
                >
                  <Share2 className="size-3.5" />
                </Button>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              Приглашено: {referral.data.total_referrals}. Вы и друг получите бонусы при регистрации.
            </p>
          </div>
        ) : null}
      </div>

      <Separator />

      {/* Privacy */}
      <div className="px-4 py-3 space-y-3">
        <div className="flex items-center gap-2">
          <Shield className="size-4 text-muted-foreground" />
          <p className="text-sm font-medium">Приватность</p>
        </div>
        {(
          [
            { key: "show_last_name", label: "Показывать фамилию" },
            { key: "show_photo", label: "Показывать фото" },
            { key: "show_contacts", label: "Показывать контакты" },
          ] as const
        ).map(({ key, label }) => (
          <div key={key} className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">{label}</span>
            <Switch
              checked={user.data?.[key] ?? false}
              disabled={privacyUpdating === key}
              onCheckedChange={() => togglePrivacy(key)}
            />
          </div>
        ))}
      </div>

      <Separator />
      <LogoutRow onLogout={handleLogout} />
    </div>
  );
}
