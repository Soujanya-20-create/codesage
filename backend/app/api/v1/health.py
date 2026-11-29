import contextlib

from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.config import settings
from app.db import get_db
from app.engines.ai_gemini import is_ai_available, is_gemini_available
from app.engines.vector_store import get_chroma_client
from app.security.rate_limit import get_redis_client

router = APIRouter()


@router.get("/health")
def health_check(db: Session = Depends(get_db)) -> dict:
    pg_ok = False
    redis_ok = False
    chroma_ok = False

    with contextlib.suppress(Exception):
        db.execute(text("SELECT 1"))
        pg_ok = True

    with contextlib.suppress(Exception):
        redis_ok = bool(get_redis_client().ping())

    with contextlib.suppress(Exception):
        get_chroma_client().heartbeat()
        chroma_ok = True

    return {
        "status": "ok" if (pg_ok and redis_ok) else "degraded",
        "postgres": "ok" if pg_ok else "unavailable",
        "redis": "ok" if redis_ok else "unavailable",
        "chromadb": "ok" if chroma_ok else "unavailable",
        "gemini": "configured" if is_gemini_available() else "unavailable",
        "nexus_ai": "configured" if is_ai_available() else "unavailable",
        "groq": "configured" if settings.GROQ_API_KEY.strip() else "unavailable",
        "openrouter": "configured" if settings.OPENROUTER_API_KEY.strip() else "unavailable",
    }
