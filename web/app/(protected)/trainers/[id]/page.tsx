"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Calendar, ChevronDown, Users } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { SkeletonCard } from "@/components/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/components/auth-guard";
import { api } from "@/lib/api-client";
import { useApiData } from "@/hooks/use-api-data";
import { formatDateShort, formatTime } from "@/lib/format";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import type { TrainerPublicOut, ClassOut, PaginatedResponse } from "@/lib/types";

function getInitials(first: string, last?: string | null): string {
  return `${first[0] ?? ""}${last?.[0] ?? ""}`.toUpperCase();
}

export default function TrainerProfilePage() {
  useAuth();
  const params = useParams();
  const router = useRouter();
  const trainerId = params.id as string;

  const [bioExpanded, setBioExpanded] = useState(false);

  const { data: trainer, loading: trainerLoading, error: trainerError } =
    useApiData<TrainerPublicOut>(
      () => api.get(`/trainers/${trainerId}`),
      [trainerId]
    );

  const nowIso = new Date().toISOString();
  const { data: scheduleData, loading: scheduleLoading } = useApiData<PaginatedResponse<ClassOut>>(
    () => api.get(`/classes?trainer_id=${trainerId}&date_from=${encodeURIComponent(nowIso)}&per_page=10&page=1`),
    [trainerId]
  );
  const schedule = scheduleData?.items ?? [];

  useEffect(() => {
    if (trainerError === "NOT_FOUND") {
      toast.error("Тренер не найден");
      router.push("/trainers");
    }
  }, [trainerError, router]);

  if (trainerLoading) {
    return (
      <div className="mx-auto max-w-4xl p-4 md:p-6 flex flex-col gap-6">
        <div className="flex items-center gap-4">
          <Skeleton className="size-20 rounded-full" />
          <div className="flex flex-col gap-2">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  if (!trainer) return null;

  const classes = [...schedule]
    .sort((a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime())
    .slice(0, 10);

  return (
    <div className="mx-auto max-w-4xl p-4 md:p-6 flex flex-col gap-6">
      {/* Back */}
      <Button variant="ghost" size="sm" asChild className="w-fit -ml-2">
        <Link href="/trainers">
          <ArrowLeft data-icon="inline-start" />
          Тренеры
        </Link>
      </Button>

      {/* Profile + Schedule grid */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Profile (left) */}
        <div className="lg:col-span-2 flex flex-col gap-4 lg:sticky lg:top-20 lg:self-start">
          <div className="flex items-center gap-4 md:flex-col md:items-center md:text-center">
            <Avatar className="size-20 md:size-32">
              {trainer.photo_url && (
                <AvatarImage src={trainer.photo_url} alt={trainer.first_name} />
              )}
              <AvatarFallback className="text-xl md:text-3xl">
                {getInitials(trainer.first_name, trainer.last_name)}
              </AvatarFallback>
            </Avatar>
            <div className="flex flex-col gap-1">
              <h1 className="text-xl font-semibold">
                {trainer.first_name} {trainer.last_name}
              </h1>
              {trainer.specializations?.length ? (
                <div className="flex flex-wrap gap-1 md:justify-center">
                  {trainer.specializations.map((spec) => (
                    <Badge key={spec} variant="secondary" className="text-xs">
                      {spec}
                    </Badge>
                  ))}
                </div>
              ) : null}
            </div>
          </div>

          {trainer.bio && (
            <div className="flex flex-col gap-1">
              <p
                className={cn(
                  "text-sm text-muted-foreground",
                  !bioExpanded && "line-clamp-3"
                )}
              >
                {trainer.bio}
              </p>
              {trainer.bio.length > 150 && (
                <button
                  onClick={() => setBioExpanded(!bioExpanded)}
                  className="text-xs text-primary hover:underline text-left"
                >
                  {bioExpanded ? "Свернуть" : "Показать полностью"}
                </button>
              )}
            </div>
          )}

          <Button asChild className="w-full lg:mt-2">
            <Link href={`/training?trainer_id=${trainer.id}`}>
              <Calendar data-icon="inline-start" />
              Записаться на ПТ
            </Link>
          </Button>
        </div>

        {/* Schedule (right) */}
        <div className="lg:col-span-3 flex flex-col gap-3">
          <h2 className="text-sm font-medium text-muted-foreground">
            Ближайшие занятия
          </h2>
          {scheduleLoading ? (
            <div className="flex flex-col gap-2">
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : !classes.length ? (
            <p className="text-sm text-muted-foreground py-8 text-center">
              У тренера нет запланированных занятий
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {classes.map((cls) => (
                <Link key={cls.id} href={`/schedule/${cls.id}`}>
                  <Card className="transition-colors hover:border-primary/50 cursor-pointer">
                    <CardContent className="flex items-center justify-between py-3 px-4">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-sm font-medium">
                          {cls.class_type_name ?? "Занятие"}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {formatDateShort(cls.start_time)}, {formatTime(cls.start_time)}–{formatTime(cls.end_time)}
                        </span>
                        {cls.location && (
                          <span className="text-xs text-muted-foreground">{cls.location}</span>
                        )}
                      </div>
                      <Badge variant="outline" className="text-xs tabular-nums">
                        <Users className="size-3 mr-1" />
                        {cls.booked_count}/{cls.capacity}
                      </Badge>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
