from pydantic import BaseModel


class ClubSettingsOut(BaseModel):
    checkin_bonus: int
    max_checkin_bonus_per_day: int
    group_class_bonus: int
    pt_session_bonus: int
    group_no_show_penalty: int
    group_late_cancel_penalty: int
    group_late_cancel_hours: int
    pt_late_cancel_hours: int
    streak_tier1_days: int
    streak_tier1_multiplier: int
    streak_max_multiplier: int
    referral_bonus_inviter: int
    referral_bonus_invitee: int
    freeze_min_days: int
    freeze_max_days: int
    max_freezes_per_year: int
    bonus_expiry_months: int
    pt_package_sizes: list
    pt_package_validity_days: int
    pt_session_price: int
    period_days_male: int
    period_days_female: int
    trainer_base_salary: int
    trainer_group_bonus: int
    trainer_pt_bonus: int
    auth_rate_limit_per_minute: int

    model_config = {"from_attributes": True}


class ClubSettingsUpdate(BaseModel):
    checkin_bonus: int | None = None
    max_checkin_bonus_per_day: int | None = None
    group_class_bonus: int | None = None
    pt_session_bonus: int | None = None
    group_no_show_penalty: int | None = None
    group_late_cancel_penalty: int | None = None
    group_late_cancel_hours: int | None = None
    pt_late_cancel_hours: int | None = None
    streak_tier1_days: int | None = None
    streak_tier1_multiplier: int | None = None
    streak_max_multiplier: int | None = None
    referral_bonus_inviter: int | None = None
    referral_bonus_invitee: int | None = None
    freeze_min_days: int | None = None
    freeze_max_days: int | None = None
    max_freezes_per_year: int | None = None
    bonus_expiry_months: int | None = None
    pt_package_sizes: list | None = None
    pt_package_validity_days: int | None = None
    pt_session_price: int | None = None
    period_days_male: int | None = None
    period_days_female: int | None = None
    trainer_base_salary: int | None = None
    trainer_group_bonus: int | None = None
    trainer_pt_bonus: int | None = None
    auth_rate_limit_per_minute: int | None = None
