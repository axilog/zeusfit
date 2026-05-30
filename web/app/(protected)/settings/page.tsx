"use client";

import { useEffect, useState, useCallback } from "react";
import {
  Settings,
  Gift,
  AlertTriangle,
  Clock,
  Flame,
  UserPlus,
  Snowflake,
  Timer,
  Dumbbell,
  Calendar,
  Wallet,
  Shield,
  Check,
  X,
  Info,
  Pencil,
  Bot,
  Cloud,
  Monitor,
  Loader2,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { EmptyState } from "@/components/empty-state";
import { useAuth } from "@/components/auth-guard";
import { api, ApiError } from "@/lib/api-client";
import { getErrorMessage } from "@/lib/error-messages";
import { getValidToken } from "@/lib/token-manager";
import { toast } from "sonner";
import type { ClubSettingsOut } from "@/lib/types";

// ── Settings config ──────────────────────────────────────────────────────

interface SettingDef {
  key: keyof ClubSettingsOut;
  label: string;
  description: string;
  type: "number" | "json";
  warning?: boolean;
}

interface SettingGroup {
  id: string;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  settings: SettingDef[];
}

const SETTING_GROUPS: SettingGroup[] = [
  {
    id: "bonuses",
    title: "Бонусы за действия",
    icon: Gift,
    settings: [
      { key: "checkin_bonus", label: "Бонус за check-in", description: "Количество бонусов за каждое посещение", type: "number" },
      { key: "max_checkin_bonus_per_day", label: "Макс. бонусов за check-in/день", description: "Ограничение бонусов за check-in в сутки", type: "number" },
      { key: "group_class_bonus", label: "Бонус за групповое", description: "Бонусы за посещение группового занятия", type: "number" },
      { key: "pt_session_bonus", label: "Бонус за ПТ", description: "Бонусы за персональную тренировку", type: "number" },
    ],
  },
  {
    id: "penalties",
    title: "Штрафы",
    icon: AlertTriangle,
    settings: [
      { key: "group_no_show_penalty", label: "Штраф за неявку", description: "Бонусы списываются при неявке на групповое", type: "number" },
      { key: "group_late_cancel_penalty", label: "Штраф за позднюю отмену", description: "Бонусы списываются при поздней отмене записи", type: "number" },
    ],
  },
  {
    id: "cancel_deadlines",
    title: "Дедлайны отмены",
    icon: Clock,
    settings: [
      { key: "group_late_cancel_hours", label: "Групповые (часов)", description: "За сколько часов можно отменить запись без штрафа", type: "number" },
      { key: "pt_late_cancel_hours", label: "ПТ (часов)", description: "За сколько часов можно отменить ПТ без штрафа", type: "number" },
    ],
  },
  {
    id: "streak",
    title: "Серия посещений",
    icon: Flame,
    settings: [
      { key: "streak_tier1_days", label: "Tier 1 (дней)", description: "Сколько дней подряд для первого уровня серии", type: "number" },
      { key: "streak_tier1_multiplier", label: "Tier 1 множитель (%)", description: "Множитель бонусов в % (150 = ×1.5)", type: "number" },
      { key: "streak_max_multiplier", label: "Макс. множитель (%)", description: "Максимальный множитель бонусов в % (200 = ×2.0)", type: "number" },
    ],
  },
  {
    id: "referral",
    title: "Реферальная программа",
    icon: UserPlus,
    settings: [
      { key: "referral_bonus_inviter", label: "Бонус пригласившему", description: "Бонусы для пригласившего пользователя", type: "number" },
      { key: "referral_bonus_invitee", label: "Бонус приглашённому", description: "Бонусы для нового пользователя", type: "number" },
    ],
  },
  {
    id: "freeze",
    title: "Заморозка",
    icon: Snowflake,
    settings: [
      { key: "freeze_min_days", label: "Мин. дней", description: "Минимальный срок заморозки абонемента", type: "number" },
      { key: "freeze_max_days", label: "Макс. дней", description: "Максимальный срок заморозки абонемента", type: "number" },
      { key: "max_freezes_per_year", label: "Макс. заморозок/год", description: "Сколько раз в год можно заморозить абонемент", type: "number" },
    ],
  },
  {
    id: "bonus_expiry",
    title: "Бонусы (сгорание)",
    icon: Timer,
    settings: [
      { key: "bonus_expiry_months", label: "Срок жизни (месяцев)", description: "Через сколько месяцев сгорают бонусы", type: "number" },
    ],
  },
  {
    id: "pt",
    title: "Персональные тренировки",
    icon: Dumbbell,
    settings: [
      { key: "pt_package_sizes", label: "Размеры пакетов", description: "JSON массив допустимых размеров пакетов ПТ", type: "json" },
      { key: "pt_package_validity_days", label: "Срок действия (дней)", description: "Срок действия пакета ПТ в днях", type: "number" },
      { key: "pt_session_price", label: "Цена сессии", description: "Стоимость одной персональной тренировки", type: "number" },
    ],
  },
  {
    id: "periods",
    title: "Периоды абонемента",
    icon: Calendar,
    settings: [
      { key: "period_days_male", label: "Период мужской (дней)", description: "Длительность периода абонемента для мужчин", type: "number" },
      { key: "period_days_female", label: "Период женский (дней)", description: "Длительность периода абонемента для женщин", type: "number" },
    ],
  },
  {
    id: "salary",
    title: "Зарплата тренеров",
    icon: Wallet,
    settings: [
      { key: "trainer_base_salary", label: "Базовая ставка", description: "Базовая зарплата тренера за месяц", type: "number" },
      { key: "trainer_group_bonus", label: "Бонус за групповое", description: "Доплата за одно групповое занятие", type: "number" },
      { key: "trainer_pt_bonus", label: "Бонус за ПТ", description: "Доплата за одну персональную тренировку", type: "number" },
    ],
  },
  {
    id: "security",
    title: "Безопасность",
    icon: Shield,
    settings: [
      { key: "auth_rate_limit_per_minute", label: "Rate limit (запросов/мин)", description: "Ограничение попыток входа в минуту", type: "number", warning: true },
    ],
  },
];

// ── Setting Row component ────────────────────────────────────────────────

function SettingRow({
  def,
  value,
  onSave,
}: {
  def: SettingDef;
  value: unknown;
  onSave: (key: string, oldVal: unknown, newVal: unknown) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [editValue, setEditValue] = useState("");

  const startEdit = () => {
    if (def.type === "json") {
      setEditValue(JSON.stringify(value));
    } else {
      setEditValue(String(value ?? ""));
    }
    setEditing(true);
  };

  const handleSave = () => {
    let parsed: unknown;
    if (def.type === "json") {
      try { parsed = JSON.parse(editValue); } catch { toast.error("Невалидный JSON"); return; }
    } else {
      parsed = parseInt(editValue);
      if (isNaN(parsed as number)) { toast.error("Введите число"); return; }
    }
    setEditing(false);
    onSave(def.key, value, parsed);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") handleSave();
    if (e.key === "Escape") setEditing(false);
  };

  const displayValue = def.type === "json" ? JSON.stringify(value) : String(value ?? "—");

  return (
    <div className="flex items-center justify-between py-3 border-b last:border-b-0">
      <div className="flex items-center gap-2">
        <span className="text-sm font-medium">{def.label}</span>
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Info className="h-3.5 w-3.5 text-muted-foreground cursor-help" />
            </TooltipTrigger>
            <TooltipContent>
              <p className="max-w-[250px] text-xs">{def.description}</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
        {def.warning && (
          <AlertTriangle className="h-3.5 w-3.5 text-yellow-500" />
        )}
      </div>

      <div className="flex items-center gap-2">
        {editing ? (
          <>
            <Input
              value={editValue}
              onChange={(e) => setEditValue(e.target.value)}
              onKeyDown={handleKeyDown}
              className="h-8 w-32 text-right"
              autoFocus
            />
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={handleSave} aria-label="Сохранить">
              <Check className="h-3.5 w-3.5" />
            </Button>
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setEditing(false)} aria-label="Отмена">
              <X className="h-3.5 w-3.5" />
            </Button>
          </>
        ) : (
          <>
            <span className="text-sm tabular-nums text-muted-foreground font-mono">
              {displayValue}
            </span>
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={startEdit} aria-label="Редактировать">
              <Pencil className="h-3.5 w-3.5" />
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

// ── AI Settings card ────────────────────────────────────────────────────

interface AiConfig {
  ollama_host: string;
  ollama_model: string;
}

const HOST_OPTIONS = [
  { value: "https://ollama.com", label: "Ollama Cloud", icon: Cloud },
  { value: "http://localhost:11434", label: "Локальный Ollama", icon: Monitor },
];

function AiSettingsCard() {
  const [config, setConfig] = useState<AiConfig | null>(null);
  const [draft, setDraft] = useState<AiConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const fetchConfig = useCallback(async () => {
    setLoading(true);
    try {
      const token = await getValidToken();
      const res = await fetch("/api/ai-settings", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Failed to fetch");
      const data: AiConfig = await res.json();
      setConfig(data);
      setDraft(data);
    } catch {
      toast.error("Не удалось загрузить настройки ИИ");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchConfig(); }, [fetchConfig]);

  const isDirty =
    config && draft && (
      config.ollama_host !== draft.ollama_host ||
      config.ollama_model !== draft.ollama_model
    );

  const handleSave = async () => {
    if (!draft) return;
    setSaving(true);
    try {
      const token = await getValidToken();
      const res = await fetch("/api/ai-settings", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(draft),
      });
      if (!res.ok) throw new Error("Failed to save");
      const updated: AiConfig = await res.json();
      setConfig(updated);
      setDraft(updated);
      toast.success("Настройки ИИ сохранены");
    } catch {
      toast.error("Ошибка сохранения настроек ИИ");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <Skeleton className="h-48 w-full" />;
  }

  if (!draft) return null;

  const isCloud = draft.ollama_host.includes("ollama.com");

  return (
    <Card>
      <CardHeader className="pb-4">
        <CardTitle className="flex items-center gap-2 text-base">
          <Bot className="h-4 w-4 text-muted-foreground" />
          ИИ-ассистент
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label>Режим работы</Label>
          <Select
            value={draft.ollama_host}
            onValueChange={(v) => setDraft({ ...draft, ollama_host: v })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {HOST_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                return (
                  <SelectItem key={opt.value} value={opt.value}>
                    <span className="flex items-center gap-2">
                      <Icon className="h-3.5 w-3.5" />
                      {opt.label}
                    </span>
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            {isCloud
              ? "Облачные модели Ollama (нужны API-ключи в .env.local)"
              : "Локальный сервер — убедитесь, что Ollama запущен и модели скачаны"}
          </p>
        </div>

        <div className="space-y-2">
          <Label>Основная модель (чат)</Label>
          <Input
            value={draft.ollama_model}
            onChange={(e) => setDraft({ ...draft, ollama_model: e.target.value })}
            placeholder={isCloud ? "gemma4:31b-cloud" : "qwen2.5:14b"}
          />
          <p className="text-xs text-muted-foreground">
            {isCloud
              ? "Облачные модели: имя заканчивается на -cloud"
              : "Локальные модели: ollama list для просмотра доступных"}
          </p>
        </div>

        <div className="flex justify-end">
          <Button onClick={handleSave} disabled={!isDirty || saving} size="sm">
            {saving && <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />}
            Сохранить
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

// ── Main ──────────────────────────────────────────────────────────────────

export default function SettingsPage() {
  const { role } = useAuth();
  const [settings, setSettings] = useState<ClubSettingsOut | null>(null);
  const [loading, setLoading] = useState(true);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingChange, setPendingChange] = useState<{
    key: string;
    oldVal: unknown;
    newVal: unknown;
  } | null>(null);

  const fetchSettings = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get<ClubSettingsOut>("/settings");
      setSettings(data);
    } catch (e) {
      toast.error(e instanceof ApiError ? getErrorMessage(e.errorCode) : "Ошибка загрузки настроек");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  if (role !== "superadmin") {
    return (
      <div className="p-6">
        <EmptyState icon={Settings} title="Доступ запрещён" description="Только для SUPERADMIN" />
      </div>
    );
  }

  const handleSaveRequest = (key: string, oldVal: unknown, newVal: unknown) => {
    setPendingChange({ key, oldVal, newVal });
    setConfirmOpen(true);
  };

  const handleConfirmSave = async () => {
    if (!pendingChange) return;
    try {
      await api.patch("/settings", { [pendingChange.key]: pendingChange.newVal });
      toast.success("Настройка обновлена");
      setConfirmOpen(false);
      setPendingChange(null);
      fetchSettings();
    } catch (e) {
      toast.error(e instanceof ApiError ? getErrorMessage(e.errorCode) : "Ошибка сохранения");
    }
  };

  const getLabelForKey = (key: string): string => {
    for (const group of SETTING_GROUPS) {
      const found = group.settings.find((s) => s.key === key);
      if (found) return found.label;
    }
    return key;
  };

  return (
    <div className="p-6 space-y-6 max-w-3xl mx-auto">
      <div>
        <h1 className="text-lg font-semibold text-foreground">Настройки клуба</h1>
        <p className="text-sm text-muted-foreground">Управление параметрами бизнес-логики</p>
      </div>

      <AiSettingsCard />

      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : !settings ? (
        <EmptyState icon={Settings} title="Ошибка" description="Не удалось загрузить настройки" />
      ) : (
        <Card>
          <CardContent className="pt-6">
            <Accordion type="multiple" defaultValue={["bonuses", "penalties", "streak"]}>
              {SETTING_GROUPS.map((group) => {
                const Icon = group.icon;
                return (
                  <AccordionItem key={group.id} value={group.id}>
                    <AccordionTrigger className="hover:no-underline">
                      <div className="flex items-center gap-2">
                        <Icon className="h-4 w-4 text-muted-foreground" />
                        <span>{group.title}</span>
                      </div>
                    </AccordionTrigger>
                    <AccordionContent>
                      <div className="pl-6">
                        {group.settings.map((def) => (
                          <SettingRow
                            key={def.key}
                            def={def}
                            value={settings[def.key]}
                            onSave={handleSaveRequest}
                          />
                        ))}
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                );
              })}
            </Accordion>
          </CardContent>
        </Card>
      )}

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Изменить настройку"
        description={
          pendingChange
            ? `Изменить «${getLabelForKey(pendingChange.key)}»: ${JSON.stringify(pendingChange.oldVal)} → ${JSON.stringify(pendingChange.newVal)}?`
            : ""
        }
        variant="standard"
        confirmText="Изменить"
        onConfirm={handleConfirmSave}
      />
    </div>
  );
}
