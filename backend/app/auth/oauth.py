import base64
import hashlib
import json
import secrets
import threading
import time
from datetime import UTC, datetime
from urllib.parse import urlencode
from uuid import UUID

import httpx
from fastapi import HTTPException, status
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.config import settings
from app.models import OAuthAccount, User, VerificationToken, Workspace
from app.security.rate_limit import get_redis_client

_oauth_mem_lock = threading.Lock()
_oauth_mem_states: dict[str, tuple[str, float]] = {}


def _save_oauth_state(state: str, payload: str, ttl: int = 600) -> None:
    try:
        r = get_redis_client()
        r.setex(f"oauth_state:{state}", ttl, payload)
        return
    except Exception:
        pass
    with _oauth_mem_lock:
        _oauth_mem_states[state] = (payload, time.monotonic() + ttl)


def _pop_oauth_state(state: str) -> str | None:
    try:
        r = get_redis_client()
        raw = r.getdel(f"oauth_state:{state}") if hasattr(r, "getdel") else None
        if raw is None:
            raw = r.get(f"oauth_state:{state}")
            if raw:
                r.delete(f"oauth_state:{state}")
        if raw is not None:
            return raw
    except Exception:
        pass
    now = time.monotonic()
    with _oauth_mem_lock:
        item = _oauth_mem_states.pop(state, None)
    if not item:
        return None
    payload, exp = item
    return payload if now <= exp else None


def issue_oauth_ticket(user_id: UUID) -> str:
    """Hand a completed provider login to the frontend for one-time exchange."""
    ticket = secrets.token_urlsafe(32)
    # The frontend can also be asleep on Render's free tier after provider consent.
    _save_oauth_state(f"ticket:{ticket}", str(user_id), ttl=600)
    return ticket


def redeem_oauth_ticket(db: Session, ticket: str) -> User:
    raw_user_id = _pop_oauth_state(f"ticket:{ticket}")
    if not raw_user_id:
        raise HTTPException(
            status_code=400,
            detail={"code": "invalid_oauth_ticket", "message": "OAuth sign-in expired or already used"},
        )
    try:
        user = db.get(User, UUID(raw_user_id))
    except ValueError:
        user = None
    if not user:
        raise HTTPException(
            status_code=400,
            detail={"code": "invalid_oauth_ticket", "message": "OAuth sign-in expired or already used"},
        )
    return user

GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
GOOGLE_USERINFO_URL = "https://openidconnect.googleapis.com/v1/userinfo"

GITHUB_AUTH_URL = "https://github.com/login/oauth/authorize"
GITHUB_TOKEN_URL = "https://github.com/login/oauth/access_token"
GITHUB_USER_URL = "https://api.github.com/user"
GITHUB_EMAILS_URL = "https://api.github.com/user/emails"


def _pkce_pair() -> tuple[str, str]:
    verifier = secrets.token_urlsafe(48)
    digest = hashlib.sha256(verifier.encode("ascii")).digest()
    challenge = base64.urlsafe_b64encode(digest).rstrip(b"=").decode("ascii")
    return verifier, challenge


def _provider_creds(provider: str) -> tuple[str, str]:
    if provider == "google":
        cid, csec = settings.GOOGLE_CLIENT_ID, settings.GOOGLE_CLIENT_SECRET
    elif provider == "github":
        cid, csec = settings.GITHUB_CLIENT_ID, settings.GITHUB_CLIENT_SECRET
    else:
        raise HTTPException(
            status_code=404,
            detail={"code": "unknown_provider", "message": "Unsupported OAuth provider"},
        )
    if not cid or not csec:
        raise HTTPException(
            status_code=503,
            detail={
                "code": "oauth_unconfigured",
                "message": f"{provider} OAuth is not configured",
            },
        )
    return cid, csec


def get_oauth_redirect_url(provider: str) -> str:
    client_id, _ = _provider_creds(provider)
    state = secrets.token_urlsafe(32)
    verifier, challenge = _pkce_pair()
    redirect_uri = (
        f"{settings.BACKEND_URL}/api/v1/auth/oauth/{provider}/callback"
    )

    _save_oauth_state(
        state,
        json.dumps({"provider": provider, "code_verifier": verifier}),
        600,
    )

    params = {
        "client_id": client_id,
        "redirect_uri": redirect_uri,
        "response_type": "code",
        "state": state,
        "code_challenge": challenge,
        "code_challenge_method": "S256",
    }
    if provider == "google":
        params["scope"] = "openid email profile"
        params["access_type"] = "online"
        return f"{GOOGLE_AUTH_URL}?{urlencode(params)}"
    params["scope"] = "read:user user:email"
    return f"{GITHUB_AUTH_URL}?{urlencode(params)}"


def resolve_oauth_user(
    db: Session,
    provider: str,
    provider_user_id: str,
    email: str | None,
    email_verified: bool,
    full_name: str,
    avatar_url: str | None,
) -> User:
    if not email or not email_verified:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "code": "email_unverified",
                "message": "A verified email from the OAuth provider is required",
            },
        )

    normalized_email = email.strip().lower()
    existing_oauth = db.scalar(
        select(OAuthAccount).where(
            OAuthAccount.provider == provider,
            OAuthAccount.provider_user_id == provider_user_id,
        )
    )
    if existing_oauth:
        user = db.get(User, existing_oauth.user_id)
        if user:
            return user

    user = db.scalar(select(User).where(User.email == normalized_email))
    if user:
        # Reviewer Fix #1: Guard against pre-hijacking unverified local accounts
        if not user.is_email_verified:
            user.password_hash = None
            user.is_email_verified = True
            db.execute(
                update(VerificationToken)
                .where(
                    VerificationToken.user_id == user.id,
                    VerificationToken.used_at.is_(None),
                )
                .values(used_at=datetime.now(UTC))
            )
    else:
        display_name = full_name[:120] or normalized_email.split("@")[0]
        user = User(
            email=normalized_email,
            password_hash=None,
            full_name=display_name,
            avatar_url=avatar_url,
            is_email_verified=True,
        )
        db.add(user)
        db.flush()
        db.add(Workspace(
            owner_id=user.id, name="Personal Workspace", slug="personal-workspace",
        ))

    db.add(
        OAuthAccount(
            user_id=user.id,
            provider=provider,
            provider_user_id=provider_user_id,
            provider_email=normalized_email,
        )
    )
    db.commit()
    db.refresh(user)
    return user


def handle_oauth_callback(
    provider: str, code: str, state: str, db: Session,
) -> User:
    client_id, client_secret = _provider_creds(provider)
    raw = _pop_oauth_state(state)
    if not raw:
        raise HTTPException(
            status_code=400,
            detail={
                "code": "invalid_oauth_state",
                "message": "Invalid or expired OAuth state",
            },
        )

    state_data = json.loads(raw)
    if state_data.get("provider") != provider:
        raise HTTPException(
            status_code=400,
            detail={
                "code": "invalid_oauth_state",
                "message": "OAuth provider mismatch",
            },
        )

    redirect_uri = (
        f"{settings.BACKEND_URL}/api/v1/auth/oauth/{provider}/callback"
    )
    with httpx.Client(timeout=15.0) as client:
        if provider == "google":
            tok_resp = client.post(
                GOOGLE_TOKEN_URL,
                data={
                    "client_id": client_id,
                    "client_secret": client_secret,
                    "code": code,
                    "code_verifier": state_data["code_verifier"],
                    "grant_type": "authorization_code",
                    "redirect_uri": redirect_uri,
                },
            )
            tok_resp.raise_for_status()
            access_tok = tok_resp.json()["access_token"]
            profile = client.get(
                GOOGLE_USERINFO_URL,
                headers={"Authorization": f"Bearer {access_tok}"},
            ).json()
            return resolve_oauth_user(
                db,
                provider="google",
                provider_user_id=str(profile["sub"]),
                email=profile.get("email"),
                email_verified=bool(profile.get("email_verified", False)),
                full_name=profile.get("name") or "Google User",
                avatar_url=profile.get("picture"),
            )

        tok_resp = client.post(
            GITHUB_TOKEN_URL,
            headers={"Accept": "application/json"},
            data={
                "client_id": client_id,
                "client_secret": client_secret,
                "code": code,
                "code_verifier": state_data["code_verifier"],
                "redirect_uri": redirect_uri,
            },
        )
        tok_resp.raise_for_status()
        access_tok = tok_resp.json()["access_token"]
        gh_headers = {
            "Authorization": f"Bearer {access_tok}",
            "Accept": "application/vnd.github+json",
        }
        profile = client.get(GITHUB_USER_URL, headers=gh_headers).json()
        email = profile.get("email")
        email_verified = bool(email)
        if not email:
            emails = client.get(GITHUB_EMAILS_URL, headers=gh_headers).json()
            primary = next(
                (e for e in emails if e.get("primary") and e.get("verified")),
                None,
            )
            if primary:
                email = primary["email"]
                email_verified = True
        return resolve_oauth_user(
            db,
            provider="github",
            provider_user_id=str(profile["id"]),
            email=email,
            email_verified=email_verified,
            full_name=profile.get("name") or profile.get("login") or "GitHub User",
            avatar_url=profile.get("avatar_url"),
        )
