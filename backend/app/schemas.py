from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class StrictRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")


class ErrorDetail(BaseModel):
    code: str
    message: str
    details: dict | list | str | None = None
    request_id: str


class ErrorResponse(BaseModel):
    error: ErrorDetail


class PaginatedResponse[T](BaseModel):
    items: list[T]
    total: int
    page: int
    page_size: int


class RegisterRequest(StrictRequest):
    email: EmailStr
    password: str = Field(min_length=12, max_length=128)
    full_name: str = Field(min_length=1, max_length=120)


class LoginRequest(StrictRequest):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class VerifyEmailRequest(StrictRequest):
    token: str = Field(min_length=10)


class PasswordResetRequest(StrictRequest):
    email: EmailStr


class PasswordResetConfirm(StrictRequest):
    token: str = Field(min_length=10)
    new_password: str = Field(min_length=12, max_length=128)


class OAuthExchangeRequest(StrictRequest):
    ticket: str = Field(min_length=32, max_length=128)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    email: EmailStr
    full_name: str
    avatar_url: str | None = None
    bio: str | None = None
    github_username: str | None = None
    preferences_json: dict = {}
    is_email_verified: bool
    oauth_providers: list[str] = []
    created_at: datetime


class UserUpdateRequest(StrictRequest):
    full_name: str | None = Field(default=None, min_length=1, max_length=120)
    avatar_url: str | None = Field(default=None, max_length=512)
    bio: str | None = Field(default=None, max_length=500)
    github_username: str | None = Field(default=None, max_length=100)
    preferences_json: dict | None = None


class ChangePasswordRequest(StrictRequest):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=12, max_length=128)


class CreateProfileRequest(StrictRequest):
    email: EmailStr
    password: str = Field(min_length=12, max_length=128)
    full_name: str = Field(min_length=1, max_length=120)
    bio: str | None = Field(default=None, max_length=500)
    github_username: str | None = Field(default=None, max_length=100)


class SessionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    user_agent: str | None
    ip_address: str | None
    expires_at: datetime
    revoked_at: datetime | None
    created_at: datetime


class WorkspaceCreate(StrictRequest):
    name: str = Field(min_length=1, max_length=120)


class WorkspaceUpdate(StrictRequest):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    is_pinned: bool | None = None


class WorkspaceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    owner_id: UUID
    name: str
    slug: str
    is_pinned: bool = False
    created_at: datetime
    updated_at: datetime


class RepositoryCreate(StrictRequest):
    github_url: str = Field(min_length=19, max_length=512)


class RepositoryUpdate(StrictRequest):
    is_pinned: bool


class RepositoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    workspace_id: UUID
    github_owner: str
    github_name: str
    html_url: str
    default_branch: str
    description: str | None
    stars_count: int = 0
    forks_count: int = 0
    license_name: str | None = None
    is_public: bool
    access_mode: str
    is_pinned: bool = False
    created_at: datetime
    updated_at: datetime


class SnapshotCreate(StrictRequest):
    branch: str | None = Field(default=None, max_length=120)


class AnalysisRunResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    engine_type: str
    status: str
    engine_version: str
    summary_json: dict | None
    error_message: str | None
    completed_at: datetime | None


class SnapshotResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    repository_id: UUID
    commit_sha: str
    branch: str
    status: str
    progress_pct: int = 0
    current_step: str | None = None
    language_stats_json: dict | None = None
    file_count: int
    total_bytes: int
    error_message: str | None
    started_at: datetime | None
    completed_at: datetime | None
    created_at: datetime
    analysis_runs: list[AnalysisRunResponse] = []


class FileMetricResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    snapshot_id: UUID
    commit_sha: str
    file_path: str
    language: str
    loc: int
    cyclomatic_complexity: float
    maintainability_index: float | None
    churn_score: float
    maintenance_risk_score: float
    risk_label: str


class AIReportResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    snapshot_id: UUID
    analysis_run_id: UUID | None
    commit_sha: str
    report_type: str
    question_text: str | None
    content_markdown: str
    citations_json: list[dict]
    model_name: str
    created_at: datetime


class AskRequest(StrictRequest):
    question: str = Field(min_length=3, max_length=2000)


class CodeSymbolResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    snapshot_id: UUID
    commit_sha: str
    file_path: str
    name: str
    kind: str
    start_line: int
    end_line: int


class FileContentResponse(BaseModel):
    file_path: str
    language: str
    loc: int
    commit_sha: str
    content: str
    imports: list[str]
    symbols: list[CodeSymbolResponse]


class ImpactRequest(StrictRequest):
    file_path: str = Field(min_length=1, max_length=1024)


class CompareRequest(StrictRequest):
    snapshot_ids: list[UUID] = Field(min_length=2, max_length=5)
