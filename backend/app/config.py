from functools import lru_cache

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    APP_ENV: str = "development"
    SECRET_KEY: str = "change-me-to-a-random-64-char-hex-string"
    ALLOWED_ORIGINS: str = "http://localhost:5173"
    FRONTEND_URL: str = "http://localhost:5173"
    BACKEND_URL: str = "http://localhost:8000"

    JWT_ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    JWT_REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    JWT_ALGORITHM: str = "HS256"

    DATABASE_URL: str = "postgresql+psycopg://reponexus:password@localhost:5432/reponexus"
    REDIS_URL: str = "redis://localhost:6379/0"

    CHROMA_HOST: str = "localhost"
    CHROMA_PORT: int = 8100
    CHROMA_COLLECTION: str = "reponexus_code_chunks"

    GOOGLE_CLIENT_ID: str = ""
    GOOGLE_CLIENT_SECRET: str = ""
    GITHUB_CLIENT_ID: str = ""
    GITHUB_CLIENT_SECRET: str = ""
    GITHUB_API_TOKEN: str = ""

    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-3.5-flash"
    GROQ_API_KEY: str = ""
    GROQ_MODEL: str = "llama-3.3-70b-versatile"
    OPENROUTER_API_KEY: str = ""
    OPENROUTER_MODEL: str = "openrouter/free"

    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USERNAME: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_EMAIL: str = "noreply@reponexus.dev"
    SMTP_USE_TLS: bool = True
    SMTP_USE_SSL: bool = False
    RESEND_API_KEY: str = ""

    RATE_LIMIT_PER_MINUTE: int = 120
    RATE_LIMIT_AUTH_PER_MIN: int = 10
    RATE_LIMIT_ASK_PER_MIN: int = 40
    DAILY_SNAPSHOT_QUOTA: int = 50

    MAX_REPOS_PER_WORKSPACE: int = 20
    MAX_REPO_SIZE_MB: int = 50
    MAX_FILES_PER_SNAPSHOT: int = 2500
    MAX_FILE_SIZE_KB: int = 512
    ANALYSIS_TIMEOUT_SEC: int = 180
    ANALYSIS_EXECUTION_MODE: str = "celery"

    @property
    def max_file_bytes(self) -> int:
        return self.MAX_FILE_SIZE_KB * 1024

    @property
    def allowed_origins_list(self) -> list[str]:
        return [o.strip() for o in self.ALLOWED_ORIGINS.split(",") if o.strip()]

    @field_validator("FRONTEND_URL", "BACKEND_URL")
    @classmethod
    def strip_trailing_slash(cls, v: str) -> str:
        return v.strip().rstrip("/")

    @field_validator("SECRET_KEY")
    @classmethod
    def check_secret_key(cls, v: str, info) -> str:
        app_env = info.data.get("APP_ENV", "development")
        if app_env == "production" and (
            len(v.encode()) < 32
            or v.startswith(("change-me", "replace-with", "local-dev", "your-"))
        ):
            raise ValueError("SECRET_KEY must be at least 32 bytes and non-default in production")
        return v


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
