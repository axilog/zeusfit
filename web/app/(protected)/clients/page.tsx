"use client";

import { useState } from "react";
import { Search, Users, Dumbbell } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { EmptyState } from "@/components/empty-state";
import { SkeletonCard } from "@/components/skeletons";
import { useAuth } from "@/components/auth-guard";
import { api } from "@/lib/api-client";
import { useApiData } from "@/hooks/use-api-data";
import { pluralize } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { TrainerClientOut } from "@/lib/types";

// ── Hook ──────────────────────────────────────────────────────────────────

function getInitials(first: string, last?: string | null): string {
  return `${first[0] ?? ""}${last?.[0] ?? ""}`.toUpperCase();
}

export default function ClientsPage() {
  useAuth();

  const { data: clients, loading } = useApiData<TrainerClientOut[]>(
    () => api.get("/trainers/me/clients"),
    []
  );

  const [search, setSearch] = useState("");

  const filtered = (clients ?? []).filter((c) => {
    if (!search) return true;
    const fullName = `${c.first_name} ${c.last_name ?? ""}`.toLowerCase();
    return fullName.includes(search.toLowerCase());
  });

  return (
    <div className="mx-auto max-w-3xl p-4 md:p-6 flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">Мои клиенты</h1>
        {clients && clients.length > 0 && (
          <span className="text-sm text-muted-foreground tabular-nums">
            {clients.length} {pluralize(clients.length, "клиент", "клиента", "клиентов")}
          </span>
        )}
      </div>

      {/* Search */}
      {!loading && (clients?.length ?? 0) > 0 && (
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            placeholder="Поиск по имени..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
      )}

      {/* List */}
      {loading ? (
        <div className="flex flex-col gap-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : !clients?.length ? (
        <EmptyState
          icon={Users}
          title="Нет клиентов на ПТ"
          description="Клиенты появятся после покупки ими пакета персональных тренировок"
        />
      ) : !filtered.length ? (
        <EmptyState
          icon={Search}
          title="Клиенты не найдены"
          description="Попробуйте изменить запрос"
        />
      ) : (
        <div className="flex flex-col gap-2">
          {filtered.map((client) => (
            <ClientCard key={client.user_id} client={client} />
          ))}
        </div>
      )}
    </div>
  );
}

// ── ClientCard ────────────────────────────────────────────────────────────

function ClientCard({ client }: { client: TrainerClientOut }) {
  const displayLastName = client.last_name
    ? client.last_name.length === 1
      ? `${client.last_name}.` // privacy: только инициал
      : client.last_name
    : null;

  const displayName = displayLastName
    ? `${client.first_name} ${displayLastName}`
    : client.first_name;

  return (
    <Card>
      <CardContent className="flex items-center gap-4 py-3 px-4">
        {/* Avatar — без фото (API не передаёт URL для privacy) */}
        <Avatar className="size-10 shrink-0">
          <AvatarFallback className="text-sm">
            {getInitials(client.first_name, client.last_name)}
          </AvatarFallback>
        </Avatar>

        {/* Name */}
        <div className="flex-1 min-w-0">
          <span className="text-sm font-medium">{displayName}</span>
        </div>

        {/* Session count */}
        <div className="flex items-center gap-1.5 shrink-0">
          <Dumbbell className="size-3.5 text-muted-foreground" />
          <Badge variant="secondary" className="text-xs tabular-nums">
            {client.total_sessions}{" "}
            {pluralize(client.total_sessions, "сессия", "сессии", "сессий")}
          </Badge>
        </div>
      </CardContent>
    </Card>
  );
}
