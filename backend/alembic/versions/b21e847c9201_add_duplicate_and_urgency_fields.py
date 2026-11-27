"""add duplicate and urgency fields to complaints

Revision ID: b21e847c9201
Revises: a08d801f7465
Create Date: 2026-11-22 23:04:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'b21e847c9201'
down_revision: Union[str, Sequence[str], None] = 'a08d801f7465'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Add urgency score, priority tier, and duplicate tracking fields to complaints table."""
    # 1. Add urgency fields
    op.add_column(
        'complaints',
        sa.Column('urgency_score', sa.Float(), nullable=False, server_default='25.0')
    )
    op.add_column(
        'complaints',
        sa.Column('priority', sa.String(length=20), nullable=False, server_default='LOW')
    )
    op.create_index(op.f('ix_complaints_priority'), 'complaints', ['priority'], unique=False)

    # 2. Add duplicate tracking fields
    op.add_column(
        'complaints',
        sa.Column('duplicate_status', sa.String(length=20), nullable=False, server_default='NONE')
    )
    op.create_index(op.f('ix_complaints_duplicate_status'), 'complaints', ['duplicate_status'], unique=False)

    op.add_column(
        'complaints',
        sa.Column('duplicate_of_id', sa.Integer(), nullable=True)
    )
    op.create_index(op.f('ix_complaints_duplicate_of_id'), 'complaints', ['duplicate_of_id'], unique=False)
    op.create_foreign_key(
        'fk_complaints_duplicate_of_id',
        'complaints',
        'complaints',
        ['duplicate_of_id'],
        ['id'],
        ondelete='SET NULL'
    )

    op.add_column(
        'complaints',
        sa.Column('duplicate_score', sa.Float(), nullable=True)
    )


def downgrade() -> None:
    """Remove urgency and duplicate tracking fields from complaints table."""
    op.drop_column('complaints', 'duplicate_score')
    op.drop_constraint('fk_complaints_duplicate_of_id', 'complaints', type_='foreignkey')
    op.drop_index(op.f('ix_complaints_duplicate_of_id'), table_name='complaints')
    op.drop_column('complaints', 'duplicate_of_id')
    op.drop_index(op.f('ix_complaints_duplicate_status'), table_name='complaints')
    op.drop_column('complaints', 'duplicate_status')
    op.drop_index(op.f('ix_complaints_priority'), table_name='complaints')
    op.drop_column('complaints', 'priority')
    op.drop_column('complaints', 'urgency_score')
