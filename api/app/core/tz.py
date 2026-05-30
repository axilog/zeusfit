from datetime import date, datetime, time, timedelta
from typing import Annotated
from zoneinfo import ZoneInfo

from pydantic import BeforeValidator

MSK = ZoneInfo("Europe/Moscow")


def _ensure_msk(v):
    """Naive datetime/string → Moscow-aware. Already-aware — оставляем как есть."""
    if isinstance(v, str):
        dt = datetime.fromisoformat(v)
        if dt.tzinfo is None:
            return dt.replace(tzinfo=MSK)
        return dt
    if isinstance(v, datetime) and v.tzinfo is None:
        return v.replace(tzinfo=MSK)
    return v


MskDatetime = Annotated[datetime, BeforeValidator(_ensure_msk)]


def msk_day_range(
    date_from: date | None,
    date_to: date | None,
) -> tuple[datetime | None, datetime | None]:
    """Календарные дни → полуоткрытый интервал [start, end) в МСК.

    date_to включается полностью — end указывает на 00:00 следующего дня.
    Используется для фильтрации по полям TIMESTAMPTZ: `col >= start AND col < end`.
    """
    start = datetime.combine(date_from, time.min, tzinfo=MSK) if date_from else None
    end = (
        datetime.combine(date_to + timedelta(days=1), time.min, tzinfo=MSK)
        if date_to
        else None
    )
    return start, end
