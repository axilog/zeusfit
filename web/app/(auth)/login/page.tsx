"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { getErrorMessage } from "@/lib/error-messages";
import { handlePhoneInput, normalizePhone } from "@/lib/phone";

export default function LoginPage() {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Если уже авторизован — редирект
  useEffect(() => {
    if (localStorage.getItem("access_token")) {
      router.replace("/dashboard");
    }
  }, [router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const phoneE164 = normalizePhone(phone);
    if (!phoneE164) {
      setError("Введите корректный номер телефона");
      setLoading(false);
      return;
    }

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: phoneE164, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error_code || data.error || "INVALID_CREDENTIALS");
      }

      // Очищаем старые данные
      localStorage.removeItem("user_firstName");
      localStorage.removeItem("user_lastName");

      localStorage.setItem("access_token", data.access_token);
      localStorage.setItem("refresh_token", data.refresh_token);
      localStorage.setItem("user_id", data.user_id);
      localStorage.setItem("user_role", data.role);

      // Загружаем профиль
      try {
        const profileRes = await fetch("/api/users/me", {
          headers: { Authorization: `Bearer ${data.access_token}` },
        });
        if (profileRes.ok) {
          const profile = await profileRes.json();
          if (profile.first_name) localStorage.setItem("user_firstName", profile.first_name);
          if (profile.last_name) localStorage.setItem("user_lastName", profile.last_name);
        }
      } catch (err) {
        console.error("Не удалось загрузить профиль:", err);
      }

      router.replace("/dashboard");
    } catch (err) {
      const code = err instanceof Error ? err.message : "INVALID_CREDENTIALS";
      setError(getErrorMessage(code));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm">
        {/* Logo */}
        <div className="text-center mb-8">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground mb-1">
            ZeusFit
          </h1>
          <p className="text-xs text-muted-foreground">
            Войдите в систему управления клубом
          </p>
        </div>

        <div className="bg-card border border-border rounded-lg p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Phone */}
            <div>
              <label className="block text-[11px] font-medium uppercase tracking-wider text-muted-foreground mb-1.5">
                Телефон
              </label>
              <input
                type="tel"
                inputMode="tel"
                value={phone}
                onChange={(e) => setPhone(handlePhoneInput(e.target.value, phone))}
                placeholder="+7 (900) 123-45-67"
                autoFocus
                className="w-full h-10 px-3 rounded-md border border-input bg-background text-[13px] placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring transition-shadow"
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
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full h-10 px-3 pr-10 rounded-md border border-input bg-background text-[13px] focus:outline-none focus:ring-2 focus:ring-ring transition-shadow"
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
                "Войти"
              )}
            </button>
          </form>
        </div>

        {/* Links */}
        <div className="mt-4 text-center space-y-2">
          <p className="text-xs text-muted-foreground">
            Нет аккаунта?{" "}
            <Link href="/register" className="text-primary-text hover:underline">
              Зарегистрируйтесь
            </Link>
          </p>
          <p className="text-[11px] text-muted-foreground">
            Забыли пароль? Обратитесь к администратору клуба
          </p>
        </div>
      </div>
    </div>
  );
}
