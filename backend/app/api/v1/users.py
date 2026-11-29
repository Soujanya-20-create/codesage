import contextlib
import json
from datetime import UTC, datetime, timedelta
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.auth.deps import get_current_user
from app.auth.email import EmailDeliveryError, send_verification_email
from app.auth.passwords import hash_password, verify_password
from app.auth.tokens import generate_secure_token
from app.config import settings
from app.db import get_db
from app.engines import vector_store
from app.models import (
    OAuthAccount,
    Repository,
    RepoSnapshot,
    User,
    UserSession,
    VerificationToken,
    Workspace,
)
from app.schemas import (
    ChangePasswordRequest,
    CreateProfileRequest,
    SessionResponse,
    UserResponse,
    UserUpdateRequest,
)
from app.security.rate_limit import check_rate_limit, get_redis_client, rate_limit_auth

router = APIRouter()


@router.get("/me", response_model=UserResponse)
def get_me(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserResponse:
    providers = list(db.scalars(
        select(OAuthAccount.provider).where(OAuthAccount.user_id == current_user.id),
    ))
    return UserResponse(
        id=current_user.id,
        email=current_user.email,
        full_name=current_user.full_name,
        avatar_url=current_user.avatar_url,
        bio=current_user.bio,
        github_username=current_user.github_username,
        preferences_json=current_user.preferences_json or {},
        is_email_verified=current_user.is_email_verified,
        oauth_providers=providers,
        created_at=current_user.created_at,
    )


@router.patch("/me", response_model=UserResponse)
def update_me(
    body: UserUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserResponse:
    if body.full_name is not None:
        current_user.full_name = body.full_name.strip()
    if body.avatar_url is not None:
        current_user.avatar_url = body.avatar_url.strip() or None
    if body.bio is not None:
        current_user.bio = body.bio.strip() or None
    if body.github_username is not None:
        current_user.github_username = body.github_username.strip().lstrip("@") or None
    if body.preferences_json is not None:
        merged = dict(current_user.preferences_json or {})
        merged.update(body.preferences_json)
        current_user.preferences_json = merged
    db.commit()
    db.refresh(current_user)
    return get_me(current_user, db)


@router.post("/me/change-password")
def change_password(
    body: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    if not current_user.password_hash or not verify_password(
        body.current_password, current_user.password_hash,
    ):
        raise HTTPException(
            status_code=400,
            detail={
                "code": "invalid_password",
                "message": "Current password is incorrect",
            },
        )
    current_user.password_hash = hash_password(body.new_password)
    now = datetime.now(UTC)
    db.execute(
        update(UserSession)
        .where(UserSession.user_id == current_user.id, UserSession.revoked_at.is_(None))
        .values(revoked_at=now)
    )
    db.commit()
    return {"message": "Password updated successfully"}


@router.post("/profiles", status_code=status.HTTP_201_CREATED, dependencies=[Depends(rate_limit_auth)])
def create_profile(
    body: CreateProfileRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    email = body.email.strip().lower()
    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(
            status_code=409,
            detail={"code": "email_exists", "message": "A profile with this email already exists"},
        )
    user = User(
        email=email,
        password_hash=hash_password(body.password),
        full_name=body.full_name.strip(),
        bio=body.bio.strip() if body.bio else None,
        github_username=body.github_username.strip().lstrip("@") if body.github_username else None,
        is_email_verified=False,
    )
    db.add(user)
    db.flush()
    db.add(Workspace(owner_id=user.id, name="Personal Workspace", slug="personal-workspace"))
    raw_token, token_hash = generate_secure_token()
    db.add(VerificationToken(
        user_id=user.id,
        token_hash=token_hash,
        purpose="email_verify",
        expires_at=datetime.now(UTC) + timedelta(hours=24),
    ))
    try:
        send_verification_email(email, raw_token)
    except EmailDeliveryError as exc:
        db.rollback()
        raise HTTPException(
            status_code=503,
            detail={"code": "email_unavailable", "message": "Email service is temporarily unavailable"},
        ) from exc
    db.commit()
    return {"message": "Profile created. Verify its email address before signing in."}


@router.get("/me/quota")
def get_my_quota(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    day = datetime.now(UTC).strftime("%Y-%m-%d")
    used = 0
    with contextlib.suppress(Exception):
        val = get_redis_client().get(f"quota:snap:{current_user.id}:{day}")
        if val:
            used = int(val)
    total_snaps = db.scalar(
        select(func.count(RepoSnapshot.id))
        .join(Repository, RepoSnapshot.repository_id == Repository.id)
        .join(Workspace, Repository.workspace_id == Workspace.id)
        .where(Workspace.owner_id == current_user.id),
    ) or 0
    return {
        "daily_used": used,
        "daily_limit": settings.DAILY_SNAPSHOT_QUOTA,
        "total_snapshots": total_snaps,
        "max_repos_per_workspace": settings.MAX_REPOS_PER_WORKSPACE,
    }


@router.get("/me/export")
def export_my_profile(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    workspaces = list(db.scalars(
        select(Workspace).where(Workspace.owner_id == current_user.id),
    ))
    repos = list(db.scalars(
        select(Repository)
        .join(Workspace, Repository.workspace_id == Workspace.id)
        .where(Workspace.owner_id == current_user.id),
    ))
    payload = {
        "exported_at": datetime.now(UTC).isoformat(),
        "profile": {
            "id": str(current_user.id),
            "email": current_user.email,
            "full_name": current_user.full_name,
            "bio": current_user.bio,
            "github_username": current_user.github_username,
            "preferences": current_user.preferences_json or {},
        },
        "workspaces": [
            {"id": str(w.id), "name": w.name, "slug": w.slug, "is_pinned": w.is_pinned}
            for w in workspaces
        ],
        "repositories": [
            {
                "id": str(r.id),
                "workspace_id": str(r.workspace_id),
                "repo": f"{r.github_owner}/{r.github_name}",
                "html_url": r.html_url,
            }
            for r in repos
        ],
    }
    return Response(
        content=json.dumps(payload, indent=2),
        media_type="application/json",
        headers={"Content-Disposition": 'attachment; filename="reponexus-profile.json"'},
    )


@router.delete("/me")
def delete_me(
    response: Response,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    workspace_ids = [
        str(w)
        for w in db.scalars(
            select(Workspace.id).where(Workspace.owner_id == current_user.id),
        )
    ]
    db.delete(current_user)
    db.commit()
    for wid in workspace_ids:
        with contextlib.suppress(Exception):
            vector_store.delete_by_scope("workspace_id", wid)
    response.delete_cookie("reponexus_refresh", path="/api/v1/auth")
    return {"message": "Account deleted"}


@router.get("/me/sessions", response_model=list[SessionResponse])
def list_sessions(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[UserSession]:
    return list(db.scalars(
        select(UserSession)
        .where(UserSession.user_id == current_user.id)
        .order_by(UserSession.created_at.desc()),
    ))


@router.post("/me/sessions/revoke-all")
def revoke_all_sessions(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    now = datetime.now(UTC)
    db.execute(
        update(UserSession)
        .where(UserSession.user_id == current_user.id, UserSession.revoked_at.is_(None))
        .values(revoked_at=now)
    )
    db.commit()
    return {"message": "All active sessions revoked"}


@router.delete("/me/sessions/{session_id}")
def revoke_session(
    session_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    sess = db.scalar(
        select(UserSession).where(
            UserSession.id == session_id,
            UserSession.user_id == current_user.id,
        )
    )
    if not sess:
        raise HTTPException(
            status_code=404,
            detail={"code": "not_found", "message": "Session not found"},
        )
    sess.revoked_at = datetime.now(UTC)
    db.commit()
    return {"message": "Session revoked"}


# Keep check_rate_limit imported for future user-scoped endpoints
_ = check_rate_limit
