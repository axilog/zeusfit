from sqlalchemy import Integer, String
from sqlalchemy.dialects.postgresql import JSON
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, UUIDMixin, TimestampMixin


class ClubSettings(Base, UUIDMixin, TimestampMixin):
    __tablename__ = "club_settings"

    key: Mapped[str] = mapped_column(String(100), nullable=False, unique=True)

    checkin_bonus: Mapped[int] = mapped_column(Integer, nullable=False, default=25)
    max_checkin_bonus_per_day: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    group_class_bonus: Mapped[int] = mapped_column(Integer, nullable=False, default=50)
    pt_session_bonus: Mapped[int] = mapped_column(Integer, nullable=False, default=100)

    group_no_show_penalty: Mapped[int] = mapped_column(Integer, nullable=False, default=100)
    group_late_cancel_penalty: Mapped[int] = mapped_column(Integer, nullable=False, default=50)
    group_late_cancel_hours: Mapped[int] = mapped_column(Integer, nullable=False, default=4)
    pt_late_cancel_hours: Mapped[int] = mapped_column(Integer, nullable=False, default=12)

    streak_tier1_days: Mapped[int] = mapped_column(Integer, nullable=False, default=10)
    streak_tier1_multiplier: Mapped[int] = mapped_column(Integer, nullable=False, default=2)
    streak_max_multiplier: Mapped[int] = mapped_column(Integer, nullable=False, default=2)

    referral_bonus_inviter: Mapped[int] = mapped_column(Integer, nullable=False, default=250)
    referral_bonus_invitee: Mapped[int] = mapped_column(Integer, nullable=False, default=250)

    freeze_min_days: Mapped[int] = mapped_column(Integer, nullable=False, default=7)
    freeze_max_days: Mapped[int] = mapped_column(Integer, nullable=False, default=30)
    max_freezes_per_year: Mapped[int] = mapped_column(Integer, nullable=False, default=2)

    bonus_expiry_months: Mapped[int] = mapped_column(Integer, nullable=False, default=12)

    pt_package_sizes: Mapped[list] = mapped_column(JSON, nullable=False, default=[1, 5, 10])
    pt_package_validity_days: Mapped[int] = mapped_column(Integer, nullable=False, default=60)
    pt_session_price: Mapped[int] = mapped_column(Integer, nullable=False, default=3000)

    period_days_male: Mapped[int] = mapped_column(Integer, nullable=False, default=30)
    period_days_female: Mapped[int] = mapped_column(Integer, nullable=False, default=37)

    trainer_base_salary: Mapped[int] = mapped_column(Integer, nullable=False, default=30000)
    trainer_group_bonus: Mapped[int] = mapped_column(Integer, nullable=False, default=500)
    trainer_pt_bonus: Mapped[int] = mapped_column(Integer, nullable=False, default=1000)

    auth_rate_limit_per_minute: Mapped[int] = mapped_column(Integer, nullable=False, default=5)
