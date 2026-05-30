"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { getErrorMessage } from "@/lib/error-messages";
import { handlePhoneInput, normalizePhone } from "@/lib/phone";

export default function RegisterPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [form, setForm] = useState({
    phone: "",
    password: "",
    first_name: "",
    last_name: "",
    gender: "male" as "male" | "female",
    date_of_birth: "",
    email: "",
    referral_code: "",
  });

  useEffect(() => {
    if (localStorage.getItem("access_token")) {
      router.replace("/dashboard");
    }
  }, [router]);

  const update = (field: string, value: string) =>
    setForm((f) => ({ ...f, [field]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const phoneE164 = normalizePhone(form.phone);
    if (!phoneE164) {
      setError("Введите корректный номер телефона");
      setLoading(false);
      return;
    }

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          phone: phoneE164,
          email: form.email || null,
          referral_code: form.referral_code || null,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error_code || data.detail || "VALIDATION_ERROR");
      }

      // Авто-логин после регистрации
      const loginRes = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: phoneE164, password: form.password }),
      });

      const loginData = await loginRes.json();

      if (!loginRes.ok) {
        // Регистрация прошла, но логин не удался — редирект на логин
        router.replace("/login");
        return;
      }

      localStorage.setItem("access_token", loginData.access_token);
      localStorage.setItem("refresh_token", loginData.refresh_token);
      localStorage.setItem("user_id", loginData.user_id);
      localStorage.setItem("user_role", loginData.role);
      localStorage.setItem("user_firstName", form.first_name);
      localStorage.setItem("user_lastName", form.last_name);
      localStorage.setItem("welcome_shown", "false");

      router.replace("/dashboard");
    } catch (err) {
      const code = err instanceof Error ? err.message : "VALIDATION_ERROR";
      setError(getErrorMessage(code));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4 py-8">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-6">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground mb-1">
            ZeusFit
          </h1>
          <p className="text-xs text-muted-foreground">
            Создайте аккаунт
          </p>
        </div>

        <div className="bg-card border border-border rounded-lg p-6">
          <form onSubmit={handleSubmit} className="space-y-3">
            {/* Name row */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-1.5">
                  Имя
                </label>
                <input
                  type="text"
                  value={form.first_name}
                  onChange={(e) => update("first_name", e.target.value)}
                  className="w-full h-10 px-3 rounded-md border border-input bg-background text-[13px] focus:outline-none focus:ring-2 focus:ring-ring transition-shadow"
                  required
                  disabled={loading}
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-1.5">
                  Фамилия
                </label>
                <input
                  type="text"
                  value={form.last_name}
                  onChange={(e) => update("last_name", e.target.value)}
                  className="w-full h-10 px-3 rounded-md border border-input bg-background text-[13px] focus:outline-none focus:ring-2 focus:ring-ring transition-shadow"
                  required
                  disabled={loading}
                />
              </div>
            </div>

            {/* Phone */}
            <div>
              <label className="block text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-1.5">
                Телефон
              </label>
              <input
                type="tel"
                inputMode="tel"
                value={form.phone}
                onChange={(e) => update("phone", handlePhoneInput(e.target.value, form.phone))}
                placeholder="+7 (900) 123-45-67"
                className="w-full h-10 px-3 rounded-md border border-input bg-background text-base md:text-[13px] placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring transition-shadow"
                required
                disabled={loading}
              />
            </div>

            {/* Password */}
            <div>
              <label className="block text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-1.5">
                Пароль
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={form.password}
                  onChange={(e) => update("password", e.target.value)}
                  placeholder="Минимум 6 символов"
                  minLength={6}
                  className="w-full h-10 px-3 pr-10 rounded-md border border-input bg-background text-[13px] placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring transition-shadow"
                  required
                  disabled={loading}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 size-7 flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>

            {/* Gender + DOB row */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-1.5">
                  Пол
                </label>
                <select
                  value={form.gender}
                  onChange={(e) => update("gender", e.target.value)}
                  className="w-full h-10 px-3 rounded-md border border-input bg-background text-[13px] focus:outline-none focus:ring-2 focus:ring-ring transition-shadow"
                  disabled={loading}
                >
                  <option value="male">Мужской</option>
                  <option value="female">Женский</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-1.5">
                  Дата рождения
                </label>
                <input
                  type="date"
                  value={form.date_of_birth}
                  onChange={(e) => update("date_of_birth", e.target.value)}
                  className="w-full h-10 px-3 rounded-md border border-input bg-background text-[13px] focus:outline-none focus:ring-2 focus:ring-ring transition-shadow"
                  required
                  disabled={loading}
                />
              </div>
            </div>

            {/* Email (optional) */}
            <div>
              <label className="block text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-1.5">
                Email <span className="normal-case font-normal">(необязательно)</span>
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => update("email", e.target.value)}
                className="w-full h-10 px-3 rounded-md border border-input bg-background text-[13px] focus:outline-none focus:ring-2 focus:ring-ring transition-shadow"
                disabled={loading}
              />
            </div>

            {/* Referral code (optional) */}
            <div>
              <label className="block text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-1.5">
                Реферальный код <span className="normal-case font-normal">(есть код друга?)</span>
              </label>
              <input
                type="text"
                value={form.referral_code}
                onChange={(e) => update("referral_code", e.target.value)}
                className="w-full h-10 px-3 rounded-md border border-input bg-background text-[13px] font-mono placeholder:font-sans focus:outline-none focus:ring-2 focus:ring-ring transition-shadow"
                disabled={loading}
              />
            </div>

            {/* Error */}
            {error && (
              <div className="text-[13px] text-destructive-subtle-foreground bg-destructive-subtle px-3 py-2 rounded-md">
                {error}
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="w-full h-10 bg-primary text-primary-foreground rounded-md text-[13px] font-medium hover:bg-primary/90 disabled:opacity-50 transition-all active:scale-[0.98]"
            >
              {loading ? (
                <Loader2 className="size-4 mx-auto animate-spin" />
              ) : (
                "Зарегистрироваться"
              )}
            </button>
          </form>
        </div>

        {/* Link to login */}
        <p className="mt-4 text-center text-xs text-muted-foreground">
          Уже есть аккаунт?{" "}
          <Link href="/login" className="text-primary-text hover:underline">
            Войти
          </Link>
        </p>
      </div>
    </div>
  );
}
