"""Initial migration

Revision ID: 001
Revises:
Create Date: 2025-01-01 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = '001'
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table('membership_levels',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('name', sa.String(100), nullable=False),
        sa.Column('slug', sa.String(50), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('group_access', sa.Boolean(), nullable=False, server_default='false'),
        sa.Column('is_active', sa.Boolean(), nullable=False, server_default='true'),
        sa.Column('sort_order', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('slug'),
    )

    op.create_table('time_windows',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('name', sa.String(100), nullable=False),
        sa.Column('slug', sa.String(50), nullable=False),
        sa.Column('start_time', sa.Time(), nullable=False),
        sa.Column('end_time', sa.Time(), nullable=False),
        sa.Column('is_full_day', sa.Boolean(), nullable=False, server_default='false'),
        sa.Column('is_active', sa.Boolean(), nullable=False, server_default='true'),
        sa.Column('sort_order', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('slug'),
    )

    op.create_table('membership_durations',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('name', sa.String(100), nullable=False),
        sa.Column('slug', sa.String(50), nullable=False),
        sa.Column('period_count', sa.Integer(), nullable=False),
        sa.Column('discount_multiplier', sa.Numeric(4, 2), nullable=False, server_default='1.00'),
        sa.Column('is_active', sa.Boolean(), nullable=False, server_default='true'),
        sa.Column('sort_order', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('slug'),
    )

    op.create_table('class_types',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('name', sa.String(100), nullable=False),
        sa.Column('slug', sa.String(50), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('is_active', sa.Boolean(), nullable=False, server_default='true'),
        sa.Column('sort_order', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('slug'),
    )

    op.create_table('services',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('name', sa.String(200), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('category', sa.String(100), nullable=True),
        sa.Column('price', sa.Integer(), nullable=False),
        sa.Column('duration_minutes', sa.Integer(), nullable=True),
        sa.Column('is_active', sa.Boolean(), nullable=False, server_default='true'),
        sa.Column('sort_order', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )

    op.create_table('products',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('name', sa.String(200), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('category', sa.String(100), nullable=True),
        sa.Column('price', sa.Integer(), nullable=False),
        sa.Column('stock_quantity', sa.Integer(), nullable=True),
        sa.Column('is_active', sa.Boolean(), nullable=False, server_default='true'),
        sa.Column('sort_order', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )

    op.create_table('club_settings',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('key', sa.String(100), nullable=False),
        sa.Column('checkin_bonus', sa.Integer(), nullable=False, server_default='25'),
        sa.Column('max_checkin_bonus_per_day', sa.Integer(), nullable=False, server_default='1'),
        sa.Column('group_class_bonus', sa.Integer(), nullable=False, server_default='50'),
        sa.Column('pt_session_bonus', sa.Integer(), nullable=False, server_default='100'),
        sa.Column('group_no_show_penalty', sa.Integer(), nullable=False, server_default='100'),
        sa.Column('group_late_cancel_penalty', sa.Integer(), nullable=False, server_default='50'),
        sa.Column('group_late_cancel_hours', sa.Integer(), nullable=False, server_default='4'),
        sa.Column('pt_late_cancel_hours', sa.Integer(), nullable=False, server_default='12'),
        sa.Column('streak_tier1_days', sa.Integer(), nullable=False, server_default='10'),
        sa.Column('streak_tier1_multiplier', sa.Integer(), nullable=False, server_default='2'),
        sa.Column('streak_max_multiplier', sa.Integer(), nullable=False, server_default='2'),
        sa.Column('referral_bonus_inviter', sa.Integer(), nullable=False, server_default='250'),
        sa.Column('referral_bonus_invitee', sa.Integer(), nullable=False, server_default='250'),
        sa.Column('freeze_min_days', sa.Integer(), nullable=False, server_default='7'),
        sa.Column('freeze_max_days', sa.Integer(), nullable=False, server_default='30'),
        sa.Column('max_freezes_per_year', sa.Integer(), nullable=False, server_default='2'),
        sa.Column('bonus_expiry_months', sa.Integer(), nullable=False, server_default='12'),
        sa.Column('pt_package_sizes', postgresql.JSON(), nullable=False, server_default='[1, 5, 10]'),
        sa.Column('pt_package_validity_days', sa.Integer(), nullable=False, server_default='60'),
        sa.Column('pt_session_price', sa.Integer(), nullable=False, server_default='3000'),
        sa.Column('period_days_male', sa.Integer(), nullable=False, server_default='30'),
        sa.Column('period_days_female', sa.Integer(), nullable=False, server_default='37'),
        sa.Column('trainer_base_salary', sa.Integer(), nullable=False, server_default='30000'),
        sa.Column('trainer_group_bonus', sa.Integer(), nullable=False, server_default='500'),
        sa.Column('trainer_pt_bonus', sa.Integer(), nullable=False, server_default='1000'),
        sa.Column('auth_rate_limit_per_minute', sa.Integer(), nullable=False, server_default='5'),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('key'),
    )

    op.create_table('users',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('phone', sa.String(20), nullable=False),
        sa.Column('email', sa.String(255), nullable=True),
        sa.Column('password_hash', sa.String(255), nullable=False),
        sa.Column('first_name', sa.String(100), nullable=False),
        sa.Column('last_name', sa.String(100), nullable=False),
        sa.Column('gender', sa.String(10), nullable=False),
        sa.Column('date_of_birth', sa.Date(), nullable=False),
        sa.Column('photo_url', sa.String(500), nullable=True),
        sa.Column('role', sa.String(20), nullable=False, server_default='client'),
        sa.Column('status', sa.String(20), nullable=False, server_default='active'),
        sa.Column('balance', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('bonus_balance', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('referral_code', sa.String(20), nullable=False),
        sa.Column('streak_days', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('streak_last_date', sa.Date(), nullable=True),
        sa.Column('show_last_name', sa.Boolean(), nullable=False, server_default='true'),
        sa.Column('show_photo', sa.Boolean(), nullable=False, server_default='true'),
        sa.Column('show_contacts', sa.Boolean(), nullable=False, server_default='false'),
        sa.Column('social_links', postgresql.JSON(), nullable=True),
        sa.Column('bio', sa.Text(), nullable=True),
        sa.Column('specializations', postgresql.JSON(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('deleted_at', sa.DateTime(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('referral_code'),
    )
    op.create_index('uix_users_phone_active', 'users', ['phone'], unique=True, postgresql_where=sa.text('deleted_at IS NULL'))

    op.create_table('base_prices',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('level_id', sa.Uuid(), sa.ForeignKey('membership_levels.id'), nullable=False),
        sa.Column('window_id', sa.Uuid(), sa.ForeignKey('time_windows.id'), nullable=False),
        sa.Column('price', sa.Integer(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('level_id', 'window_id', name='uix_base_price_level_window'),
    )

    op.create_table('membership_templates',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('name', sa.String(200), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('level_id', sa.Uuid(), sa.ForeignKey('membership_levels.id'), nullable=False),
        sa.Column('window_id', sa.Uuid(), sa.ForeignKey('time_windows.id'), nullable=False),
        sa.Column('duration_id', sa.Uuid(), sa.ForeignKey('membership_durations.id'), nullable=False),
        sa.Column('custom_price', sa.Integer(), nullable=True),
        sa.Column('is_featured', sa.Boolean(), nullable=False, server_default='false'),
        sa.Column('is_active', sa.Boolean(), nullable=False, server_default='true'),
        sa.Column('sort_order', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )

    op.create_table('memberships',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('user_id', sa.Uuid(), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('level_id', sa.Uuid(), sa.ForeignKey('membership_levels.id'), nullable=False),
        sa.Column('window_id', sa.Uuid(), sa.ForeignKey('time_windows.id'), nullable=False),
        sa.Column('duration_id', sa.Uuid(), sa.ForeignKey('membership_durations.id'), nullable=False),
        sa.Column('template_id', sa.Uuid(), sa.ForeignKey('membership_templates.id'), nullable=True),
        sa.Column('base_price_per_period', sa.Integer(), nullable=False),
        sa.Column('discount_multiplier', sa.Numeric(4, 2), nullable=False),
        sa.Column('total_price', sa.Integer(), nullable=False),
        sa.Column('money_paid', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('bonus_paid', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('period_count', sa.Integer(), nullable=False),
        sa.Column('period_days', sa.Integer(), nullable=False),
        sa.Column('current_period', sa.Integer(), nullable=False, server_default='1'),
        sa.Column('start_date', sa.Date(), nullable=False),
        sa.Column('current_period_start', sa.Date(), nullable=False),
        sa.Column('current_period_end', sa.Date(), nullable=False),
        sa.Column('end_date', sa.Date(), nullable=False),
        sa.Column('reserve', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('discount_debt', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('status', sa.String(20), nullable=False, server_default='active'),
        sa.Column('freeze_count', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_memberships_user_status', 'memberships', ['user_id', 'status'])

    op.create_table('membership_freezes',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('membership_id', sa.Uuid(), sa.ForeignKey('memberships.id'), nullable=False),
        sa.Column('start_date', sa.Date(), nullable=False),
        sa.Column('end_date', sa.Date(), nullable=False),
        sa.Column('days', sa.Integer(), nullable=False),
        sa.Column('status', sa.String(20), nullable=False, server_default='active'),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )

    op.create_table('classes',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('class_type_id', sa.Uuid(), sa.ForeignKey('class_types.id'), nullable=False),
        sa.Column('trainer_id', sa.Uuid(), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('start_time', sa.DateTime(timezone=True), nullable=False),
        sa.Column('end_time', sa.DateTime(timezone=True), nullable=False),
        sa.Column('capacity', sa.Integer(), nullable=False),
        sa.Column('location', sa.String(200), nullable=True),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('status', sa.String(20), nullable=False, server_default='scheduled'),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('deleted_at', sa.DateTime(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_classes_start_time_status', 'classes', ['start_time', 'status'])

    op.create_table('bookings',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('user_id', sa.Uuid(), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('class_id', sa.Uuid(), sa.ForeignKey('classes.id'), nullable=False),
        sa.Column('status', sa.String(20), nullable=False, server_default='confirmed'),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('uix_booking_active', 'bookings', ['user_id', 'class_id'], unique=True, postgresql_where=sa.text("status = 'confirmed'"))
    op.create_index('ix_bookings_class_status', 'bookings', ['class_id', 'status'])

    op.create_table('attendances',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('user_id', sa.Uuid(), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('class_id', sa.Uuid(), sa.ForeignKey('classes.id'), nullable=False),
        sa.Column('scanned_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('scanned_by', sa.Uuid(), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )

    op.create_table('personal_training_packages',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('user_id', sa.Uuid(), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('total_sessions', sa.Integer(), nullable=False),
        sa.Column('remaining_sessions', sa.Integer(), nullable=False),
        sa.Column('price_paid', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('bonus_paid', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('purchased_at', sa.Date(), nullable=False),
        sa.Column('expires_at', sa.Date(), nullable=False),
        sa.Column('is_active', sa.Boolean(), nullable=False, server_default='true'),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )

    op.create_table('personal_training_sessions',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('package_id', sa.Uuid(), sa.ForeignKey('personal_training_packages.id'), nullable=False),
        sa.Column('trainer_id', sa.Uuid(), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('user_id', sa.Uuid(), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('start_time', sa.DateTime(timezone=True), nullable=False),
        sa.Column('end_time', sa.DateTime(timezone=True), nullable=False),
        sa.Column('status', sa.String(20), nullable=False, server_default='scheduled'),
        sa.Column('notes', sa.Text(), nullable=True),
        sa.Column('excuse_reason', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_pt_sessions_trainer_time', 'personal_training_sessions', ['trainer_id', 'start_time'])

    op.create_table('check_ins',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('user_id', sa.Uuid(), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('checked_in_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('admin_id', sa.Uuid(), sa.ForeignKey('users.id'), nullable=True),
        sa.Column('bonus_awarded', sa.Boolean(), nullable=False, server_default='false'),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )

    op.create_table('payments',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('user_id', sa.Uuid(), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('type', sa.String(50), nullable=False),
        sa.Column('amount', sa.Integer(), nullable=False),
        sa.Column('bonus_amount', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('reference_id', sa.Uuid(), nullable=True),
        sa.Column('reference_type', sa.String(50), nullable=True),
        sa.Column('admin_id', sa.Uuid(), sa.ForeignKey('users.id'), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )

    op.create_table('bonus_transactions',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('user_id', sa.Uuid(), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('amount', sa.Integer(), nullable=False),
        sa.Column('remaining_amount', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('reason', sa.String(50), nullable=False),
        sa.Column('multiplier', sa.Integer(), nullable=False, server_default='1'),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('expires_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('reference_id', sa.Uuid(), nullable=True),
        sa.Column('reference_type', sa.String(50), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_bonus_tx_user_expires', 'bonus_transactions', ['user_id', 'expires_at'])

    op.create_table('trainer_salaries',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('trainer_id', sa.Uuid(), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('year', sa.Integer(), nullable=False),
        sa.Column('month', sa.Integer(), nullable=False),
        sa.Column('group_classes_count', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('pt_sessions_count', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('base_amount', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('group_bonus_amount', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('pt_bonus_amount', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('total_amount', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('status', sa.String(20), nullable=False, server_default='calculated'),
        sa.Column('paid_date', sa.Date(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )

    op.create_table('progress_logs',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('user_id', sa.Uuid(), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('log_date', sa.Date(), nullable=False),
        sa.Column('weight', sa.Numeric(5, 2), nullable=True),
        sa.Column('measurements', postgresql.JSON(), nullable=True),
        sa.Column('notes', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )

    op.create_table('goals',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('user_id', sa.Uuid(), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('title', sa.String(200), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('target_date', sa.Date(), nullable=True),
        sa.Column('is_completed', sa.Boolean(), nullable=False, server_default='false'),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )

    op.create_table('service_purchases',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('user_id', sa.Uuid(), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('service_id', sa.Uuid(), sa.ForeignKey('services.id'), nullable=False),
        sa.Column('price_paid', sa.Integer(), nullable=False),
        sa.Column('bonus_paid', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('total_price', sa.Integer(), nullable=False),
        sa.Column('scheduled_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('status', sa.String(20), nullable=False, server_default='purchased'),
        sa.Column('notes', sa.Text(), nullable=True),
        sa.Column('admin_id', sa.Uuid(), sa.ForeignKey('users.id'), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )

    op.create_table('product_purchases',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('user_id', sa.Uuid(), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('product_id', sa.Uuid(), sa.ForeignKey('products.id'), nullable=False),
        sa.Column('quantity', sa.Integer(), nullable=False, server_default='1'),
        sa.Column('price_per_unit', sa.Integer(), nullable=False),
        sa.Column('price_paid', sa.Integer(), nullable=False),
        sa.Column('bonus_paid', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('total_price', sa.Integer(), nullable=False),
        sa.Column('admin_id', sa.Uuid(), sa.ForeignKey('users.id'), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )

    op.create_table('audit_log',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('actor_id', sa.Uuid(), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('action', sa.String(100), nullable=False),
        sa.Column('entity_type', sa.String(100), nullable=False),
        sa.Column('entity_id', sa.Uuid(), nullable=True),
        sa.Column('details', postgresql.JSON(), nullable=True),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )

    op.create_table('referrals',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('inviter_id', sa.Uuid(), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('invitee_id', sa.Uuid(), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('invitee_id'),
    )


def downgrade() -> None:
    op.drop_table('referrals')
    op.drop_table('audit_log')
    op.drop_table('product_purchases')
    op.drop_table('service_purchases')
    op.drop_table('goals')
    op.drop_table('progress_logs')
    op.drop_table('trainer_salaries')
    op.drop_index('ix_bonus_tx_user_expires', 'bonus_transactions')
    op.drop_table('bonus_transactions')
    op.drop_table('payments')
    op.drop_table('check_ins')
    op.drop_index('ix_pt_sessions_trainer_time', 'personal_training_sessions')
    op.drop_table('personal_training_sessions')
    op.drop_table('personal_training_packages')
    op.drop_table('attendances')
    op.drop_index('uix_booking_active', 'bookings')
    op.drop_index('ix_bookings_class_status', 'bookings')
    op.drop_table('bookings')
    op.drop_index('ix_classes_start_time_status', 'classes')
    op.drop_table('classes')
    op.drop_table('membership_freezes')
    op.drop_index('ix_memberships_user_status', 'memberships')
    op.drop_table('memberships')
    op.drop_table('membership_templates')
    op.drop_table('base_prices')
    op.drop_index('uix_users_phone_active', 'users')
    op.drop_table('users')
    op.drop_table('club_settings')
    op.drop_table('products')
    op.drop_table('services')
    op.drop_table('class_types')
    op.drop_table('membership_durations')
    op.drop_table('time_windows')
    op.drop_table('membership_levels')
