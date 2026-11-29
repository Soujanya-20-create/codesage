import logging
import threading
import time
from collections import defaultdict
from datetime import UTC, datetime
from uuid import UUID

import redis
from fastapi import Depends, HTTPException, Request, status

from app.auth.deps import get_current_user
from app.config import settings
from app.models import User

logger = logging.getLogger("reponexus.rate_limit")

_redis_client: redis.Redis | None = None
_mem_lock = threading.Lock()
_mem_counters: dict[str, tuple[int, float]] = defaultdict(lambda: (0, 0.0))


def get_redis_client() -> redis.Redis:
    global _redis_client
    if _redis_client is None:
        _redis_client = redis.from_url(
            settings.REDIS_URL,
            decode_responses=True,
            socket_connect_timeout=0.5,
            socket_timeout=0.5,
        )
    return _redis_client


def _check_memory_rate_limit(key: str, limit: int, window_seconds: int) -> None:
    now = time.monotonic()
    with _mem_lock:
        count, expires_at = _mem_counters[key]
        if now >= expires_at:
            count = 0
            expires_at = now + window_seconds
        count += 1
        _mem_counters[key] = (count, expires_at)
        retry_after = max(1, int(expires_at - now))
    if count > limit:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail={"code": "rate_limited", "message": "Rate limit exceeded"},
            headers={"Retry-After": str(retry_after)},
        )


def check_rate_limit(key: str, limit: int, window_seconds: int = 60) -> None:
    # shortcut: Redis fixed-window rate limiter with in-memory fallback in local dev
    try:
        r = get_redis_client()
        count = r.incr(key)
        if count == 1:
            r.expire(key, window_seconds)
        if count > limit:
            ttl = r.ttl(key)
            retry_after = max(
                1, ttl if isinstance(ttl, int) and ttl > 0 else window_seconds,
            )
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail={"code": "rate_limited", "message": "Rate limit exceeded"},
                headers={"Retry-After": str(retry_after)},
            )
    except HTTPException:
        raise
    except Exception as exc:
        if settings.APP_ENV in ("development", "local", "test"):
            logger.warning("Redis unavailable (%s); using in-memory rate limit", exc)
            _check_memory_rate_limit(key, limit, window_seconds)
            return
        raise


def rate_limit_auth(request: Request) -> None:
    ip = request.client.host if request.client else "unknown"
    check_rate_limit(f"rl:auth:{ip}", settings.RATE_LIMIT_AUTH_PER_MIN, 60)


def rate_limit_ai(current_user: User = Depends(get_current_user)) -> None:
    check_rate_limit(f"rl:ai:{current_user.id}", settings.RATE_LIMIT_ASK_PER_MIN, 60)


def check_daily_snapshot_quota(user_id: UUID) -> None:
    day = datetime.now(UTC).strftime("%Y-%m-%d")
    check_rate_limit(
        f"quota:snap:{user_id}:{day}", settings.DAILY_SNAPSHOT_QUOTA, 86400,
    )
