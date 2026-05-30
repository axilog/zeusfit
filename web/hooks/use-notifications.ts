"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { api } from "@/lib/api-client";
import type { NotificationOut, UnreadCountOut } from "@/lib/types";

const POLL_INTERVAL = 30_000; // 30 sec

export function useUnreadCount() {
  const [count, setCount] = useState(0);
  const intervalRef = useRef<ReturnType<typeof setInterval>>(undefined);

  const fetchCount = useCallback(async () => {
    try {
      const res = await api.get<UnreadCountOut>("/notifications/unread-count");
      setCount(res.count);
    } catch {
      // silently ignore — header badge is non-critical
    }
  }, []);

  useEffect(() => {
    fetchCount();
    intervalRef.current = setInterval(fetchCount, POLL_INTERVAL);
    return () => clearInterval(intervalRef.current);
  }, [fetchCount]);

  return { count, refetch: fetchCount };
}

export function useNotifications(isReadFilter: boolean | null = null) {
  const [notifications, setNotifications] = useState<NotificationOut[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);

  const fetchPage = useCallback(
    async (p: number, replace = false) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          page: String(p),
          per_page: "20",
        });
        if (isReadFilter !== null) {
          params.set("is_read", String(isReadFilter));
        }
        const res = await api.get<{ items: NotificationOut[]; total: number }>(
          `/notifications?${params}`
        );
        setNotifications((prev) =>
          replace ? res.items : [...prev, ...res.items]
        );
        setHasMore(res.items.length === 20);
        setPage(p);
      } catch {
        // ignore
      } finally {
        setLoading(false);
      }
    },
    [isReadFilter]
  );

  useEffect(() => {
    fetchPage(1, true);
  }, [fetchPage]);

  const loadMore = useCallback(() => {
    if (!loading && hasMore) {
      fetchPage(page + 1);
    }
  }, [loading, hasMore, page, fetchPage]);

  const markRead = useCallback(async (id: string) => {
    try {
      await api.patch<NotificationOut>(`/notifications/${id}/read`);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
      );
    } catch {
      // ignore
    }
  }, []);

  const markAllRead = useCallback(async () => {
    try {
      await api.post<{ updated_count: number }>("/notifications/read-all");
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch {
      // ignore
    }
  }, []);

  const deleteNotification = useCallback(async (id: string) => {
    try {
      await api.delete(`/notifications/${id}`);
      setNotifications((prev) => prev.filter((n) => n.id !== id));
    } catch {
      // ignore
    }
  }, []);

  const refetch = useCallback(() => fetchPage(1, true), [fetchPage]);

  return {
    notifications,
    loading,
    hasMore,
    loadMore,
    markRead,
    markAllRead,
    deleteNotification,
    refetch,
  };
}
