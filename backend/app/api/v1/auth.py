import logging
from datetime import UTC, datetime, timedelta

from fastapi import (
    APIRouter,
    Cookie,
    Depends,
    HTTPException,
    Request,
    Response,
    status,
)
from fastapi.responses import RedirectResponse
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.auth.email import EmailDeliveryError, send_password_reset_email, send_verification_email
from app.auth.oauth import get_oauth_redirect_url, handle_oauth_callback, issue_oauth_ticket, redeem_oauth_ticket
from app.auth.passwords import hash_password, verify_password
from app.auth.tokens import (
    create_access_token,
    generate_secure_token,
    hash_token,
)
from app.config import settings
from app.db import get_db
from app.models import User, UserSession, VerificationToken, Workspace
from app.schemas import (
    LoginRequest,
    OAuthExchangeRequest,
    PasswordResetConfirm,
    PasswordResetRequest,
    RegisterRequest,
    TokenResponse,
    VerifyEmailRequest,
)
from app.security.rate_limit import rate_limit_auth

router = APIRouter()
logger = logging.getLogger("reponexus.auth")
REFRESH_COOKIE = "reponexus_refresh"


def _set_refresh_cookie(response: Response, raw_token: str) -> None:
    is_prod = settings.APP_ENV == "production"
    response.set_cookie(
        key=REFRESH_COOKIE,
        value=raw_token,
        httponly=True,
        samesite="lax",
        secure=is_prod,
        path="/api/v1/auth",
        max_age=settings.JWT_REFRESH_TOKEN_EXPIRE_DAYS * 86400,
    )


def _create_session_and_tokens(
    db: Session, user: User, request: Request, response: Response
) -> TokenResponse:
    raw_refresh, refresh_hash = generate_secure_token()
    session = UserSession(
        user_id=user.id,
        refresh_token_hash=refresh_hash,
        user_agent=(request.headers.get("user-agent") or "")[:512] or None,
        ip_address=request.client.host if request.client else None,
        expires_at=datetime.now(UTC) + timedelta(
            days=settings.JWT_REFRESH_TOKEN_EXPIRE_DAYS
        ),
    )
    db.add(session)
    db.commit()
    _set_refresh_cookie(response, raw_refresh)
    access = create_access_token(user.id)
    expires = settings.JWT_ACCESS_TOKEN_EXPIRE_MINUTES * 60
    return TokenResponse(access_token=access, expires_in=expires)


@router.post(
    "/register",
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit_auth)],
)
def register(
    body: RegisterRequest, db: Session = Depends(get_db)
) -> dict:
    email = body.email.strip().lower()
    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(
            status_code=409,
            detail={"code": "email_exists", "message": "Email already registered"},
        )

    user = User(
        email=email,
        password_hash=hash_password(body.password),
        full_name=body.full_name.strip(),
        is_email_verified=False,
    )
    db.add(user)
    db.flush()
    db.add(Workspace(
        owner_id=user.id, name="Personal Workspace", slug="personal-workspace",
    ))

    raw_tok, tok_hash = generate_secure_token()
    db.add(
        VerificationToken(
            user_id=user.id,
            token_hash=tok_hash,
            purpose="email_verify",
            expires_at=datetime.now(UTC) + timedelta(hours=24),
        )
    )
    try:
        send_verification_email(email, raw_tok)
    except EmailDeliveryError as exc:
        db.rollback()
        raise HTTPException(
            status_code=503,
            detail={"code": "email_unavailable", "message": "Email service is temporarily unavailable"},
        ) from exc
    db.commit()
    resp: dict = {"message": "Registration successful. Please verify your email."}
    if settings.APP_ENV in ("development", "local") and not settings.SMTP_HOST:
        resp["dev_verification_token"] = raw_tok
    return resp


@router.post("/verify-email")
def verify_email(
    body: VerifyEmailRequest, db: Session = Depends(get_db)
) -> dict:
    tok_hash = hash_token(body.token)
    now = datetime.now(UTC)
    vt = db.scalar(
        select(VerificationToken).where(
            VerificationToken.token_hash == tok_hash,
            VerificationToken.purpose == "email_verify",
        )
    )
    if not vt or vt.used_at is not None or vt.expires_at.replace(tzinfo=UTC) < now:
        raise HTTPException(
            status_code=400,
            detail={
                "code": "invalid_token",
                "message": "Invalid or expired verification token",
            },
        )

    user = db.get(User, vt.user_id)
    if not user:
        raise HTTPException(
            status_code=400,
            detail={"code": "invalid_token", "message": "User not found"},
        )
    user.is_email_verified = True
    vt.used_at = now
    db.commit()
    return {"message": "Email verified"}


@router.post(
    "/login",
    response_model=TokenResponse,
    dependencies=[Depends(rate_limit_auth)],
)
def login(
    body: LoginRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> TokenResponse:
    email = body.email.strip().lower()
    user = db.scalar(select(User).where(User.email == email))
    if (
        not user
        or not user.password_hash
        or not verify_password(body.password, user.password_hash)
    ):
        raise HTTPException(
            status_code=401,
            detail={
                "code": "invalid_credentials",
                "message": "Invalid email or password",
            },
        )
    if not user.is_email_verified:
        raise HTTPException(
            status_code=403,
            detail={
                "code": "email_unverified",
                "message": "Please verify your email before logging in",
            },
        )
    return _create_session_and_tokens(db, user, request, response)


@router.post("/refresh", response_model=TokenResponse)
def refresh(
    response: Response,
    reponexus_refresh: str | None = Cookie(default=None),
    db: Session = Depends(get_db),
) -> TokenResponse:
    if not reponexus_refresh:
        raise HTTPException(
            status_code=401,
            detail={"code": "missing_refresh", "message": "Refresh token missing"},
        )
    tok_hash = hash_token(reponexus_refresh)
    now = datetime.now(UTC)
    sess = db.scalar(
        select(UserSession).where(UserSession.refresh_token_hash == tok_hash)
    )
    if not sess or sess.revoked_at is not None or sess.expires_at.replace(tzinfo=UTC) < now:
        raise HTTPException(
            status_code=401,
            detail={
                "code": "invalid_refresh",
                "message": "Session expired or revoked",
            },
        )

    new_raw, new_hash = generate_secure_token()
    sess.refresh_token_hash = new_hash
    sess.expires_at = now + timedelta(days=settings.JWT_REFRESH_TOKEN_EXPIRE_DAYS)
    db.commit()
    _set_refresh_cookie(response, new_raw)
    expires = settings.JWT_ACCESS_TOKEN_EXPIRE_MINUTES * 60
    return TokenResponse(
        access_token=create_access_token(sess.user_id), expires_in=expires,
    )


@router.post("/logout")
def logout(
    response: Response,
    reponexus_refresh: str | None = Cookie(default=None),
    db: Session = Depends(get_db),
) -> dict:
    if reponexus_refresh:
        tok_hash = hash_token(reponexus_refresh)
        sess = db.scalar(
            select(UserSession).where(
                UserSession.refresh_token_hash == tok_hash,
            )
        )
        if sess and sess.revoked_at is None:
            sess.revoked_at = datetime.now(UTC)
            db.commit()
    response.delete_cookie(REFRESH_COOKIE, path="/api/v1/auth")
    return {"message": "Logged out"}


@router.post(
    "/password-reset/request",
    status_code=status.HTTP_202_ACCEPTED,
    dependencies=[Depends(rate_limit_auth)],
)
def request_password_reset(
    body: PasswordResetRequest, db: Session = Depends(get_db)
) -> dict:
    user = db.scalar(
        select(User).where(User.email == body.email.strip().lower())
    )
    if user:
        raw_tok, tok_hash = generate_secure_token()
        db.add(
            VerificationToken(
                user_id=user.id,
                token_hash=tok_hash,
                purpose="password_reset",
                expires_at=datetime.now(UTC) + timedelta(hours=1),
            )
        )
        db.commit()
        try:
            send_password_reset_email(user.email, raw_tok)
        except EmailDeliveryError:
            # Keep the same response for existing and nonexistent addresses.
            logger.warning("Password reset email delivery failed")
    return {"message": "If an account exists, a password reset email has been sent."}


@router.post("/password-reset/confirm")
def confirm_password_reset(
    body: PasswordResetConfirm, db: Session = Depends(get_db)
) -> dict:
    tok_hash = hash_token(body.token)
    now = datetime.now(UTC)
    vt = db.scalar(
        select(VerificationToken).where(
            VerificationToken.token_hash == tok_hash,
            VerificationToken.purpose == "password_reset",
        )
    )
    if not vt or vt.used_at is not None or vt.expires_at.replace(tzinfo=UTC) < now:
        raise HTTPException(
            status_code=400,
            detail={
                "code": "invalid_token",
                "message": "Invalid or expired reset token",
            },
        )

    user = db.get(User, vt.user_id)
    if not user:
        raise HTTPException(
            status_code=400,
            detail={"code": "invalid_token", "message": "User not found"},
        )

    user.password_hash = hash_password(body.new_password)
    vt.used_at = now
    db.execute(
        update(UserSession)
        .where(UserSession.user_id == user.id, UserSession.revoked_at.is_(None))
        .values(revoked_at=now)
    )
    db.commit()
    return {"message": "Password reset successful"}


@router.get("/oauth/{provider}/login")
def oauth_login(provider: str):
    return RedirectResponse(url=get_oauth_redirect_url(provider))


@router.get("/oauth/{provider}/callback")
def oauth_callback(
    provider: str,
    request: Request,
    code: str | None = None,
    state: str | None = None,
    error: str | None = None,
    db: Session = Depends(get_db),
):
    fail_url = f"{settings.FRONTEND_URL}/login?error=oauth_failed&provider={provider}"
    if error or not code or not state:
        return RedirectResponse(url=fail_url)
    try:
        user = handle_oauth_callback(provider, code, state, db)
    except HTTPException:
        return RedirectResponse(url=fail_url)
    ticket = issue_oauth_ticket(user.id)
    ok_url = f"{settings.FRONTEND_URL}/auth/callback/{provider}#ticket={ticket}"
    return RedirectResponse(url=ok_url)


@router.post("/oauth/exchange", response_model=TokenResponse)
def oauth_exchange(
    body: OAuthExchangeRequest,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
) -> TokenResponse:
    user = redeem_oauth_ticket(db, body.ticket)
    return _create_session_and_tokens(db, user, request, response)
