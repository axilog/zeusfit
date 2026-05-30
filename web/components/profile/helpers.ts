// Картинки (статика API) — отдельный путь: бэкенд монтирует /static/* без авторизации,
// браузер тянет их напрямую через <img src>, CORS для image-тегов permissive.
// Меняем base URL — оставляем переменную в env, чтобы в проде можно было указать CDN.
const STATIC_BASE = (
  process.env.NEXT_PUBLIC_STATIC_BASE ?? "http://localhost:8000"
).replace(/\/$/, "");

export function getAvatarUrl(photoUrl: string | null | undefined): string | null {
  if (!photoUrl) return null;
  return `${STATIC_BASE}${photoUrl}`;
}

export function getInitials(
  firstName?: string | null,
  lastName?: string | null
): string {
  return `${firstName?.[0] ?? ""}${lastName?.[0] ?? ""}`.toUpperCase() || "?";
}

export async function uploadAvatar(file: File): Promise<string> {
  const formData = new FormData();
  formData.append("file", file);

  const token = localStorage.getItem("access_token");

  const res = await fetch(`/api/users/me/avatar`, {
    method: "POST",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error_code ?? "UPLOAD_ERROR");
  }

  const { photo_url } = await res.json();
  return photo_url;
}
