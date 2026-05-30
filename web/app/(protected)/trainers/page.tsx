"use client";

import { useState } from "react";
import Link from "next/link";
import { Users } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { EmptyState } from "@/components/empty-state";
import { SkeletonGrid } from "@/components/skeletons";
import { useAuth } from "@/components/auth-guard";
import { api } from "@/lib/api-client";
import { useApiData } from "@/hooks/use-api-data";
import { cn } from "@/lib/utils";
import type { TrainerPublicOut } from "@/lib/types";

function getInitials(first: string, last?: string | null): string {
  return `${first[0] ?? ""}${last?.[0] ?? ""}`.toUpperCase();
}

export default function TrainersPage() {
  useAuth();

  const { data: trainers, loading } = useApiData<TrainerPublicOut[]>(
    () => api.get("/trainers"),
    []
  );

  return (
    <div className="mx-auto max-w-5xl p-4 md:p-6 flex flex-col gap-6">
      <h1 className="text-lg font-semibold">Тренеры</h1>

      {loading ? (
        <SkeletonGrid count={6} />
      ) : !trainers?.length ? (
        <EmptyState
          icon={Users}
          title="Нет тренеров"
          description="Тренеры клуба появятся здесь"
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {trainers.map((trainer) => (
            <Link key={trainer.id} href={`/trainers/${trainer.id}`}>
              <Card className="h-full transition-colors hover:border-primary/50 cursor-pointer">
                <CardContent className="flex flex-col items-center gap-3 p-5 text-center">
                  <Avatar className="size-20">
                    {trainer.photo_url && (
                      <AvatarImage src={trainer.photo_url} alt={trainer.first_name} />
                    )}
                    <AvatarFallback className="text-lg">
                      {getInitials(trainer.first_name, trainer.last_name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex flex-col gap-1">
                    <h3 className="text-sm font-medium">
                      {trainer.first_name} {trainer.last_name}
                    </h3>
                    {trainer.bio && (
                      <p className="text-xs text-muted-foreground line-clamp-2">
                        {trainer.bio}
                      </p>
                    )}
                  </div>
                  {trainer.specializations?.length ? (
                    <div className="flex flex-wrap justify-center gap-1">
                      {trainer.specializations.map((spec) => (
                        <Badge key={spec} variant="secondary" className="text-xs">
                          {spec}
                        </Badge>
                      ))}
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
