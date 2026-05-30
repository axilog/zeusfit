from types import SimpleNamespace

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.cache import settings_cache
from app.models.club_settings import ClubSettings

SETTINGS_KEY = "default"
CACHE_KEY = "club_settings"

_FIELDS = [
    "id", "key",
    "checkin_bonus", "max_checkin_bonus_per_day",
    "group_class_bonus", "pt_session_bonus",
    "group_no_show_penalty", "group_late_cancel_penalty",
    "group_late_cancel_hours", "pt_late_cancel_hours",
    "streak_tier1_days", "streak_tier1_multiplier", "streak_max_multiplier",
    "referral_bonus_inviter", "referral_bonus_invitee",
    "freeze_min_days", "freeze_max_days", "max_freezes_per_year",
    "bonus_expiry_months",
    "pt_package_sizes", "pt_package_validity_days", "pt_session_price",
    "period_days_male", "period_days_female",
    "trainer_base_salary", "trainer_group_bonus", "trainer_pt_bonus",
    "auth_rate_limit_per_minute",
]


def _snapshot(cs: ClubSettings) -> SimpleNamespace:
    return SimpleNamespace(**{f: getattr(cs, f) for f in _FIELDS})


async def get_club_settings(db: AsyncSession) -> SimpleNamespace:
    cached = settings_cache.get(CACHE_KEY)
    if cached is not None:
        return cached

    result = await db.execute(
        select(ClubSettings).where(ClubSettings.key == SETTINGS_KEY)
    )
    cs = result.scalar_one_or_none()

    if cs is None:
        cs = ClubSettings(key=SETTINGS_KEY)
        db.add(cs)
        await db.flush()

    snap = _snapshot(cs)
    settings_cache.set(CACHE_KEY, snap)
    return snap


async def update_club_settings(db: AsyncSession, data: dict) -> ClubSettings:
    result = await db.execute(
        select(ClubSettings).where(ClubSettings.key == SETTINGS_KEY)
    )
    cs = result.scalar_one_or_none()
    if cs is None:
        cs = ClubSettings(key=SETTINGS_KEY)
        db.add(cs)
        await db.flush()

    for key, value in data.items():
        if value is not None and hasattr(cs, key):
            setattr(cs, key, value)
    await db.flush()
    settings_cache.invalidate(CACHE_KEY)
    return cs
