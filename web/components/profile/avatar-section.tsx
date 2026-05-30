"use client";

import { useRef, useState } from "react";
import { Camera } from "lucide-react";
import { toast } from "sonner";
import { getAvatarUrl, getInitials, uploadAvatar } from "./helpers";
import type { UserOut } from "@/lib/types";

export function AvatarSection({
  user,
  onUpdate,
}: {
  user: UserOut;
  onUpdate: (u: UserOut) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  async function handleUpload(file: File) {
    setUploading(true);
    try {
      const photo_url = await uploadAvatar(file);
      onUpdate({ ...user, photo_url });
      toast.success("Фото обновлено");
    } catch {
      toast.error("Ошибка загрузки фото");
    } finally {
      setUploading(false);
    }
  }

  const avatarUrl = getAvatarUrl(user.photo_url);

  return (
    <div className="flex items-center gap-4">
      <div className="relative group">
        <div className="size-16 rounded-full bg-muted flex items-center justify-center overflow-hidden shrink-0">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={user.first_name ?? "Аватар"}
              className="size-full object-cover"
            />
          ) : (
            <span className="text-lg font-semibold text-muted-foreground">
              {getInitials(user.first_name, user.last_name)}
            </span>
          )}
        </div>
        <button
          onClick={() => fileRef.current?.click()}
          disabled={uploading}
          aria-label="Загрузить фото профиля"
          className="absolute inset-0 rounded-full bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
        >
          <Camera className="size-4 text-white" />
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleUpload(file);
            e.target.value = "";
          }}
        />
      </div>
      <div className="min-w-0">
        <h2 className="text-base font-semibold truncate">
          {user.first_name ?? ""} {user.last_name ?? ""}
        </h2>
        <p className="text-sm text-muted-foreground">{user.phone}</p>
        {user.email && user.email.includes("@") && (
          <p className="text-xs text-muted-foreground truncate">{user.email}</p>
        )}
      </div>
    </div>
  );
}
