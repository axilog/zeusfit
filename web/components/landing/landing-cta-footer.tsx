"use client";

import { motion, useInView } from "motion/react";
import { useRef } from "react";

export function LandingCTAFooter() {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-50px" });

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const scrollToBuilder = () => {
    document.querySelector("#builder")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <section ref={ref} className="py-20 sm:py-28 border-t border-border/50">
      <motion.div
        ref={ref}
        initial={{ opacity: 0, y: 20 }}
        animate={isInView ? { opacity: 1, y: 0 } : {}}
        transition={{ duration: 0.5 }}
        className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 text-center"
      >
        <h2 className="text-2xl sm:text-3xl font-bold text-foreground">
          Готов начать?
        </h2>
        <p className="mt-3 text-muted-foreground max-w-md mx-auto">
          Собери свой абонемент и начни тренироваться уже сегодня
        </p>

        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            onClick={scrollToBuilder}
            className="w-full sm:w-auto px-8 py-3 bg-landing-accent text-landing-accent-foreground rounded-lg font-semibold text-base hover:opacity-90 transition-opacity shadow-lg shadow-landing-accent/20"
          >
            Собрать абонемент
          </button>
          <button
            onClick={scrollToTop}
            className="w-full sm:w-auto px-6 py-3 border border-border rounded-lg text-sm font-medium text-muted-foreground hover:text-foreground hover:border-foreground/20 transition-colors"
          >
            Наверх
          </button>
        </div>

        <div className="mt-16 pt-8 border-t border-border/30 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted-foreground">
          <span>© {new Date().getFullYear()} ZeusFit</span>
          <span>Информационная система фитнес-клуба</span>
        </div>
      </motion.div>
    </section>
  );
}
