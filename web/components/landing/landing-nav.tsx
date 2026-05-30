"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { motion, useScroll } from "motion/react";
import { Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";

export function LandingNav() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { scrollY } = useScroll();

  useEffect(() => {
    const unsub = scrollY.on("change", (v) => setScrolled(v > 20));
    return () => unsub();
  }, [scrollY]);

  const navLinks = [
    { href: "#how-it-works", label: "Как это работает" },
    { href: "#builder", label: "Конструктор" },
    { href: "#trainers", label: "Тренеры" },
    { href: "#bonuses", label: "Бонусы" },
    { href: "#faq", label: "FAQ" },
  ];

  const pillBase =
    "transition-all duration-500 ease-in-out rounded-full px-4 flex items-center h-10";

  const pillScrolled =
    "bg-landing-accent/20 backdrop-blur-[2px] border border-landing-accent/20";

  const pillIdle = "bg-transparent backdrop-blur-none border border-transparent";

  return (
    <>
      <nav className="fixed top-0 left-0 right-0 z-50">
        <div className="mx-auto h-16 px-4 sm:px-6 lg:px-8 max-w-7xl">
          
          {/* Desktop версия с абсолютным позиционированием */}
          <div className="hidden lg:flex items-center justify-center h-full relative">
            
            {/* ── Лого (абсолютно слева) ── */}
            <div className="absolute left-0">
              <div className={cn(pillBase, scrolled ? pillScrolled : pillIdle)}>
                <Link href="/" className="flex items-center gap-2">
                  <span className="text-lg font-bold tracking-tight whitespace-nowrap">
                    Zeus<span className="text-landing-accent">Fit</span>
                  </span>
                </Link>
              </div>
            </div>

            {/* ── Навигация (центр) ── */}
            <div className={cn(pillBase, "gap-6", scrolled ? pillScrolled : pillIdle)}>
              {navLinks.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  className="text-sm text-muted-foreground hover:text-foreground transition-colors whitespace-nowrap"
                >
                  {l.label}
                </Link>
              ))}
            </div>

            {/* ── Кнопки авторизации (абсолютно справа) ── */}
            <div className="absolute right-0">
              <div className={cn(pillBase, "gap-2 px-[3px]", scrolled ? pillScrolled : pillIdle)}>
                <Link
                  href="/login"
                  className="px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors rounded-full whitespace-nowrap"
                >
                  Войти
                </Link>
                <Link
                  href="/register"
                  className="px-3 py-1.5 text-sm bg-landing-accent text-landing-accent-foreground rounded-full font-medium hover:opacity-90 transition-opacity whitespace-nowrap"
                >
                  Регистрация
                </Link>
              </div>
            </div>
          </div>

          {/* Tablet версия (md-lg) - компактная */}
          <div className="hidden md:flex lg:hidden items-center justify-between h-full gap-2">
            
            {/* Лого */}
            <div className={cn(pillBase, "px-3", scrolled ? pillScrolled : pillIdle)}>
              <Link href="/" className="flex items-center gap-2">
                <span className="text-base font-bold tracking-tight whitespace-nowrap">
                  Zeus<span className="text-landing-accent">Fit</span>
                </span>
              </Link>
            </div>

            {/* Компактная навигация */}
            <div className={cn(pillBase, "gap-3", scrolled ? pillScrolled : pillIdle)}>
              {navLinks.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  className="text-xs text-muted-foreground hover:text-foreground transition-colors whitespace-nowrap"
                >
                  {l.label}
                </Link>
              ))}
            </div>

            {/* Компактные кнопки */}
            <div className={cn(pillBase, "gap-1 px-[3px]", scrolled ? pillScrolled : pillIdle)}>
              <Link
                href="/login"
                className="px-2 py-1 text-xs text-muted-foreground hover:text-foreground transition-colors rounded-full whitespace-nowrap"
              >
                Войти
              </Link>
              <Link
                href="/register"
                className="px-2 py-1 text-xs bg-landing-accent text-landing-accent-foreground rounded-full font-medium hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                Регистрация
              </Link>
            </div>
          </div>

          {/* Мобильная версия */}
          <div className="md:hidden flex items-center justify-between h-full gap-4">
            <div className={cn(pillBase, scrolled ? pillScrolled : pillIdle)}>
              <Link href="/" className="flex items-center gap-2">
                <span className="text-lg font-bold tracking-tight whitespace-nowrap">
                  Zeus<span className="text-landing-accent">Fit</span>
                </span>
              </Link>
            </div>

            <div className={cn(pillBase, scrolled ? pillScrolled : pillIdle)}>
              <button
                className="p-1 text-muted-foreground"
                onClick={() => setMobileOpen(!mobileOpen)}
                aria-label="Меню"
              >
                {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Мобильное меню */}
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="md:hidden mx-4 mt-1 rounded-3xl bg-landing-accent/10 backdrop-blur-xl border border-landing-accent/20"
          >
            <div className="px-6 py-4 flex flex-col gap-3">
              {navLinks.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  className="text-sm text-muted-foreground hover:text-foreground transition-colors py-1"
                  onClick={() => setMobileOpen(false)}
                >
                  {l.label}
                </Link>
              ))}
              <div className="flex gap-2 pt-2 border-t border-landing-accent/20">
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 py-2 text-sm text-center text-muted-foreground hover:text-foreground border border-border rounded-full"
                >
                  Войти
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMobileOpen(false)}
                  className="flex-1 py-2 text-sm text-center bg-landing-accent text-landing-accent-foreground rounded-full font-medium"
                >
                  Регистрация
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </nav>
    </>
  );
}