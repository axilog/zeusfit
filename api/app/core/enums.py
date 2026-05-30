import enum


class UserRole(str, enum.Enum):
    CLIENT = "client"
    TRAINER = "trainer"
    ADMIN = "admin"
    SUPERADMIN = "superadmin"


class UserStatus(str, enum.Enum):
    ACTIVE = "active"
    BLOCKED = "blocked"


class Gender(str, enum.Enum):
    MALE = "male"
    FEMALE = "female"


class MembershipStatus(str, enum.Enum):
    ACTIVE = "active"
    FROZEN = "frozen"
    EXPIRED = "expired"
    CANCELLED = "cancelled"


class BookingStatus(str, enum.Enum):
    CONFIRMED = "confirmed"
    CANCELLED = "cancelled"
    ATTENDED = "attended"
    NO_SHOW = "no_show"
    LATE_CANCEL = "late_cancel"


class ClassStatus(str, enum.Enum):
    SCHEDULED = "scheduled"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"
    CANCELLED = "cancelled"


class PTSessionStatus(str, enum.Enum):
    SCHEDULED = "scheduled"
    COMPLETED = "completed"
    NO_SHOW = "no_show"
    CANCELLED = "cancelled"
    LATE_CANCEL = "late_cancel"
    EXCUSED = "excused"


class PaymentType(str, enum.Enum):
    TOP_UP = "top_up"
    MEMBERSHIP_PURCHASE = "membership_purchase"
    MEMBERSHIP_REFUND = "membership_refund"
    PT_PACKAGE_PURCHASE = "pt_package_purchase"
    SERVICE_PURCHASE = "service_purchase"
    PRODUCT_PURCHASE = "product_purchase"
    MEMBERSHIP_EXTEND = "membership_extend"


class BonusReason(str, enum.Enum):
    CHECK_IN = "check_in"
    GROUP_CLASS = "group_class"
    PERSONAL_TRAINING = "personal_training"
    NO_SHOW_PENALTY = "no_show_penalty"
    LATE_CANCEL_PENALTY = "late_cancel_penalty"
    REFERRAL_INVITER = "referral_inviter"
    REFERRAL_INVITEE = "referral_invitee"
    EXPIRATION = "expiration"
    SPEND = "spend"


class SalaryStatus(str, enum.Enum):
    CALCULATED = "calculated"
    PAID = "paid"


class FreezeStatus(str, enum.Enum):
    ACTIVE = "active"
    COMPLETED = "completed"
    CANCELLED = "cancelled"


class ServicePurchaseStatus(str, enum.Enum):
    PURCHASED = "purchased"
    COMPLETED = "completed"
    CANCELLED = "cancelled"
    REFUNDED = "refunded"


class NotificationType(str, enum.Enum):
    # Urgent
    CLASS_CANCELLED = "class_cancelled"
    BONUS_PENALTY = "bonus_penalty"
    MEMBERSHIP_EXPIRED = "membership_expired"
    # Important
    MEMBERSHIP_EXPIRING = "membership_expiring"
    PT_EXPIRING = "pt_expiring"
    STREAK_RESET = "streak_reset"
    BOOKING_CANCELLED = "booking_cancelled"
    # Info
    BOOKING_CONFIRMED = "booking_confirmed"
    MEMBERSHIP_FROZEN = "membership_frozen"
    MEMBERSHIP_UNFROZEN = "membership_unfrozen"
    PT_REMINDER = "pt_reminder"
    BONUS_EARNED = "bonus_earned"
    STREAK_MILESTONE = "streak_milestone"
    BALANCE_TOPUP = "balance_topup"
    CHECKIN_DONE = "checkin_done"
    NEW_BOOKING_TRAINER = "new_booking_trainer"
    SALARY_CALCULATED = "salary_calculated"
    SALARY_PAID = "salary_paid"
    NEW_REGISTRATION = "new_registration"


class NotificationPriority(str, enum.Enum):
    URGENT = "urgent"
    IMPORTANT = "important"
    INFO = "info"


_URGENT_TYPES = {
    NotificationType.CLASS_CANCELLED,
    NotificationType.BONUS_PENALTY,
    NotificationType.MEMBERSHIP_EXPIRED,
}

_IMPORTANT_TYPES = {
    NotificationType.MEMBERSHIP_EXPIRING,
    NotificationType.PT_EXPIRING,
    NotificationType.STREAK_RESET,
    NotificationType.BOOKING_CANCELLED,
}


def get_priority_for_type(notification_type: NotificationType) -> NotificationPriority:
    if notification_type in _URGENT_TYPES:
        return NotificationPriority.URGENT
    if notification_type in _IMPORTANT_TYPES:
        return NotificationPriority.IMPORTANT
    return NotificationPriority.INFO
