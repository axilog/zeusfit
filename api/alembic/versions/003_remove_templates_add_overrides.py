"""remove membership_templates, add price_overrides

Revision ID: 003
Revises: 48224d263177
Create Date: 2026-03-29

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID


revision: str = '003'
down_revision: Union[str, None] = '48224d263177'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. Create price_overrides table
    op.create_table(
        'price_overrides',
        sa.Column('id', UUID(as_uuid=True), nullable=False),
        sa.Column('level_id', UUID(as_uuid=True), nullable=False),
        sa.Column('window_id', UUID(as_uuid=True), nullable=False),
        sa.Column('duration_id', UUID(as_uuid=True), nullable=False),
        sa.Column('custom_price', sa.Integer(), nullable=True),
        sa.Column('is_featured', sa.Boolean(), nullable=False, server_default='false'),
        sa.Column('is_active', sa.Boolean(), nullable=False, server_default='true'),
        sa.Column('sort_order', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('name', sa.String(200), nullable=True),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(['level_id'], ['membership_levels.id']),
        sa.ForeignKeyConstraint(['window_id'], ['time_windows.id']),
        sa.ForeignKeyConstraint(['duration_id'], ['membership_durations.id']),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('level_id', 'window_id', 'duration_id', name='uq_price_override_combo'),
    )

    # 2. Migrate data from membership_templates → price_overrides
    op.execute("""
        INSERT INTO price_overrides (id, level_id, window_id, duration_id, custom_price, is_featured, is_active, sort_order, name, description, created_at, updated_at)
        SELECT id, level_id, window_id, duration_id, custom_price, is_featured, is_active, sort_order, name, description, created_at, updated_at
        FROM membership_templates
        ON CONFLICT (level_id, window_id, duration_id) DO NOTHING
    """)

    # 3. Drop template_id FK from memberships
    op.drop_constraint('memberships_template_id_fkey', 'memberships', type_='foreignkey')
    op.drop_column('memberships', 'template_id')

    # 4. Drop membership_templates table
    op.drop_table('membership_templates')


def downgrade() -> None:
    # 1. Recreate membership_templates
    op.create_table(
        'membership_templates',
        sa.Column('id', UUID(as_uuid=True), nullable=False),
        sa.Column('name', sa.String(200), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('level_id', UUID(as_uuid=True), nullable=False),
        sa.Column('window_id', UUID(as_uuid=True), nullable=False),
        sa.Column('duration_id', UUID(as_uuid=True), nullable=False),
        sa.Column('custom_price', sa.Integer(), nullable=True),
        sa.Column('is_featured', sa.Boolean(), nullable=False, server_default='false'),
        sa.Column('is_active', sa.Boolean(), nullable=False, server_default='true'),
        sa.Column('sort_order', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(['level_id'], ['membership_levels.id']),
        sa.ForeignKeyConstraint(['window_id'], ['time_windows.id']),
        sa.ForeignKeyConstraint(['duration_id'], ['membership_durations.id']),
        sa.PrimaryKeyConstraint('id'),
    )

    # 2. Add back template_id to memberships
    op.add_column('memberships', sa.Column('template_id', UUID(as_uuid=True), nullable=True))
    op.create_foreign_key('memberships_template_id_fkey', 'memberships', 'membership_templates', ['template_id'], ['id'])

    # 3. Drop price_overrides
    op.drop_table('price_overrides')
