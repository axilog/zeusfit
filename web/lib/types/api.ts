// API response/request типы — snake_case как приходит из бэкенда

import type {
  UserRole,
  UserStatus,
  Gender,
  MembershipStatus,
  BookingStatus,
  ClassStatus,
  PTSessionStatus,
  PaymentType,
  BonusReason,
  SalaryStatus,
  ServicePurchaseStatus,
  NotificationType,
  NotificationPriority,
} from "./enums";

// ── Common ──────────────────────────────────────────────────────────────────

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  per_page: number;
  pages: number;
}

export interface MessageResponse {
  message: string;
}

export interface ErrorResponse {
  error_code: string;
  message: string;
  details?: Record<string, unknown> | string[] | null;
}

// ── Auth ────────────────────────────────────────────────────────────────────

export interface TokenOut {
  access_token: string;
  refresh_token: string;
  token_type: string;
  user_id: string;
  role: UserRole;
}

export interface LoginIn {
  phone: string;
  password: string;
}

export interface RegisterIn {
  phone: string;
  password: string;
  first_name: string;
  last_name: string;
  gender: Gender;
  date_of_birth: string;
  email?: string | null;
  referral_code?: string | null;
}

export interface RefreshIn {
  refresh_token: string;
}

// ── User ────────────────────────────────────────────────────────────────────

export interface UserOut {
  id: string;
  phone: string;
  email: string | null;
  first_name: string;
  last_name: string;
  gender: Gender;
  date_of_birth: string;
  photo_url: string | null;
  role: UserRole;
  status: UserStatus;
  balance: number;
  bonus_balance: number;
  referral_code: string;
  streak_days: number;
  streak_last_date: string | null;
  show_last_name: boolean;
  show_photo: boolean;
  show_contacts: boolean;
  social_links: Record<string, string> | null;
  bio: string | null;
  specializations: string[] | null;
  created_at: string;
  updated_at: string;
}

export interface UserPublicOut {
  id: string;
  first_name: string;
  last_name: string | null;
  photo_url: string | null;
  bio: string | null;
  specializations: string[] | null;
}

export interface ReferralOut {
  referral_code: string;
  referral_link: string;
  total_referrals: number;
}

// ── Membership ──────────────────────────────────────────────────────────────

export interface MembershipOut {
  id: string;
  user_id: string;
  level_id: string;
  window_id: string;
  duration_id: string;
  level_name: string | null;
  window_name: string | null;
  duration_name: string | null;
  base_price_per_period: number;
  discount_multiplier: string;
  total_price: number;
  money_paid: number;
  bonus_paid: number;
  period_count: number;
  period_days: number;
  current_period: number;
  start_date: string;
  current_period_start: string;
  current_period_end: string;
  end_date: string;
  reserve: number;
  discount_debt: number;
  status: MembershipStatus;
  freeze_count: number;
  created_at: string;
  updated_at: string;
}

export interface MembershipPurchaseIn {
  level_id: string;
  window_id: string;
  duration_id: string;
  bonus_amount: number;
  user_id?: string | null;
}

export interface MembershipFreezeIn {
  days: number;
}

export interface MembershipExtendIn {
  days: number;
  bonus_amount?: number;
}

export interface MembershipCancelPreviewOut {
  membership_id: string;
  total_paid: number;
  periods_used: number;
  periods_total: number;
  reserve_remaining: number;
  discount_debt_remaining: number;
  retention_amount: number;
  refund_amount: number;
  refund_to_balance: number;
  refund_to_bonuses: number;
}

export interface MembershipLevelOut {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  group_access: boolean;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface MembershipDurationOut {
  id: string;
  name: string;
  slug: string;
  period_count: number;
  discount_multiplier: string;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface TimeWindowOut {
  id: string;
  name: string;
  slug: string;
  start_time: string;
  end_time: string;
  is_full_day: boolean;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface PriceOverrideOut {
  id: string;
  level_id: string;
  window_id: string;
  duration_id: string;
  custom_price: number | null;
  is_featured: boolean;
  is_active: boolean;
  sort_order: number;
  name: string | null;
  description: string | null;
  level_name: string | null;
  window_name: string | null;
  duration_name: string | null;
  created_at: string;
  updated_at: string;
}

// ── Classes & Booking ───────────────────────────────────────────────────────

export interface ClassOut {
  id: string;
  class_type_id: string;
  trainer_id: string;
  class_type_name: string | null;
  trainer_name: string | null;
  start_time: string;
  end_time: string;
  capacity: number;
  booked_count: number;
  available_spots: number;
  location: string | null;
  description: string | null;
  status: ClassStatus;
  created_at: string;
  updated_at: string;
}

export interface ClassTypeOut {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface BookingOut {
  id: string;
  user_id: string;
  class_id: string;
  status: BookingStatus;
  class_name: string | null;
  class_start_time: string | null;
  class_end_time: string | null;
  trainer_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface BookingCreate {
  class_id: string;
}

// ── Personal Training ───────────────────────────────────────────────────────

export interface PTPackageOut {
  id: string;
  user_id: string;
  total_sessions: number;
  remaining_sessions: number;
  price_paid: number;
  bonus_paid: number;
  purchased_at: string;
  expires_at: string;
  is_active: boolean;
  created_at: string;
}

export interface PTPackagePurchaseIn {
  size: number;
  bonus_amount?: number;
  user_id?: string | null;
}

export interface PTSessionOut {
  id: string;
  package_id: string;
  trainer_id: string;
  user_id: string;
  trainer_name: string | null;
  start_time: string;
  end_time: string;
  status: PTSessionStatus;
  notes: string | null;
  excuse_reason: string | null;
  created_at: string;
}

export interface PTSessionCreate {
  package_id: string;
  trainer_id: string;
  start_time: string;
  end_time: string;
}

// ── Trainer ─────────────────────────────────────────────────────────────────

export interface TrainerPublicOut {
  id: string;
  first_name: string;
  last_name: string | null;
  photo_url: string | null;
  bio: string | null;
  specializations: string[] | null;
}

export interface TrainerClientOut {
  user_id: string;
  first_name: string;
  last_name: string | null;
  total_sessions: number;
}

export interface TrainerStatsOut {
  total_group_classes: number;
  total_pt_sessions: number;
  average_attendance: number;
}

export interface SalaryOut {
  id: string;
  trainer_id: string;
  year: number;
  month: number;
  group_classes_count: number;
  pt_sessions_count: number;
  base_amount: number;
  group_bonus_amount: number;
  pt_bonus_amount: number;
  total_amount: number;
  status: SalaryStatus;
  paid_date: string | null;
  created_at: string;
}

// ── Balance & Payment ───────────────────────────────────────────────────────

export interface BalanceOut {
  user_id: string;
  balance: number;
  bonus_balance: number;
}

export interface TopUpIn {
  user_id: string;
  amount: number;
}

export interface TopUpSelfIn {
  amount: number;
}

export interface PaymentOut {
  id: string;
  user_id: string;
  type: PaymentType;
  amount: number;
  bonus_amount: number;
  description: string | null;
  reference_id: string | null;
  reference_type: string | null;
  admin_id: string | null;
  created_at: string;
}

// ── Bonus & Streak ──────────────────────────────────────────────────────────

export interface BonusTransactionOut {
  id: string;
  user_id: string;
  amount: number;
  remaining_amount: number;
  reason: BonusReason;
  multiplier: number;
  description: string | null;
  expires_at: string | null;
  reference_id: string | null;
  reference_type: string | null;
  created_at: string;
}

export interface BonusSummaryOut {
  user_id: string;
  bonus_balance: number;
  streak_days: number;
  streak_multiplier: number;
}

export interface StreakOut {
  streak_days: number;
  multiplier: number;
  next_tier_at: number | null;
  streak_last_date: string | null;
}

// ── Check-In ────────────────────────────────────────────────────────────────

export interface CheckInOut {
  id: string;
  user_id: string;
  checked_in_at: string;
  admin_id: string | null;
  bonus_awarded: boolean;
  user_name: string | null;
  created_at: string;
}

export interface ScanResultOut {
  user_id: string;
  user_name: string;
  membership_level: string | null;
  membership_window: string | null;
  membership_valid: boolean;
  is_booked: boolean;
  attendance_recorded: boolean;
  message: string;
}

export interface CheckInCreate {
  user_id: string;
}

export interface ScanCreate {
  user_id: string;
  class_id: string;
}

// ── Progress & Goals ────────────────────────────────────────────────────────

export interface ProgressLogOut {
  id: string;
  user_id: string;
  log_date: string;
  weight: number | null;
  measurements: Record<string, number> | null;
  notes: string | null;
  created_at: string;
}

export interface ProgressLogCreate {
  log_date: string;
  weight?: number | null;
  measurements?: Record<string, number> | null;
  notes?: string | null;
}

export interface GoalOut {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  target_date: string | null;
  is_completed: boolean;
  created_at: string;
}

export interface GoalCreate {
  title: string;
  description?: string | null;
  target_date?: string | null;
}

export interface GoalUpdate {
  title?: string | null;
  description?: string | null;
  target_date?: string | null;
  is_completed?: boolean | null;
}

// ── Membership Options ─────────────────────────────────────────────────────

export interface MembershipOptionOut {
  level_id: string;
  level_name: string;
  level_slug: string;
  group_access: boolean;
  window_id: string;
  window_name: string;
  window_slug: string;
  start_time: string;
  end_time: string;
  duration_id: string;
  duration_name: string;
  duration_slug: string;
  period_count: number;
  discount_multiplier: string;
  base_price_per_period: number;
  total_price: number;
  total_without_discount: number;
  discount: number;
  is_featured: boolean;
  override_name: string | null;
  override_description: string | null;
}

// ── Catalog ─────────────────────────────────────────────────────────────────

export interface ServiceOut {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  price: number;
  duration_minutes: number | null;
  is_active: boolean;
  sort_order: number;
  created_at: string;
}

export interface ServicePurchaseOut {
  id: string;
  user_id: string;
  service_id: string;
  service_name: string | null;
  price_paid: number;
  bonus_paid: number;
  total_price: number;
  scheduled_at: string | null;
  status: ServicePurchaseStatus;
  notes: string | null;
  created_at: string;
}

export interface ServicePurchaseIn {
  bonus_amount?: number;
  scheduled_at?: string | null;
  user_id?: string | null;
}

export interface ProductOut {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  price: number;
  stock_quantity: number | null;
  is_active: boolean;
  sort_order: number;
  created_at: string;
}

export interface ProductPurchaseOut {
  id: string;
  user_id: string;
  product_id: string;
  product_name: string | null;
  quantity: number;
  price_per_unit: number;
  price_paid: number;
  bonus_paid: number;
  total_price: number;
  created_at: string;
}

export interface ProductPurchaseIn {
  quantity?: number;
  bonus_amount?: number;
  user_id?: string | null;
}

// ── Notifications ───────────────────────────────────────────────────────────

export interface NotificationOut {
  id: string;
  user_id: string;
  type: NotificationType;
  priority: NotificationPriority;
  title: string;
  body: string;
  entity_type: string | null;
  entity_id: string | null;
  is_read: boolean;
  created_at: string;
}

export interface UnreadCountOut {
  count: number;
}

export interface ReadAllOut {
  updated_count: number;
}

// ── Reports ─────────────────────────────────────────────────────────────────

export interface AttendanceReportOut {
  period_start: string;
  period_end: string;
  total_check_ins: number;
  unique_visitors: number;
  total_group_bookings: number;
  total_group_attended: number;
  total_group_no_shows: number;
  total_pt_sessions: number;
  total_pt_completed: number;
}

export interface SummaryReportOut {
  total_active_members: number;
  total_active_memberships: number;
  total_frozen_memberships: number;
  total_trainers: number;
  total_classes_this_month: number;
  revenue_this_month: number;
}

// ── Revenue Trend ────────────────────────────────────────────────────────────

export interface RevenueTrendOut {
  month: string;
  revenue: number;
}

// ── Revenue ──────────────────────────────────────────────────────────────────

export interface RevenueOut {
  period_start: string;
  period_end: string;
  total_revenue: number;
  membership_revenue: number;
  pt_revenue: number;
  service_revenue: number;
  product_revenue: number;
  top_ups: number;
}

// ── Admin: User CRUD ─────────────────────────────────────────────────────────

export interface UserAdminCreate {
  phone: string;
  password: string;
  first_name: string;
  last_name: string;
  gender: Gender;
  date_of_birth: string;
  email?: string | null;
  role: UserRole;
}

export interface UserAdminUpdate {
  phone?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  gender?: Gender | null;
  date_of_birth?: string | null;
  email?: string | null;
  photo_url?: string | null;
  social_links?: Record<string, string> | null;
  bio?: string | null;
  specializations?: string[] | null;
}

// ── Base Price ──────────────────────────────────────────────────────────────

export interface BasePriceOut {
  id: string;
  level_id: string;
  window_id: string;
  price: number;
  level_name: string | null;
  window_name: string | null;
  created_at: string;
  updated_at: string;
}

export interface BasePriceCreate {
  level_id: string;
  window_id: string;
  price: number;
}

// ── Club Settings ───────────────────────────────────────────────────────────

export interface ClubSettingsOut {
  checkin_bonus: number;
  max_checkin_bonus_per_day: number;
  group_class_bonus: number;
  pt_session_bonus: number;
  group_no_show_penalty: number;
  group_late_cancel_penalty: number;
  group_late_cancel_hours: number;
  pt_late_cancel_hours: number;
  streak_tier1_days: number;
  streak_tier1_multiplier: number;
  streak_max_multiplier: number;
  referral_bonus_inviter: number;
  referral_bonus_invitee: number;
  freeze_min_days: number;
  freeze_max_days: number;
  max_freezes_per_year: number;
  bonus_expiry_months: number;
  pt_package_sizes: number[];
  pt_package_validity_days: number;
  pt_session_price: number;
  period_days_male: number;
  period_days_female: number;
  trainer_base_salary: number;
  trainer_group_bonus: number;
  trainer_pt_bonus: number;
  auth_rate_limit_per_minute: number;
}

// ── Audit Log ───────────────────────────────────────────────────────────────

export interface AuditLogOut {
  id: string;
  actor_id: string;
  action: string;
  entity_type: string;
  entity_id: string;
  details: Record<string, unknown> | null;
  description: string | null;
  created_at: string;
}

// ── Admin: Salary ────────────────────────────────────────────────────────────

export interface SalaryCalculateIn {
  trainer_id: string;
  year: number;
  month: number;
}

// ── Admin: PT Session Excuse ─────────────────────────────────────────────────

export interface PTSessionExcuseIn {
  reason?: string;
}
