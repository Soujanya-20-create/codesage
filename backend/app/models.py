import uuid
from datetime import datetime

from sqlalchemy import (
    JSON,
    BigInteger,
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    Uuid,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship

JSONType = JSON().with_variant(JSONB(), "postgresql")


class Base(DeclarativeBase):
    pass


class User(Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4,
    )
    email: Mapped[str] = mapped_column(String(320), unique=True, nullable=False)
    password_hash: Mapped[str | None] = mapped_column(Text, nullable=True)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    avatar_url: Mapped[str | None] = mapped_column(String(512), nullable=True)
    bio: Mapped[str | None] = mapped_column(Text, nullable=True)
    github_username: Mapped[str | None] = mapped_column(String(100), nullable=True)
    preferences_json: Mapped[dict] = mapped_column(JSONType, default=dict, nullable=False)
    is_email_verified: Mapped[bool] = mapped_column(
        Boolean, default=False, nullable=False,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(),
        onupdate=func.now(), nullable=False,
    )

    oauth_accounts: Mapped[list["OAuthAccount"]] = relationship(
        back_populates="user", cascade="all, delete-orphan",
    )
    workspaces: Mapped[list["Workspace"]] = relationship(
        back_populates="owner", cascade="all, delete-orphan",
    )
    sessions: Mapped[list["UserSession"]] = relationship(
        back_populates="user", cascade="all, delete-orphan",
    )


class OAuthAccount(Base):
    __tablename__ = "oauth_accounts"
    __table_args__ = (
        UniqueConstraint(
            "provider", "provider_user_id", name="uq_oauth_provider_user",
        ),
        Index("ix_oauth_accounts_user_id", "user_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4,
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )
    provider: Mapped[str] = mapped_column(String(16), nullable=False)
    provider_user_id: Mapped[str] = mapped_column(String(255), nullable=False)
    provider_email: Mapped[str | None] = mapped_column(
        String(320), nullable=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(),
        onupdate=func.now(), nullable=False,
    )

    user: Mapped["User"] = relationship(back_populates="oauth_accounts")


class VerificationToken(Base):
    __tablename__ = "verification_tokens"
    __table_args__ = (
        Index("ix_verification_tokens_user_purpose", "user_id", "purpose"),
        Index("ix_verification_tokens_expires", "expires_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4,
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )
    token_hash: Mapped[str] = mapped_column(
        String(64), unique=True, nullable=False,
    )
    purpose: Mapped[str] = mapped_column(String(24), nullable=False)
    expires_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False,
    )
    used_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False,
    )


class UserSession(Base):
    __tablename__ = "user_sessions"
    __table_args__ = (
        Index("ix_user_sessions_user_revoked", "user_id", "revoked_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4,
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )
    refresh_token_hash: Mapped[str] = mapped_column(
        String(64), unique=True, nullable=False,
    )
    user_agent: Mapped[str | None] = mapped_column(String(512), nullable=True)
    ip_address: Mapped[str | None] = mapped_column(String(45), nullable=True)
    expires_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False,
    )
    revoked_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False,
    )

    user: Mapped["User"] = relationship(back_populates="sessions")


class Workspace(Base):
    __tablename__ = "workspaces"
    __table_args__ = (
        UniqueConstraint("owner_id", "slug", name="uq_workspace_owner_slug"),
        Index("ix_workspaces_owner_id", "owner_id"),
    )

    # shortcut: single-owner workspaces without multi-member RBAC,
    # add workspace_members table when team collaboration is requested
    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4,
    )
    owner_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    slug: Mapped[str] = mapped_column(String(140), nullable=False)
    is_pinned: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(),
        onupdate=func.now(), nullable=False,
    )

    owner: Mapped["User"] = relationship(back_populates="workspaces")
    repositories: Mapped[list["Repository"]] = relationship(
        back_populates="workspace", cascade="all, delete-orphan",
    )


class Repository(Base):
    __tablename__ = "repositories"
    __table_args__ = (
        UniqueConstraint(
            "workspace_id", "github_owner", "github_name",
            name="uq_repo_workspace_owner_name",
        ),
        Index("ix_repositories_workspace_id", "workspace_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4,
    )
    workspace_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("workspaces.id", ondelete="CASCADE"),
        nullable=False,
    )
    github_owner: Mapped[str] = mapped_column(String(100), nullable=False)
    github_name: Mapped[str] = mapped_column(String(100), nullable=False)
    html_url: Mapped[str] = mapped_column(String(512), nullable=False)
    default_branch: Mapped[str] = mapped_column(String(120), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    stars_count: Mapped[int] = mapped_column(
        Integer, default=0, nullable=False,
    )
    forks_count: Mapped[int] = mapped_column(
        Integer, default=0, nullable=False,
    )
    license_name: Mapped[str | None] = mapped_column(
        String(120), nullable=True,
    )
    is_public: Mapped[bool] = mapped_column(
        Boolean, default=True, nullable=False,
    )
    access_mode: Mapped[str] = mapped_column(
        String(16), default="read_only", nullable=False,
    )
    is_pinned: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(),
        onupdate=func.now(), nullable=False,
    )

    workspace: Mapped["Workspace"] = relationship(back_populates="repositories")
    snapshots: Mapped[list["RepoSnapshot"]] = relationship(
        back_populates="repository", cascade="all, delete-orphan",
    )


class RepoSnapshot(Base):
    __tablename__ = "repo_snapshots"
    __table_args__ = (
        UniqueConstraint(
            "repository_id", "commit_sha", name="uq_snapshot_repo_sha",
        ),
        Index(
            "ix_repo_snapshots_repo_created", "repository_id", "created_at",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4,
    )
    repository_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("repositories.id", ondelete="CASCADE"),
        nullable=False,
    )
    commit_sha: Mapped[str] = mapped_column(String(40), nullable=False)
    branch: Mapped[str] = mapped_column(String(120), nullable=False)
    status: Mapped[str] = mapped_column(
        String(24), default="queued", nullable=False,
    )
    progress_pct: Mapped[int] = mapped_column(
        Integer, default=0, nullable=False,
    )
    current_step: Mapped[str | None] = mapped_column(
        String(64), nullable=True,
    )
    celery_task_id: Mapped[str | None] = mapped_column(
        String(128), nullable=True,
    )
    language_stats_json: Mapped[dict | None] = mapped_column(
        JSONType, nullable=True,
    )
    file_count: Mapped[int] = mapped_column(
        Integer, default=0, nullable=False,
    )
    total_bytes: Mapped[int] = mapped_column(
        BigInteger, default=0, nullable=False,
    )
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    started_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True,
    )
    completed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(),
        onupdate=func.now(), nullable=False,
    )

    repository: Mapped["Repository"] = relationship(back_populates="snapshots")
    analysis_runs: Mapped[list["AnalysisRun"]] = relationship(
        back_populates="snapshot", cascade="all, delete-orphan",
    )
    file_metrics: Mapped[list["FileMetric"]] = relationship(
        back_populates="snapshot", cascade="all, delete-orphan",
    )
    ai_reports: Mapped[list["AIReport"]] = relationship(
        back_populates="snapshot", cascade="all, delete-orphan",
    )
    code_symbols: Mapped[list["CodeSymbol"]] = relationship(
        cascade="all, delete-orphan",
    )


class AnalysisRun(Base):
    __tablename__ = "analysis_runs"
    __table_args__ = (
        Index(
            "ix_analysis_runs_snapshot_engine", "snapshot_id", "engine_type",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4,
    )
    snapshot_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("repo_snapshots.id", ondelete="CASCADE"),
        nullable=False,
    )
    commit_sha: Mapped[str] = mapped_column(String(40), nullable=False)
    engine_type: Mapped[str] = mapped_column(String(16), nullable=False)
    status: Mapped[str] = mapped_column(
        String(24), default="queued", nullable=False,
    )
    engine_version: Mapped[str] = mapped_column(String(32), nullable=False)
    summary_json: Mapped[dict | None] = mapped_column(
        JSONType, nullable=True,
    )
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(),
        onupdate=func.now(), nullable=False,
    )
    completed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True,
    )

    snapshot: Mapped["RepoSnapshot"] = relationship(
        back_populates="analysis_runs",
    )


class FileMetric(Base):
    __tablename__ = "file_metrics"
    __table_args__ = (
        UniqueConstraint(
            "snapshot_id", "file_path", name="uq_file_metric_snapshot_path",
        ),
        Index(
            "ix_file_metrics_snapshot_risk",
            "snapshot_id", "maintenance_risk_score",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4,
    )
    snapshot_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("repo_snapshots.id", ondelete="CASCADE"),
        nullable=False,
    )
    commit_sha: Mapped[str] = mapped_column(String(40), nullable=False)
    file_path: Mapped[str] = mapped_column(String(1024), nullable=False)
    language: Mapped[str] = mapped_column(String(40), nullable=False)
    loc: Mapped[int] = mapped_column(Integer, nullable=False)
    cyclomatic_complexity: Mapped[float] = mapped_column(
        Float, nullable=False,
    )
    maintainability_index: Mapped[float | None] = mapped_column(
        Float, nullable=True,
    )
    churn_score: Mapped[float] = mapped_column(
        Float, default=0.0, nullable=False,
    )
    maintenance_risk_score: Mapped[float] = mapped_column(
        Float, nullable=False,
    )
    risk_label: Mapped[str] = mapped_column(String(16), nullable=False)
    imports_json: Mapped[list] = mapped_column(
        JSONType, default=list, nullable=False,
    )
    content_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False,
    )

    snapshot: Mapped["RepoSnapshot"] = relationship(
        back_populates="file_metrics",
    )


class CodeSymbol(Base):
    __tablename__ = "code_symbols"
    __table_args__ = (
        Index("ix_code_symbols_snapshot_name", "snapshot_id", "name"),
        Index("ix_code_symbols_snapshot_file", "snapshot_id", "file_path"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4,
    )
    snapshot_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("repo_snapshots.id", ondelete="CASCADE"),
        nullable=False,
    )
    commit_sha: Mapped[str] = mapped_column(String(40), nullable=False)
    file_path: Mapped[str] = mapped_column(String(1024), nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    kind: Mapped[str] = mapped_column(String(24), nullable=False)
    start_line: Mapped[int] = mapped_column(Integer, nullable=False)
    end_line: Mapped[int] = mapped_column(Integer, nullable=False)


class AIReport(Base):
    __tablename__ = "ai_reports"
    __table_args__ = (
        Index(
            "ix_ai_reports_snapshot_type_created",
            "snapshot_id", "report_type", "created_at",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True), primary_key=True, default=uuid.uuid4,
    )
    snapshot_id: Mapped[uuid.UUID] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("repo_snapshots.id", ondelete="CASCADE"),
        nullable=False,
    )
    # Nullable for on-demand 'qa' reports without a prior AI analysis run
    analysis_run_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid(as_uuid=True),
        ForeignKey("analysis_runs.id", ondelete="CASCADE"),
        nullable=True,
    )
    commit_sha: Mapped[str] = mapped_column(String(40), nullable=False)
    report_type: Mapped[str] = mapped_column(String(24), nullable=False)
    prompt_hash: Mapped[str | None] = mapped_column(
        String(64), nullable=True,
    )
    question_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    content_markdown: Mapped[str] = mapped_column(Text, nullable=False)
    citations_json: Mapped[list] = mapped_column(
        JSONType, default=list, nullable=False,
    )
    model_name: Mapped[str] = mapped_column(String(64), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False,
    )

    snapshot: Mapped["RepoSnapshot"] = relationship(
        back_populates="ai_reports",
    )
