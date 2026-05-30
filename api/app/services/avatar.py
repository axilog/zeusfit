import time
from pathlib import Path

from fastapi import UploadFile
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import AppException, ErrorCode
from app.models.user import User

ALLOWED_TYPES = {"image/jpeg", "image/png", "image/webp"}
MAX_SIZE = 5 * 1024 * 1024  # 5MB
UPLOAD_DIR = Path("uploads/avatars")


async def upload_avatar(db: AsyncSession, user: User, file: UploadFile) -> str:
    if file.content_type not in ALLOWED_TYPES:
        raise AppException(
            400, ErrorCode.INVALID_FILE_TYPE,
            "Допустимые форматы: JPEG, PNG, WebP",
        )

    contents = await file.read()
    if len(contents) > MAX_SIZE:
        raise AppException(
            400, ErrorCode.FILE_TOO_LARGE,
            "Максимальный размер файла: 5MB",
        )

    # Remove old local avatar
    if user.photo_url and user.photo_url.startswith("/uploads/"):
        old_path = Path("." + user.photo_url)
        if old_path.exists():
            old_path.unlink()

    ext = file.filename.rsplit(".", 1)[-1] if file.filename and "." in file.filename else "jpg"
    filename = f"{user.id}_{int(time.time())}.{ext}"
    filepath = UPLOAD_DIR / filename
    filepath.parent.mkdir(parents=True, exist_ok=True)

    with open(filepath, "wb") as f:
        f.write(contents)

    photo_url = f"/uploads/avatars/{filename}"
    user.photo_url = photo_url
    await db.flush()

    return photo_url
