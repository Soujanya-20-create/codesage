import contextlib

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.auth.deps import (
    get_current_user,
    require_owned_repository,
    require_owned_workspace,
)
from app.config import settings
from app.db import get_db
from app.engines import github_fetch, vector_store
from app.models import FileMetric, Repository, RepoSnapshot, User, Workspace
from app.schemas import (
    CompareRequest,
    PaginatedResponse,
    RepositoryCreate,
    RepositoryResponse,
    RepositoryUpdate,
)
from app.security.url_ssrf import validate_github_url

router = APIRouter()


@router.get(
    "/workspaces/{workspace_id}/repositories",
    response_model=PaginatedResponse[RepositoryResponse],
)
def list_repositories(
    ws: Workspace = Depends(require_owned_workspace),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    total = db.scalar(
        select(func.count(Repository.id)).where(
            Repository.workspace_id == ws.id,
        )
    ) or 0
    items = list(
        db.scalars(
            select(Repository)
            .where(Repository.workspace_id == ws.id)
            .order_by(Repository.is_pinned.desc(), Repository.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
    )
    return PaginatedResponse(
        items=items, total=total, page=page, page_size=page_size,
    )


@router.post(
    "/workspaces/{workspace_id}/repositories",
    response_model=RepositoryResponse,
    status_code=status.HTTP_201_CREATED,
)
def connect_repository(
    body: RepositoryCreate,
    ws: Workspace = Depends(require_owned_workspace),
    db: Session = Depends(get_db),
):
    count = db.scalar(
        select(func.count(Repository.id)).where(
            Repository.workspace_id == ws.id,
        )
    ) or 0
    if count >= settings.MAX_REPOS_PER_WORKSPACE:
        raise HTTPException(
            status_code=429,
            detail={
                "code": "repo_quota_exceeded",
                "message": "Workspace repository quota reached",
            },
        )

    try:
        owner, name = validate_github_url(body.github_url)
        meta = github_fetch.fetch_repo_metadata(owner, name)
    except ValueError as exc:
        raise HTTPException(
            status_code=422,
            detail={"code": "invalid_github_url", "message": str(exc)},
        ) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=400,
            detail={
                "code": "github_fetch_failed",
                "message": "Could not verify public GitHub repository",
            },
        ) from exc

    existing = db.scalar(
        select(Repository).where(
            Repository.workspace_id == ws.id,
            Repository.github_owner == meta["github_owner"],
            Repository.github_name == meta["github_name"],
        )
    )
    if existing:
        raise HTTPException(
            status_code=409,
            detail={
                "code": "repository_exists",
                "message": "Repository already connected to this workspace",
            },
        )

    repo = Repository(workspace_id=ws.id, access_mode="read_only", **meta)
    db.add(repo)
    db.commit()
    db.refresh(repo)
    return repo


@router.get("/repositories/{repository_id}", response_model=RepositoryResponse)
def get_repository(repo: Repository = Depends(require_owned_repository)):
    return repo


@router.patch("/repositories/{repository_id}", response_model=RepositoryResponse)
def update_repository(
    body: RepositoryUpdate,
    repo: Repository = Depends(require_owned_repository),
    db: Session = Depends(get_db),
):
    repo.is_pinned = body.is_pinned
    db.commit()
    db.refresh(repo)
    return repo


@router.delete("/repositories/{repository_id}")
def delete_repository(
    repo: Repository = Depends(require_owned_repository),
    db: Session = Depends(get_db),
) -> dict:
    rid = str(repo.id)
    db.delete(repo)
    db.commit()
    with contextlib.suppress(Exception):
        vector_store.delete_by_scope("repository_id", rid)
    return {"message": "Repository deleted"}


@router.post("/repositories/compare")
def compare_snapshots(
    body: CompareRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> dict:
    results: list[dict] = []
    for sid in body.snapshot_ids:
        snap = db.scalar(
            select(RepoSnapshot)
            .join(Repository, RepoSnapshot.repository_id == Repository.id)
            .join(Workspace, Repository.workspace_id == Workspace.id)
            .where(
                RepoSnapshot.id == sid,
                Workspace.owner_id == current_user.id,
            )
        )
        if not snap:
            raise HTTPException(
                status_code=404,
                detail={
                    "code": "not_found",
                    "message": f"Snapshot {sid} not found",
                },
            )
        files = list(db.scalars(
            select(FileMetric).where(FileMetric.snapshot_id == snap.id),
        ))
        total_loc = sum(f.loc for f in files)
        file_count = max(len(files), 1)
        avg_cc = round(
            sum(f.cyclomatic_complexity for f in files) / file_count, 2,
        )
        high_risk_pct = round(
            100.0 * sum(1 for f in files if f.risk_label == "high") / file_count,
            1,
        )
        results.append({
            "snapshot_id": str(snap.id),
            "commit_sha": snap.commit_sha,
            "file_count": len(files),
            "total_loc": total_loc,
            "avg_complexity": avg_cc,
            "high_risk_pct": high_risk_pct,
        })
    return {"snapshots": results}
