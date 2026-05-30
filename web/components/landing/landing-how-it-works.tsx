"use client";

import { motion } from "motion/react";
import { useInView } from "motion/react";
import { useRef } from "react";
import { UserPlus, CalendarDays, QrCode, Gift } from "lucide-react";

const steps = [
  {
    icon: UserPlus,
    title: "Зарегистрируйся",
    description: "Создай аккаунт за минуту — нужен только телефон и пароль",
  },
  {
    icon: CalendarDays,
    title: "Собери абонемент",
    description: "Выбери уровень, время посещения и срок — цена рассчитается автоматически",
  },
  {
    icon: QrCode,
    title: "Приходи на тренировку",
    description: "Запишись на групповое занятие или персональную тренировку",
  },
  {
    icon: Gift,
    title: "Получай бонусы",
    description: "За каждый check-in и посещение начисляем бонусы. Копи серию — множитель растёт",
  },
];

function StepCard({
  step,
  index,
}: {
  step: (typeof steps)[number];
  index: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-50px" });
  const Icon = step.icon;

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 30 }}
      animate={isInView ? { opacity: 1, y: 0 } : {}}
      transition={{ duration: 0.5, delay: index * 0.12, ease: "easeOut" }}
      className="flex flex-col items-center text-center p-6 rounded-xl border border-border/50 bg-card md:bg-card/50 md:backdrop-blur-sm"
    >
      <div className="flex items-center justify-center size-12 rounded-full bg-landing-accent/10 text-landing-accent mb-4">
        <Icon className="size-5" />
      </div>
      <h3 className="text-base font-semibold text-foreground">{step.title}</h3>
      <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
        {step.description}
      </p>
    </motion.div>
  );
}

export function LandingHowItWorks() {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-50px" });

  return (
    <section id="how-it-works" className="py-20 sm:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <motion.div
          ref={ref}
          initial={{ opacity: 0, y: 20 }}
          animate={isInView ? { opacity: 1, y: 0 } : {}}
          transition={{ duration: 0.5 }}
          className="text-center mb-12"
        >
          <h2 className="text-2xl sm:text-3xl font-bold text-foreground">
            Как это работает
          </h2>
          <p className="mt-3 text-muted-foreground max-w-lg mx-auto">
            Четыре простых шага от регистрации до первых результатов
          </p>
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
          {steps.map((step, i) => (
            <StepCard key={step.title} step={step} index={i} />
          ))}
        </div>
      </div>
    </section>
  );
}
