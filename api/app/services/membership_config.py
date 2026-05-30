import uuid
from decimal import Decimal

from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.exceptions import AppException, ErrorCode
from app.models.membership_level import MembershipLevel
from app.models.time_window import TimeWindow
from app.models.membership_duration import MembershipDuration
from app.models.base_price import BasePrice
from app.models.price_override import PriceOverride


# ── Levels ──

async def list_levels(db: AsyncSession) -> list[MembershipLevel]:
    result = await db.execute(
        select(MembershipLevel).order_by(MembershipLevel.sort_order)
    )
    return list(result.scalars().all())


async def create_level(db: AsyncSession, data: dict) -> MembershipLevel:
    existing = await db.execute(
        select(MembershipLevel).where(MembershipLevel.slug == data["slug"])
    )
    if existing.scalar_one_or_none():
        raise AppException(409, ErrorCode.ALREADY_EXISTS, "Level slug already exists")
    level = MembershipLevel(**data)
    db.add(level)
    await db.flush()
    return level


async def update_level(db: AsyncSession, level_id: uuid.UUID, data: dict) -> MembershipLevel:
    result = await db.execute(select(MembershipLevel).where(MembershipLevel.id == level_id))
    level = result.scalar_one_or_none()
    if not level:
        raise AppException(404, ErrorCode.NOT_FOUND, "Level not found")
    if "slug" in data and data["slug"] and data["slug"] != level.slug:
        dup = await db.execute(
            select(MembershipLevel).where(MembershipLevel.slug == data["slug"], MembershipLevel.id != level_id)
        )
        if dup.scalar_one_or_none():
            raise AppException(409, ErrorCode.ALREADY_EXISTS, "Level slug already exists")
    for k, v in data.items():
        if v is not None:
            setattr(level, k, v)
    await db.flush()
    return level


async def delete_level(db: AsyncSession, level_id: uuid.UUID) -> None:
    from app.models.membership import Membership
    from app.core.enums import MembershipStatus

    result = await db.execute(select(MembershipLevel).where(MembershipLevel.id == level_id))
    level = result.scalar_one_or_none()
    if not level:
        raise AppException(404, ErrorCode.NOT_FOUND, "Level not found")

    count_result = await db.execute(
        select(func.count()).select_from(Membership).where(
            Membership.level_id == level_id,
            Membership.status.in_([MembershipStatus.ACTIVE, MembershipStatus.FROZEN]),
        )
    )
    if count_result.scalar() > 0:
        raise AppException(409, ErrorCode.IN_USE, "Cannot delete level: it is used in active memberships")

    await db.delete(level)
    await db.flush()

# ── Time Windows ──

async def list_windows(db: AsyncSession) -> list[TimeWindow]:
    result = await db.execute(select(TimeWindow).order_by(TimeWindow.sort_order))
    return list(result.scalars().all())


async def create_window(db: AsyncSession, data: dict) -> TimeWindow:
    existing = await db.execute(
        select(TimeWindow).where(TimeWindow.slug == data["slug"])
    )
    if existing.scalar_one_or_none():
        raise AppException(409, ErrorCode.ALREADY_EXISTS, "Window slug already exists")
    window = TimeWindow(**data)
    db.add(window)
    await db.flush()
    return window


async def update_window(db: AsyncSession, window_id: uuid.UUID, data: dict) -> TimeWindow:
    result = await db.execute(select(TimeWindow).where(TimeWindow.id == window_id))
    window = result.scalar_one_or_none()
    if not window:
        raise AppException(404, ErrorCode.NOT_FOUND, "Window not found")
    if "slug" in data and data["slug"] and data["slug"] != window.slug:
        dup = await db.execute(
            select(TimeWindow).where(TimeWindow.slug == data["slug"], TimeWindow.id != window_id)
        )
        if dup.scalar_one_or_none():
            raise AppException(409, ErrorCode.ALREADY_EXISTS, "Window slug already exists")
    for k, v in data.items():
        if v is not None:
            setattr(window, k, v)
    await db.flush()
    return window


async def delete_window(db: AsyncSession, window_id: uuid.UUID) -> None:
    from app.models.membership import Membership
    from app.core.enums import MembershipStatus

    result = await db.execute(select(TimeWindow).where(TimeWindow.id == window_id))
    window = result.scalar_one_or_none()
    if not window:
        raise AppException(404, ErrorCode.NOT_FOUND, "Window not found")

    count_result = await db.execute(
        select(func.count()).select_from(Membership).where(
            Membership.window_id == window_id,
            Membership.status.in_([MembershipStatus.ACTIVE, MembershipStatus.FROZEN]),
        )
    )
    if count_result.scalar() > 0:
        raise AppException(409, ErrorCode.IN_USE, "Cannot delete window: it is used in active memberships")

    await db.delete(window)
    await db.flush()


# ── Durations ──

async def list_durations(db: AsyncSession) -> list[MembershipDuration]:
    result = await db.execute(select(MembershipDuration).order_by(MembershipDuration.sort_order))
    return list(result.scalars().all())


async def create_duration(db: AsyncSession, data: dict) -> MembershipDuration:
    existing = await db.execute(
        select(MembershipDuration).where(MembershipDuration.slug == data["slug"])
    )
    if existing.scalar_one_or_none():
        raise AppException(409, ErrorCode.ALREADY_EXISTS, "Duration slug already exists")
    duration = MembershipDuration(**data)
    db.add(duration)
    await db.flush()
    return duration


async def update_duration(db: AsyncSession, duration_id: uuid.UUID, data: dict) -> MembershipDuration:
    result = await db.execute(select(MembershipDuration).where(MembershipDuration.id == duration_id))
    duration = result.scalar_one_or_none()
    if not duration:
        raise AppException(404, ErrorCode.NOT_FOUND, "Duration not found")
    if "slug" in data and data["slug"] and data["slug"] != duration.slug:
        dup = await db.execute(
            select(MembershipDuration).where(MembershipDuration.slug == data["slug"], MembershipDuration.id != duration_id)
        )
        if dup.scalar_one_or_none():
            raise AppException(409, ErrorCode.ALREADY_EXISTS, "Duration slug already exists")
    for k, v in data.items():
        if v is not None:
            setattr(duration, k, v)
    await db.flush()
    return duration


async def delete_duration(db: AsyncSession, duration_id: uuid.UUID) -> None:
    from app.models.membership import Membership
    from app.core.enums import MembershipStatus

    result = await db.execute(select(MembershipDuration).where(MembershipDuration.id == duration_id))
    duration = result.scalar_one_or_none()
    if not duration:
        raise AppException(404, ErrorCode.NOT_FOUND, "Duration not found")

    count_result = await db.execute(
        select(func.count()).select_from(Membership).where(
            Membership.duration_id == duration_id,
            Membership.status.in_([MembershipStatus.ACTIVE, MembershipStatus.FROZEN]),
        )
    )
    if count_result.scalar() > 0:
        raise AppException(409, ErrorCode.IN_USE, "Cannot delete duration: it is used in active memberships")

    await db.delete(duration)
    await db.flush()


# ── Base Prices ──

async def list_base_prices(db: AsyncSession) -> list[tuple]:
    result = await db.execute(
        select(BasePrice, MembershipLevel, TimeWindow)
        .join(MembershipLevel, BasePrice.level_id == MembershipLevel.id)
        .join(TimeWindow, BasePrice.window_id == TimeWindow.id)
        .order_by(MembershipLevel.sort_order, TimeWindow.sort_order)
    )
    return list(result.all())


async def create_base_price(db: AsyncSession, data: dict) -> BasePrice:
    level_result = await db.execute(select(MembershipLevel).where(MembershipLevel.id == data["level_id"]))
    if not level_result.scalar_one_or_none():
        raise AppException(404, ErrorCode.NOT_FOUND, "Level not found")

    window_result = await db.execute(select(TimeWindow).where(TimeWindow.id == data["window_id"]))
    if not window_result.scalar_one_or_none():
        raise AppException(404, ErrorCode.NOT_FOUND, "Window not found")

    existing = await db.execute(
        select(BasePrice).where(
            BasePrice.level_id == data["level_id"],
            BasePrice.window_id == data["window_id"],
        )
    )
    if existing.scalar_one_or_none():
        raise AppException(409, ErrorCode.BASE_PRICE_EXISTS, "Base price for this level+window already exists")

    bp = BasePrice(**data)
    db.add(bp)
    await db.flush()
    return bp


async def update_base_price(db: AsyncSession, bp_id: uuid.UUID, price: int) -> BasePrice:
    result = await db.execute(select(BasePrice).where(BasePrice.id == bp_id))
    bp = result.scalar_one_or_none()
    if not bp:
        raise AppException(404, ErrorCode.NOT_FOUND, "Base price not found")
    bp.price = price
    await db.flush()
    return bp


async def delete_base_price(db: AsyncSession, bp_id: uuid.UUID) -> None:
    from app.models.membership import Membership
    from app.core.enums import MembershipStatus

    result = await db.execute(select(BasePrice).where(BasePrice.id == bp_id))
    bp = result.scalar_one_or_none()
    if not bp:
        raise AppException(404, ErrorCode.NOT_FOUND, "Base price not found")

    count_result = await db.execute(
        select(func.count()).select_from(Membership).where(
            Membership.level_id == bp.level_id,
            Membership.window_id == bp.window_id,
            Membership.status.in_([MembershipStatus.ACTIVE, MembershipStatus.FROZEN]),
        )
    )
    if count_result.scalar() > 0:
        raise AppException(409, ErrorCode.IN_USE, "Cannot delete base price: active memberships use this combination")

    await db.delete(bp)
    await db.flush()


# ── Price Overrides ──

async def list_overrides(db: AsyncSession) -> list[tuple]:
    result = await db.execute(
        select(PriceOverride, MembershipLevel, TimeWindow, MembershipDuration)
        .join(MembershipLevel, PriceOverride.level_id == MembershipLevel.id)
        .join(TimeWindow, PriceOverride.window_id == TimeWindow.id)
        .join(MembershipDuration, PriceOverride.duration_id == MembershipDuration.id)
        .order_by(PriceOverride.sort_order)
    )
    return list(result.all())


async def get_override(db: AsyncSession, override_id: uuid.UUID) -> tuple:
    result = await db.execute(
        select(PriceOverride, MembershipLevel, TimeWindow, MembershipDuration)
        .join(MembershipLevel, PriceOverride.level_id == MembershipLevel.id)
        .join(TimeWindow, PriceOverride.window_id == TimeWindow.id)
        .join(MembershipDuration, PriceOverride.duration_id == MembershipDuration.id)
        .where(PriceOverride.id == override_id)
    )
    row = result.one_or_none()
    if not row:
        raise AppException(404, ErrorCode.NOT_FOUND, "Price override not found")
    return row


async def create_override(db: AsyncSession, data: dict) -> PriceOverride:
    for field, model in [("level_id", MembershipLevel), ("window_id", TimeWindow), ("duration_id", MembershipDuration)]:
        r = await db.execute(select(model).where(model.id == data[field]))
        if not r.scalar_one_or_none():
            raise AppException(404, ErrorCode.NOT_FOUND, f"{field} not found")

    existing = await db.execute(
        select(PriceOverride).where(
            PriceOverride.level_id == data["level_id"],
            PriceOverride.window_id == data["window_id"],
            PriceOverride.duration_id == data["duration_id"],
        )
    )
    if existing.scalar_one_or_none():
        raise AppException(409, ErrorCode.ALREADY_EXISTS, "Override for this combination already exists")

    po = PriceOverride(**data)
    db.add(po)
    await db.flush()
    return po


async def update_override(db: AsyncSession, override_id: uuid.UUID, data: dict) -> PriceOverride:
    result = await db.execute(select(PriceOverride).where(PriceOverride.id == override_id))
    po = result.scalar_one_or_none()
    if not po:
        raise AppException(404, ErrorCode.NOT_FOUND, "Price override not found")
    for k, v in data.items():
        if v is not None:
            setattr(po, k, v)
    await db.flush()
    return po


async def delete_override(db: AsyncSession, override_id: uuid.UUID) -> None:
    result = await db.execute(select(PriceOverride).where(PriceOverride.id == override_id))
    po = result.scalar_one_or_none()
    if not po:
        raise AppException(404, ErrorCode.NOT_FOUND, "Price override not found")
    await db.delete(po)
    await db.flush()


# ── Options (computed catalog) ──

async def list_options(db: AsyncSession) -> list[dict]:
    levels_result = await db.execute(
        select(MembershipLevel).where(MembershipLevel.is_active.is_(True)).order_by(MembershipLevel.sort_order)
    )
    levels = levels_result.scalars().all()

    windows_result = await db.execute(
        select(TimeWindow).where(TimeWindow.is_active.is_(True)).order_by(TimeWindow.sort_order)
    )
    windows = windows_result.scalars().all()

    durations_result = await db.execute(
        select(MembershipDuration).where(MembershipDuration.is_active.is_(True)).order_by(MembershipDuration.sort_order)
    )
    durations = durations_result.scalars().all()

    bp_result = await db.execute(select(BasePrice))
    base_prices = {(bp.level_id, bp.window_id): bp.price for bp in bp_result.scalars().all()}

    # Load overrides indexed by (level_id, window_id, duration_id)
    override_result = await db.execute(
        select(PriceOverride).where(PriceOverride.is_active.is_(True))
    )
    overrides = {
        (po.level_id, po.window_id, po.duration_id): po
        for po in override_result.scalars().all()
    }

    options = []
    for level in levels:
        for window in windows:
            bp_key = (level.id, window.id)
            if bp_key not in base_prices:
                continue
            base_price = base_prices[bp_key]
            for duration in durations:
                total = int(base_price * duration.discount_multiplier * duration.period_count)
                total_no_discount = base_price * duration.period_count

                po = overrides.get((level.id, window.id, duration.id))
                final_price = po.custom_price if (po and po.custom_price) else total

                options.append({
                    "level_id": level.id,
                    "level_name": level.name,
                    "level_slug": level.slug,
                    "group_access": level.group_access,
                    "window_id": window.id,
                    "window_name": window.name,
                    "window_slug": window.slug,
                    "start_time": window.start_time.isoformat(),
                    "end_time": window.end_time.isoformat(),
                    "duration_id": duration.id,
                    "duration_name": duration.name,
                    "duration_slug": duration.slug,
                    "period_count": duration.period_count,
                    "discount_multiplier": duration.discount_multiplier,
                    "base_price_per_period": base_price,
                    "total_price": final_price,
                    "total_without_discount": total_no_discount,
                    "discount": total_no_discount - final_price,
                    "is_featured": po.is_featured if po else False,
                    "override_name": po.name if po else None,
                    "override_description": po.description if po else None,
                })
    return options
