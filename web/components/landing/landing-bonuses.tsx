"use client";

import { motion, useInView } from "motion/react";
import { useRef } from "react";
import { Flame, TrendingUp, Users } from "lucide-react";

const bonuses = [
  {
    icon: Flame,
    title: "Серия посещений",
    description:
      "За каждый check-in начисляются бонусы. Если заходишь 10+ дней подряд — множитель x2. Серия не сбрасывается во время заморозки абонемента.",
    value: "x2",
    label: "множитель",
  },
  {
    icon: TrendingUp,
    title: "Бонусы за действия",
    description:
      "Check-in — 25 бонусов, групповое занятие — 50, персональная тренировка — 100. Бонусы можно тратить на оплату абонементов и услуг.",
    value: "25–100",
    label: "за действие",
  },
  {
    icon: Users,
    title: "Реферальная программа",
    description:
      "Пригласи друга — получите по 250 бонусов каждый. Без ограничений по количеству приглашений.",
    value: "250",
    label: "бонусов каждому",
  },
];

function BonusCard({
  bonus,
  index,
}: {
  bonus: (typeof bonuses)[number];
  index: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-50px" });
  const Icon = bonus.icon;

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 30 }}
      animate={isInView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.5, delay: index * 0.12, ease: "easeOut" }}
      className="relative flex flex-col p-6 rounded-xl border border-border/50 bg-card md:bg-card/30 md:backdrop-blur-sm h-full"
    >
      <div className="flex items-start gap-4">
        <div className="flex items-center justify-center size-10 rounded-lg bg-landing-accent/10 text-landing-accent shrink-0">
          <Icon className="size-5" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-base font-semibold text-foreground">
            {bonus.title}
          </h3>
        </div>
      </div>
      <p className="mt-3 text-sm text-muted-foreground leading-relaxed flex-1">
        {bonus.description}
      </p>
      <div className="mt-4 pt-4 border-t border-border/30 flex items-baseline gap-2">
        <span className="text-xl font-bold text-landing-accent tabular-nums">
          {bonus.value}
        </span>
        <span className="text-xs text-muted-foreground">{bonus.label}</span>
      </div>
    </motion.div>
  );
}

export function LandingBonuses() {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-50px" });

  return (
    <section id="bonuses" className="py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <motion.div
          ref={ref}
          initial={{ opacity: 0, y: 20 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.5 }}
          className="text-center mb-12"
        >
          <h2 className="text-2xl sm:text-3xl font-bold text-foreground">
            Бонусная программа
          </h2>
          <p className="mt-3 text-muted-foreground max-w-lg mx-auto">
            Тренируйся регулярно — получай больше. Система вознаграждения за активность
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 items-stretch">
          {bonuses.map((bonus, i) => (
            <BonusCard key={bonus.title} bonus={bonus} index={i} />
          ))}
        </div>
      </div>
    </section>
  );
}
