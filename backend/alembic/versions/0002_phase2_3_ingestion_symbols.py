"""phase 2 and 3 ingestion metadata, job progress, file contents, and symbols

Revision ID: 0002_phase2_3
Revises: 0001_initial
Create Date: 2026-11-27
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "0002_phase2_3"
down_revision = "0001_initial"
branch_labels = None
depends_on = None


def _json_type():
    return sa.JSON().with_variant(postgresql.JSONB(), "postgresql")


def upgrade() -> None:
    op.add_column("repositories", sa.Column("stars_count", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("repositories", sa.Column("forks_count", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("repositories", sa.Column("license_name", sa.String(120), nullable=True))

    op.add_column("repo_snapshots", sa.Column("progress_pct", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("repo_snapshots", sa.Column("current_step", sa.String(64), nullable=True))
    op.add_column("repo_snapshots", sa.Column("celery_task_id", sa.String(128), nullable=True))
    op.add_column("repo_snapshots", sa.Column("language_stats_json", _json_type(), nullable=True))

    op.add_column("file_metrics", sa.Column("imports_json", _json_type(), nullable=False, server_default="[]"))
    op.add_column("file_metrics", sa.Column("content_text", sa.Text(), nullable=True))

    op.create_table(
        "code_symbols",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("snapshot_id", sa.Uuid(as_uuid=True), sa.ForeignKey("repo_snapshots.id", ondelete="CASCADE"), nullable=False),
        sa.Column("commit_sha", sa.String(40), nullable=False),
        sa.Column("file_path", sa.String(1024), nullable=False),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("kind", sa.String(24), nullable=False),
        sa.Column("start_line", sa.Integer(), nullable=False),
        sa.Column("end_line", sa.Integer(), nullable=False),
    )
    op.create_index("ix_code_symbols_snapshot_name", "code_symbols", ["snapshot_id", "name"])
    op.create_index("ix_code_symbols_snapshot_file", "code_symbols", ["snapshot_id", "file_path"])


def downgrade() -> None:
    op.drop_table("code_symbols")
    op.drop_column("file_metrics", "content_text")
    op.drop_column("file_metrics", "imports_json")
    op.drop_column("repo_snapshots", "language_stats_json")
    op.drop_column("repo_snapshots", "celery_task_id")
    op.drop_column("repo_snapshots", "current_step")
    op.drop_column("repo_snapshots", "progress_pct")
    op.drop_column("repositories", "license_name")
    op.drop_column("repositories", "forks_count")
    op.drop_column("repositories", "stars_count")
