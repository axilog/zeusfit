"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { getErrorMessage } from "@/lib/error-messages";
import { handlePhoneInput, normalizePhone } from "@/lib/phone";

interface AuthModalProps {
  mode: "login" | "register" | null;
  onClose: () => void;
}

export function AuthModal({ mode, onClose }: AuthModalProps) {
  const router = useRouter();
  const [tab, setTab] = useState<"login" | "register">("login");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Reset tab when modal opens with different mode
  useEffect(() => {
    if (mode) {
      setTab(mode);
    }
  }, [mode]);

  // Login form
  const [loginPhone, setLoginPhone] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // Register form
  const [regPhone, setRegPhone] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirmPassword, setRegConfirmPassword] = useState("");
  const [regFirstName, setRegFirstName] = useState("");
  const [regLastName, setRegLastName] = useState("");
  const [regGender, setRegGender] = useState<"male" | "female">("male");
  const [regDob, setRegDob] = useState("");

  const open = mode !== null;

  const handleOpenChange = (v: boolean) => {
    if (!v) {
      onClose();
      setError("");
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const phoneE164 = normalizePhone(loginPhone);
    if (!phoneE164) {
      setError("Введите корректный номер телефона");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: phoneE164, password: loginPassword }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error_code || data.error || "INVALID_CREDENTIALS");
      }

      // Очищаем старые данные предыдущего аккаунта
      localStorage.removeItem("user_firstName");
      localStorage.removeItem("user_lastName");

      localStorage.setItem("access_token", data.access_token);
      localStorage.setItem("refresh_token", data.refresh_token);
      localStorage.setItem("user_id", data.user_id);
      localStorage.setItem("user_role", data.role);

      // Загружаем профиль для актуального имени
      try {
        const profileRes = await fetch("/api/users/me", {
          headers: { Authorization: `Bearer ${data.access_token}` },
        });
        if (profileRes.ok) {
          const profile = await profileRes.json();
          if (profile.first_name) localStorage.setItem("user_firstName", profile.first_name);
          if (profile.last_name) localStorage.setItem("user_lastName", profile.last_name);
        }
      } catch {
        // имя подтянется из /users/me на странице
      }

      onClose();
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      const code = err instanceof Error ? err.message : "INVALID_CREDENTIALS";
      setError(getErrorMessage(code));
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (regPassword !== regConfirmPassword) {
      setError("Пароли не совпадают");
      return;
    }

    const phoneE164 = normalizePhone(regPhone);
    if (!phoneE164) {
      setError("Введите корректный номер телефона");
      return;
    }

    setLoading(true);

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: phoneE164,
          password: regPassword,
          first_name: regFirstName,
          last_name: regLastName,
          gender: regGender,
          date_of_birth: regDob,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error_code || data.error || "REGISTER_FAILED");
      }

      // Auto-login
      const loginRes = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: phoneE164, password: regPassword }),
      });

      const loginData = await loginRes.json();
      if (!loginRes.ok) {
        throw new Error("LOGIN_AFTER_REGISTER_FAILED");
      }

      // Очищаем старые данные предыдущего аккаунта
      localStorage.removeItem("user_firstName");
      localStorage.removeItem("user_lastName");

      localStorage.setItem("access_token", loginData.access_token);
      localStorage.setItem("refresh_token", loginData.refresh_token);
      localStorage.setItem("user_id", loginData.user_id);
      localStorage.setItem("user_role", loginData.role);

      // Имя/фамилия известны из формы регистрации
      if (regFirstName) localStorage.setItem("user_firstName", regFirstName);
      if (regLastName) localStorage.setItem("user_lastName", regLastName);

      onClose();
      router.push("/membership/plans");
      router.refresh();
    } catch (err) {
      const code = err instanceof Error ? err.message : "REGISTER_FAILED";
      setError(getErrorMessage(code));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[420px]">
        <DialogHeader>
          <DialogTitle className="text-xl">ZeusFit</DialogTitle>
          <DialogDescription>
            {tab === "login"
              ? "Войдите в свой аккаунт"
              : "Создайте аккаунт для начала тренировок"}
          </DialogDescription>
        </DialogHeader>

        <Tabs
          value={tab}
          onValueChange={(v) => {
            setTab(v as "login" | "register");
            setError("");
          }}
        >
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="login">Войти</TabsTrigger>
            <TabsTrigger value="register">Регистрация</TabsTrigger>
          </TabsList>

          {/* ─── Login ─── */}
          <TabsContent value="login" className="mt-4">
            <form onSubmit={handleLogin} className="flex flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="login-phone" className="text-xs">
                  Телефон
                </Label>
                <Input
                  id="login-phone"
                  type="tel"
                  inputMode="tel"
                  value={loginPhone}
                  onChange={(e) => setLoginPhone(handlePhoneInput(e.target.value, loginPhone))}
                  placeholder="+7 (900) 123-45-67"
                  required
                  disabled={loading}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="login-password" className="text-xs">
                  Пароль
                </Label>
                <div className="relative">
                  <Input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    required
                    disabled={loading}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 size-7 flex items-center justify-center text-muted-foreground hover:text-foreground"
                    tabIndex={-1}
                  >
                    {showPassword ? (
                      <EyeOff className="size-4" />
                    ) : (
                      <Eye className="size-4" />
                    )}
                  </button>
                </div>
              </div>

              {error && (
                <p className="text-sm text-destructive bg-destructive-subtle px-3 py-2 rounded-md">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 bg-primary text-primary-foreground rounded-md font-medium hover:bg-primary/90 disabled:opacity-50 transition-all active:scale-[0.98]"
              >
                {loading ? (
                  <Loader2 className="size-4 mx-auto animate-spin" />
                ) : (
                  "Войти"
                )}
              </button>
            </form>
          </TabsContent>

          {/* ─── Register ─── */}
          <TabsContent value="register" className="mt-4">
            <form onSubmit={handleRegister} className="flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="reg-firstName" className="text-xs">
                    Имя
                  </Label>
                  <Input
                    id="reg-firstName"
                    value={regFirstName}
                    onChange={(e) => setRegFirstName(e.target.value)}
                    required
                    disabled={loading}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="reg-lastName" className="text-xs">
                    Фамилия
                  </Label>
                  <Input
                    id="reg-lastName"
                    value={regLastName}
                    onChange={(e) => setRegLastName(e.target.value)}
                    required
                    disabled={loading}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="reg-phone" className="text-xs">
                  Телефон
                </Label>
                <Input
                  id="reg-phone"
                  type="tel"
                  inputMode="tel"
                  value={regPhone}
                  onChange={(e) => setRegPhone(handlePhoneInput(e.target.value, regPhone))}
                  placeholder="+7 (900) 123-45-67"
                  required
                  disabled={loading}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="reg-password" className="text-xs">
                  Пароль
                </Label>
                <div className="relative">
                  <Input
                    id="reg-password"
                    type={showPassword ? "text" : "password"}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    required
                    disabled={loading}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 size-7 flex items-center justify-center text-muted-foreground hover:text-foreground"
                    tabIndex={-1}
                  >
                    {showPassword ? (
                      <EyeOff className="size-4" />
                    ) : (
                      <Eye className="size-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="reg-confirm" className="text-xs">
                  Подтверждение пароля
                </Label>
                <div className="relative">
                  <Input
                    id="reg-confirm"
                    type={showConfirmPassword ? "text" : "password"}
                    value={regConfirmPassword}
                    onChange={(e) => setRegConfirmPassword(e.target.value)}
                    required
                    disabled={loading}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 size-7 flex items-center justify-center text-muted-foreground hover:text-foreground"
                    tabIndex={-1}
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="size-4" />
                    ) : (
                      <Eye className="size-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="reg-gender" className="text-xs">
                    Пол
                  </Label>
                  <select
                    id="reg-gender"
                    value={regGender}
                    onChange={(e) =>
                      setRegGender(e.target.value as "male" | "female")
                    }
                    required
                    disabled={loading}
                    className="h-9 px-3 rounded-md border border-input bg-background text-sm"
                  >
                    <option value="male">Мужской</option>
                    <option value="female">Женский</option>
                  </select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="reg-dob" className="text-xs">
                    Дата рождения
                  </Label>
                  <Input
                    id="reg-dob"
                    type="date"
                    value={regDob}
                    onChange={(e) => setRegDob(e.target.value)}
                    required
                    disabled={loading}
                  />
                </div>
              </div>

              {error && (
                <p className="text-sm text-destructive bg-destructive-subtle px-3 py-2 rounded-md">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 bg-landing-accent text-landing-accent-foreground rounded-md font-medium hover:opacity-90 disabled:opacity-50 transition-all active:scale-[0.98]"
              >
                {loading ? (
                  <Loader2 className="size-4 mx-auto animate-spin" />
                ) : (
                  "Зарегистрироваться"
                )}
              </button>
            </form>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
