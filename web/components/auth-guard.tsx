"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import { clearChatsCache } from "@/lib/chat-store";
import type { UserRole } from "@/lib/types";

interface AuthState {
  isAuthenticated: boolean;
  loading: boolean;
  userId: string | null;
  role: UserRole | null;
  firstName: string | null;
  lastName: string | null;
}

export function useAuth(): AuthState & { logout: () => void } {
  const router = useRouter();
  const [state, setState] = useState<AuthState>({
    isAuthenticated: false,
    loading: true,
    userId: null,
    role: null,
    firstName: null,
    lastName: null,
  });

  useEffect(() => {
    const token = localStorage.getItem("access_token");
    if (!token) {
      setState((s) => ({ ...s, loading: false }));
      router.replace("/login");
      return;
    }

    setState({
      isAuthenticated: true,
      loading: false,
      userId: localStorage.getItem("user_id"),
      role: (localStorage.getItem("user_role") as UserRole) || "client",
      firstName: localStorage.getItem("user_firstName"),
      lastName: localStorage.getItem("user_lastName"),
    });
  }, [router]);

  const logout = useCallback(() => {
    clearChatsCache();
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");
    localStorage.removeItem("user_id");
    localStorage.removeItem("user_role");
    localStorage.removeItem("user_firstName");
    localStorage.removeItem("user_lastName");
    router.replace("/login");
  }, [router]);

  return { ...state, logout };
}
