"""add user profile fields and workspace/repo pins

Revision ID: 0003
Revises: 0002_phase2_3
Create Date: 2026-11-28
"""

import sqlalchemy as sa
from alembic import op

revision = "0003"
down_revision = "0002_phase2_3"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("users", sa.Column("bio", sa.Text(), nullable=True))
    op.add_column("users", sa.Column("github_username", sa.String(length=100), nullable=True))
    op.add_column(
        "users",
        sa.Column("preferences_json", sa.JSON(), nullable=False, server_default=sa.text("'{}'")),
    )
    op.add_column(
        "workspaces",
        sa.Column("is_pinned", sa.Boolean(), nullable=False, server_default=sa.text("false")),
    )
    op.add_column(
        "repositories",
        sa.Column("is_pinned", sa.Boolean(), nullable=False, server_default=sa.text("false")),
    )


def downgrade() -> None:
    op.drop_column("repositories", "is_pinned")
    op.drop_column("workspaces", "is_pinned")
    op.drop_column("users", "preferences_json")
    op.drop_column("users", "github_username")
    op.drop_column("users", "bio")
