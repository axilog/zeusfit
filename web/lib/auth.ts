/**
 * lib/auth.ts
 * 
 * Простой helper для извлечения пользователя из JWT токена
 */

import { NextRequest } from "next/server";
import type { UserRole } from "./agent-prompt";

export interface User {
  id: string;
  role: UserRole;
  firstName: string;
  lastName: string;
  email?: string;
}

/**
 * Извлекает пользователя из JWT токена в заголовке Authorization
 * Для получения полной информации делает запрос к Zeus API
 */
export async function getCurrentUser(req: NextRequest): Promise<User | null> {
  const authHeader = req.headers.get("authorization");
  
  if (!authHeader?.startsWith("Bearer ")) {
    return null;
  }

  const token = authHeader.substring(7);
  
  try {
    // Декодируем JWT чтобы получить user_id
    const payload = JSON.parse(
      Buffer.from(token.split(".")[1], "base64").toString()
    );

    const userId = payload.sub;
    
    // Получаем полную информацию о пользователе из Zeus API
    const API_URL = process.env.API_URL || "http://localhost:8000/api";
    const response = await fetch(`${API_URL}/users/me`, {
      headers: {
        Authorization: authHeader,
      },
    });

    if (!response.ok) {
      console.error("Failed to fetch user info:", response.status);
      return null;
    }

    const userData = await response.json();

    return {
      id: userData.id || userId,
      role: (userData.role || "client") as UserRole,
      firstName: userData.first_name || "User",
      lastName: userData.last_name || "",
      email: userData.email,
    };
  } catch (error) {
    console.error("Failed to get current user:", error);
    return null;
  }
}
