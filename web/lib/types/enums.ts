// Enums из API — строковые union types для type-safety

export type UserRole = "client" | "trainer" | "admin" | "superadmin";
export type UserStatus = "active" | "blocked";
export type Gender = "male" | "female";

export type MembershipStatus = "active" | "frozen" | "expired" | "cancelled";
export type BookingStatus = "confirmed" | "cancelled" | "attended" | "no_show" | "late_cancel";
export type ClassStatus = "scheduled" | "in_progress" | "completed" | "cancelled";
export type PTSessionStatus = "scheduled" | "completed" | "no_show" | "cancelled" | "late_cancel" | "excused";

export type PaymentType =
  | "top_up"
  | "membership_purchase"
  | "membership_refund"
  | "pt_package_purchase"
  | "service_purchase"
  | "product_purchase"
  | "membership_extend";

export type BonusReason =
  | "check_in"
  | "group_class"
  | "personal_training"
  | "no_show_penalty"
  | "late_cancel_penalty"
  | "referral_inviter"
  | "referral_invitee"
  | "expiration"
  | "spend";

export type SalaryStatus = "calculated" | "paid";
export type FreezeStatus = "active" | "completed" | "cancelled";
export type ServicePurchaseStatus = "purchased" | "completed" | "cancelled" | "refunded";

export type NotificationType =
  | "class_cancelled"
  | "bonus_penalty"
  | "membership_expired"
  | "membership_expiring"
  | "pt_expiring"
  | "streak_reset"
  | "booking_cancelled"
  | "booking_confirmed"
  | "membership_frozen"
  | "membership_unfrozen"
  | "pt_reminder"
  | "bonus_earned"
  | "streak_milestone"
  | "balance_topup"
  | "checkin_done"
  | "new_booking_trainer"
  | "salary_calculated"
  | "salary_paid"
  | "new_registration";

export type NotificationPriority = "urgent" | "important" | "info";
