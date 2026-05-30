"use client";

import { motion, useScroll, useTransform, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { ArrowDown } from "lucide-react";

export function LandingHero() {
  const containerRef = useRef<HTMLDivElement>(null);
  const prefersReduced = useReducedMotion();
  const [isMobile, setIsMobile] = useState(false);

  // Entrance-анимацию запускаем ТОЛЬКО после гидрации: эффект выполняется уже
  // после коммита и первой отрисовки, поэтому к моменту старта анимации главный
  // поток свободен (как у плавных секций ниже, что стартуют по скроллу).
  // Иначе на холодном первом заходе первые кадры крадёт гидрация → рывок.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(id);
  }, []);

  // На мобильных GPU анимация больших blur-слоёв фатально тормозит,
  // поэтому амбиентные блобы делаем статичными (без параллакса и infinite-анимации).
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 768px)");
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  // До гидрации держим контент на opacity:0, после — проигрываем CSS-анимацию.
  const entrance = ready ? "landing-fade-up" : "opacity-0";

  const animateBlobs = !prefersReduced && !isMobile;

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end start"],
  });

  const y1 = useTransform(scrollYProgress, [0, 1], [0, -150]);
  const y2 = useTransform(scrollYProgress, [0, 1], [0, -80]);
  const y3 = useTransform(scrollYProgress, [0, 1], [0, -200]);

  const scrollToBuilder = () => {
    document.querySelector("#builder")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <section
      ref={containerRef}
      className="relative min-h-screen flex items-center justify-center overflow-hidden pt-14"
    >
      {/* Ambient blobs — анимация и параллакс только на десктопе (на мобиле слишком дорого для GPU) */}
      <motion.div
        className="absolute top-1/4 left-1/4 size-72 rounded-full bg-landing-accent/20 blur-[80px] md:blur-[120px]"
        style={animateBlobs ? { y: y1 } : undefined}
        animate={animateBlobs ? { x: [0, 30, -20, 0], y: [0, -20, 15, 0] } : undefined}
        transition={animateBlobs ? { duration: 20, repeat: Infinity, ease: "linear" } : undefined}
      />
      <motion.div
        className="absolute bottom-1/4 right-1/4 size-96 rounded-full bg-lime-500/10 blur-[90px] md:blur-[140px]"
        style={animateBlobs ? { y: y2 } : undefined}
        animate={animateBlobs ? { x: [0, -25, 35, 0], y: [0, 30, -10, 0] } : undefined}
        transition={animateBlobs ? { duration: 25, repeat: Infinity, ease: "linear" } : undefined}
      />
      <motion.div
        className="absolute top-1/2 left-1/2 size-64 rounded-full bg-emerald-500/10 blur-[70px] md:blur-[100px]"
        style={animateBlobs ? { y: y3 } : undefined}
        animate={animateBlobs ? { x: [0, 20, -30, 0], y: [0, -15, 25, 0] } : undefined}
        transition={animateBlobs ? { duration: 18, repeat: Infinity, ease: "linear" } : undefined}
      />

      {/* Content — entrance на чистом CSS (.landing-fade-up в globals.css),
          запуск отложен до после гидрации через флаг ready */}
      <div className="relative z-10 max-w-3xl mx-auto px-4 text-center">
        <div className={entrance}>
          <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-bold tracking-tight text-foreground leading-[1.1]">
            Тренировки —{" "}
            <span className="text-landing-accent">по твоим правилам</span>
          </h1>
        </div>

        <p
          className={`${entrance} mt-6 text-base sm:text-lg text-muted-foreground max-w-xl mx-auto leading-relaxed`}
          style={{ animationDelay: "0.12s" }}
        >
          Собери абонемент из нужных параметров, записывайся на занятия,
          получай бонусы за каждое посещение. Всё в одном месте.
        </p>

        <div
          className={`${entrance} mt-8 flex flex-col sm:flex-row items-center justify-center gap-3`}
          style={{ animationDelay: "0.24s" }}
        >
          <button
            onClick={scrollToBuilder}
            className="w-full sm:w-auto px-6 py-3 bg-landing-accent text-landing-accent-foreground rounded-lg font-semibold text-base hover:opacity-90 transition-opacity shadow-lg shadow-landing-accent/20"
          >
            Собрать абонемент
          </button>
          <a
            href="#how-it-works"
            className="w-full sm:w-auto px-6 py-3 border border-border rounded-lg text-sm font-medium text-muted-foreground hover:text-foreground hover:border-foreground/20 transition-colors"
          >
            Как это работает
          </a>
        </div>
      </div>

      {/* Scroll indicator */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1, duration: 0.5 }}
        className="absolute bottom-8 left-1/2 -translate-x-1/2"
      >
        <motion.div
          animate={{ y: [0, 6, 0] }}
          transition={{ duration: 2, repeat: Infinity }}
        >
          <ArrowDown className="size-5 text-muted-foreground" />
        </motion.div>
      </motion.div>
    </section>
  );
}
