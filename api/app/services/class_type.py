import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import AppException, ErrorCode
from app.models.class_type import ClassType


async def list_class_types(db: AsyncSession) -> list[ClassType]:
    result = await db.execute(select(ClassType).order_by(ClassType.sort_order))
    return list(result.scalars().all())


async def create_class_type(db: AsyncSession, data: dict) -> ClassType:
    existing = await db.execute(select(ClassType).where(ClassType.slug == data["slug"]))
    if existing.scalar_one_or_none():
        raise AppException(409, ErrorCode.ALREADY_EXISTS, "Class type slug already exists")
    ct = ClassType(**data)
    db.add(ct)
    await db.flush()
    return ct


async def update_class_type(db: AsyncSession, ct_id: uuid.UUID, data: dict) -> ClassType:
    result = await db.execute(select(ClassType).where(ClassType.id == ct_id))
    ct = result.scalar_one_or_none()
    if not ct:
        raise AppException(404, ErrorCode.NOT_FOUND, "Class type not found")
    for k, v in data.items():
        if v is not None:
            setattr(ct, k, v)
    await db.flush()
    return ct


async def delete_class_type(db: AsyncSession, ct_id: uuid.UUID) -> None:
    result = await db.execute(select(ClassType).where(ClassType.id == ct_id))
    ct = result.scalar_one_or_none()
    if not ct:
        raise AppException(404, ErrorCode.NOT_FOUND, "Class type not found")
    await db.delete(ct)
    await db.flush()
