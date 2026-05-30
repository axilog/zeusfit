"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api-client";
import type { UserOut } from "@/lib/types";

// Module-level cache shared across all instances
const userCache = new Map<string, UserOut>();
const pendingRequests = new Map<string, Promise<UserOut | null>>();

async function fetchUser(userId: string): Promise<UserOut | null> {
  if (userCache.has(userId)) return userCache.get(userId)!;

  if (pendingRequests.has(userId)) return pendingRequests.get(userId)!;

  const promise = api
    .get<UserOut>(`/users/${userId}`)
    .then((user) => {
      userCache.set(userId, user);
      pendingRequests.delete(userId);
      return user;
    })
    .catch(() => {
      pendingRequests.delete(userId);
      return null;
    });

  pendingRequests.set(userId, promise);
  return promise;
}

/** Clear user cache (e.g. on logout) */
export function clearUserCache() {
  userCache.clear();
  pendingRequests.clear();
}

interface UserCellProps {
  userId: string;
  /** Link to user profile (default: /users/{userId}) */
  href?: string;
  /** Show avatar (default: true) */
  showAvatar?: boolean;
}

export function UserCell({ userId, href, showAvatar = true }: UserCellProps) {
  const [user, setUser] = useState<UserOut | null>(userCache.get(userId) ?? null);
  const [loading, setLoading] = useState(!userCache.has(userId));

  useEffect(() => {
    if (userCache.has(userId)) {
      setUser(userCache.get(userId)!);
      setLoading(false);
      return;
    }

    let cancelled = false;
    fetchUser(userId).then((u) => {
      if (!cancelled) {
        setUser(u);
        setLoading(false);
      }
    });
    return () => { cancelled = true; };
  }, [userId]);

  if (loading) {
    return (
      <div className="flex items-center gap-2">
        {showAvatar && <Skeleton className="size-7 rounded-full" />}
        <div className="flex flex-col gap-0.5">
          <Skeleton className="h-3.5 w-24" />
          <Skeleton className="h-3 w-16" />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <span className="font-mono text-xs text-muted-foreground">
        {userId.slice(0, 8)}...
      </span>
    );
  }

  const initials = `${user.first_name[0] ?? ""}${user.last_name?.[0] ?? ""}`.toUpperCase();
  const link = href ?? `/users/${userId}`;

  return (
    <Link
      href={link}
      className="flex items-center gap-2 group"
      onClick={(e) => e.stopPropagation()}
    >
      {showAvatar && (
        <Avatar className="size-7">
          <AvatarFallback className="text-[10px]">{initials}</AvatarFallback>
        </Avatar>
      )}
      <div className="flex flex-col min-w-0">
        <span className="text-sm font-medium truncate group-hover:text-primary transition-colors">
          {user.first_name} {user.last_name}
        </span>
        <span className="text-[11px] text-muted-foreground tabular-nums">
          {user.phone}
        </span>
      </div>
    </Link>
  );
}
