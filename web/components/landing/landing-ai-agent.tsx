"use client";

import { motion, useInView } from "motion/react";
import { useRef } from "react";
import { MessageSquare, CalendarCheck, Wallet, Zap } from "lucide-react";

const aiFeatures = [
  {
    icon: MessageSquare,
    title: "Задай вопрос в чате",
    description:
      "Спроси о расписании, балансе, абонементе — AI ответит мгновенно. Не нужно искать по разделам.",
  },
  {
    icon: CalendarCheck,
    title: "Запишись на занятие",
    description:
      "Напиши «запиши меня на йогу завтра» — AI сам найдёт занятие и оформит бронирование.",
  },
  {
    icon: Wallet,
    title: "Проверь баланс",
    description:
      "AI покажет остаток абонемента, бонусы и историю посещений — одним сообщением.",
  },
  {
    icon: Zap,
    title: "Поможет выбрать",
    description:
      "Не знаешь какой абонемент? AI подберёт вариант на основе твоих целей и бюджета.",
  },
];

export function LandingAIAgent() {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-50px" });

  return (
    <section className="py-20 sm:py-28 border-t border-border/50">
      <div
        ref={ref}
        className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"
      >
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.5 }}
          className="text-center mb-12"
        >
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-landing-accent/10 text-landing-accent text-xs font-medium mb-4">
            <Zap className="size-3.5" />
            AI
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-foreground">
            Встроенный AI-помощник
          </h2>
          <p className="mt-3 text-muted-foreground max-w-lg mx-auto">
            Не нужно разбираться в интерфейсе — просто напиши или скажи, что тебе нужно
          </p>
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {aiFeatures.map((feature, i) => {
            const Icon = feature.icon;
            return (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 20 }}
                animate={isInView ? { opacity: 1, y: 0 } : {}}
                transition={{ duration: 0.4, delay: i * 0.1 }}
                className="p-5 rounded-xl border border-border/50 bg-card md:bg-card/30 md:backdrop-blur-sm"
              >
                <div className="flex items-center gap-3 mb-3">
                  <div className="flex items-center justify-center size-9 rounded-lg bg-landing-accent/10 text-landing-accent">
                    <Icon className="size-4" />
                  </div>
                  <h3 className="text-sm font-semibold text-foreground">
                    {feature.title}
                  </h3>
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {feature.description}
                </p>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
