"use client";

import { useState, useEffect, useRef } from "react";
import { motion, useInView } from "motion/react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { getTrainers, type Trainer } from "@/lib/landing-api";
import { Skeleton } from "@/components/ui/skeleton";

export function LandingTrainers() {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-50px" });

  const [trainers, setTrainers] = useState<Trainer[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getTrainers()
      .then(setTrainers)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  return (
    <section id="trainers" className="py-20 sm:py-28">
      <motion.div
        ref={ref}
        initial={{ opacity: 0, y: 20 }}
        animate={isInView ? { opacity: 1, y: 0 } : {}}
        transition={{ duration: 0.5 }}
        className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"
      >
        <div className="text-center mb-12">
          <h2 className="text-2xl sm:text-3xl font-bold text-foreground">
            Тренеры
          </h2>
          <p className="mt-3 text-muted-foreground max-w-lg mx-auto">
            Профессионалы, которые помогут достичь твоих целей
          </p>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 3 }, (_, i) => (
              <Skeleton key={i} className="h-48 w-full rounded-xl" />
            ))}
          </div>
        ) : trainers.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            Информация о тренерах скоро появится
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {trainers.map((trainer, i) => (
              <motion.div
                key={trainer.id}
                initial={{ opacity: 0, y: 20 }}
                animate={isInView ? { opacity: 1, y: 0 } : {}}
                transition={{ duration: 0.4, delay: i * 0.1 }}
              >
                <Card className="h-full border-border/50 bg-card/30">
                  <CardHeader className="pb-3">
                    <div className="flex items-center gap-3">
                      <Avatar className="size-12">
                        <AvatarImage src={trainer.photo_url ?? undefined} />
                        <AvatarFallback>
                          {trainer.first_name[0]}
                          {trainer.last_name[0]}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <CardTitle className="text-base">
                          {trainer.first_name} {trainer.last_name}
                        </CardTitle>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {trainer.bio && (
                      <CardDescription className="line-clamp-3">
                        {trainer.bio}
                      </CardDescription>
                    )}
                    {trainer.specializations &&
                      trainer.specializations.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {trainer.specializations.map((s) => (
                            <Badge
                              key={s}
                              variant="secondary"
                              className="text-xs"
                            >
                              {s}
                            </Badge>
                          ))}
                        </div>
                      )}
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        )}
      </motion.div>
    </section>
  );
}
