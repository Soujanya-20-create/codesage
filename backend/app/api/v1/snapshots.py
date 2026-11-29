import contextlib
import hashlib
import threading

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.auth.deps import (
    get_current_user,
    require_owned_repository,
    require_owned_snapshot,
)
from app.config import settings
from app.db import get_db
from app.engines import (
    ai_gemini,
    dependency_graph,
    github_fetch,
    hybrid_rag,
    onboarding,
    reporting,
    security_scan,
    vector_store,
)
from app.models import (
    AIReport,
    AnalysisRun,
    CodeSymbol,
    FileMetric,
    Repository,
    RepoSnapshot,
    User,
)
from app.schemas import (
    AIReportResponse,
    AskRequest,
    CodeSymbolResponse,
    FileContentResponse,
    FileMetricResponse,
    ImpactRequest,
    PaginatedResponse,
    SnapshotCreate,
    SnapshotResponse,
)
from app.security.rate_limit import check_daily_snapshot_quota, rate_limit_ai
from app.tasks.analyze_snapshot import analyze_snapshot_task
from app.tasks.celery_app import celery_app

router = APIRouter()

_SORT_ALLOWLIST = {
    "maintenance_risk_score": FileMetric.maintenance_risk_score,
    "cyclomatic_complexity": FileMetric.cyclomatic_complexity,
    "loc": FileMetric.loc,
    "churn_score": FileMetric.churn_score,
    "file_path": FileMetric.file_path,
}
_INLINE_ANALYSIS_LOCK = threading.Lock()


def _run_inline_analysis(snapshot_id: str) -> None:
    # A free web service has no separate worker. Keep one analysis at a time
    # to bound memory use while still returning from the request immediately.
    with _INLINE_ANALYSIS_LOCK:
        analyze_snapshot_task.run(snapshot_id)


@router.get(
    "/repositories/{repository_id}/snapshots",
    response_model=PaginatedResponse[SnapshotResponse],
)
def list_snapshots(
    repo: Repository = Depends(require_owned_repository),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    total = db.scalar(
        select(func.count(RepoSnapshot.id)).where(
            RepoSnapshot.repository_id == repo.id,
        )
    ) or 0
    items = list(
        db.scalars(
            select(RepoSnapshot)
            .where(RepoSnapshot.repository_id == repo.id)
            .order_by(RepoSnapshot.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
    )
    return PaginatedResponse(
        items=items, total=total, page=page, page_size=page_size,
    )


def _enqueue_snapshot_task(snapshot_id: str) -> str | None:
    if settings.ANALYSIS_EXECUTION_MODE == "inline":
        threading.Thread(
            target=_run_inline_analysis,
            args=(snapshot_id,),
            daemon=True,
            name=f"analysis-{snapshot_id[:8]}",
        ).start()
        return "inline-thread"
    try:
        task = analyze_snapshot_task.delay(snapshot_id)
        return getattr(task, "id", None)
    except Exception:
        if settings.APP_ENV in ("development", "local"):
            threading.Thread(
                target=_run_inline_analysis,
                args=(snapshot_id,),
                daemon=True,
                name=f"analysis-{snapshot_id[:8]}",
            ).start()
            return "local-thread"
        raise


def _queue_snapshot(db: Session, snap: RepoSnapshot) -> RepoSnapshot:
    # The worker can start as soon as delay() returns. Persist the queued state first.
    snap.status = "queued"
    snap.progress_pct = 0
    snap.current_step = "queued"
    snap.error_message = None
    snap.completed_at = None
    snap.celery_task_id = None
    db.commit()
    db.refresh(snap)
    try:
        task_id = _enqueue_snapshot_task(str(snap.id))
    except Exception as exc:
        snap.status = "failed"
        snap.current_step = "failed"
        snap.error_message = "Analysis queue unavailable"
        db.commit()
        raise HTTPException(
            status_code=503,
            detail={"code": "analysis_queue_unavailable", "message": "Analysis queue is unavailable"},
        ) from exc
    snap.celery_task_id = task_id
    db.commit()
    db.refresh(snap)
    return snap


@router.post(
    "/repositories/{repository_id}/snapshots",
    response_model=SnapshotResponse,
    status_code=status.HTTP_202_ACCEPTED,
)
def trigger_snapshot(
    body: SnapshotCreate,
    repo: Repository = Depends(require_owned_repository),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    check_daily_snapshot_quota(current_user.id)
    branch = body.branch or repo.default_branch
    try:
        commit_sha = github_fetch.resolve_head_sha(
            repo.github_owner, repo.github_name, branch,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=400,
            detail={
                "code": "branch_resolve_failed",
                "message": "Could not resolve branch HEAD commit SHA",
            },
        ) from exc

    existing = db.scalar(
        select(RepoSnapshot).where(
            RepoSnapshot.repository_id == repo.id,
            RepoSnapshot.commit_sha == commit_sha,
        )
    )
    if existing:
        if existing.status in ("failed", "cancelled"):
            return _queue_snapshot(db, existing)
        return existing

    snap = RepoSnapshot(
        repository_id=repo.id,
        commit_sha=commit_sha,
        branch=branch,
        status="queued",
        progress_pct=0,
        current_step="queued",
    )
    db.add(snap)
    db.commit()
    db.refresh(snap)
    return _queue_snapshot(db, snap)


@router.post("/snapshots/{snapshot_id}/cancel", response_model=SnapshotResponse)
def cancel_snapshot(
    snap: RepoSnapshot = Depends(require_owned_snapshot),
    db: Session = Depends(get_db),
):
    if snap.status in ("queued", "ingesting", "analyzing"):
        if snap.celery_task_id and snap.celery_task_id not in ("inline-thread", "local-thread"):
            celery_app.control.revoke(snap.celery_task_id, terminate=False)
        snap.status = "cancelled"
        snap.current_step = "cancelled"
        db.commit()
        db.refresh(snap)
    return snap


@router.post(
    "/snapshots/{snapshot_id}/retry",
    response_model=SnapshotResponse,
    status_code=status.HTTP_202_ACCEPTED,
)
def retry_snapshot(
    snap: RepoSnapshot = Depends(require_owned_snapshot),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if snap.status not in ("failed", "cancelled"):
        raise HTTPException(
            status_code=409,
            detail={
                "code": "cannot_retry",
                "message": "Only failed or cancelled snapshots can be retried",
            },
        )
    check_daily_snapshot_quota(current_user.id)
    return _queue_snapshot(db, snap)


@router.get("/snapshots/{snapshot_id}", response_model=SnapshotResponse)
def get_snapshot(snap: RepoSnapshot = Depends(require_owned_snapshot)):
    return snap


@router.delete("/snapshots/{snapshot_id}")
def delete_snapshot(
    snap: RepoSnapshot = Depends(require_owned_snapshot),
    db: Session = Depends(get_db),
) -> dict:
    sid = str(snap.id)
    db.delete(snap)
    db.commit()
    with contextlib.suppress(Exception):
        vector_store.delete_by_scope("snapshot_id", sid)
    return {"message": "Snapshot deleted"}


@router.get(
    "/snapshots/{snapshot_id}/files",
    response_model=PaginatedResponse[FileMetricResponse],
)
def list_snapshot_files(
    snap: RepoSnapshot = Depends(require_owned_snapshot),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    sort_by: str = Query("maintenance_risk_score"),
    risk_label: str | None = Query(None),
    db: Session = Depends(get_db),
):
    if sort_by not in _SORT_ALLOWLIST:
        raise HTTPException(
            status_code=422,
            detail={
                "code": "invalid_sort_by",
                "message": f"Unsupported sort_by field: {sort_by}",
            },
        )

    stmt = select(FileMetric).where(FileMetric.snapshot_id == snap.id)
    count_stmt = select(func.count(FileMetric.id)).where(
        FileMetric.snapshot_id == snap.id,
    )
    if risk_label:
        stmt = stmt.where(FileMetric.risk_label == risk_label)
        count_stmt = count_stmt.where(FileMetric.risk_label == risk_label)

    total = db.scalar(count_stmt) or 0
    order_col = _SORT_ALLOWLIST[sort_by]
    order_expr = order_col.asc() if sort_by == "file_path" else order_col.desc()
    items = list(db.scalars(
        stmt.order_by(order_expr)
        .offset((page - 1) * page_size)
        .limit(page_size)
    ))
    return PaginatedResponse(
        items=items, total=total, page=page, page_size=page_size,
    )


@router.get(
    "/snapshots/{snapshot_id}/files/content",
    response_model=FileContentResponse,
)
def get_snapshot_file_content(
    path: str = Query(..., min_length=1, max_length=1024),
    snap: RepoSnapshot = Depends(require_owned_snapshot),
    db: Session = Depends(get_db),
):
    fm = db.scalar(
        select(FileMetric).where(
            FileMetric.snapshot_id == snap.id, FileMetric.file_path == path,
        )
    )
    if not fm:
        raise HTTPException(
            status_code=404,
            detail={"code": "not_found", "message": "File not found in snapshot"},
        )
    syms = list(db.scalars(
        select(CodeSymbol)
        .where(CodeSymbol.snapshot_id == snap.id, CodeSymbol.file_path == path)
        .order_by(CodeSymbol.start_line)
    ))
    return FileContentResponse(
        file_path=fm.file_path,
        language=fm.language,
        loc=fm.loc,
        commit_sha=fm.commit_sha,
        content=fm.content_text or "",
        imports=fm.imports_json or [],
        symbols=syms,
    )


@router.get(
    "/snapshots/{snapshot_id}/symbols",
    response_model=PaginatedResponse[CodeSymbolResponse],
)
def list_snapshot_symbols(
    snap: RepoSnapshot = Depends(require_owned_snapshot),
    q: str | None = Query(None, max_length=120),
    page: int = Query(1, ge=1),
    page_size: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
):
    stmt = select(CodeSymbol).where(CodeSymbol.snapshot_id == snap.id)
    count_stmt = select(func.count(CodeSymbol.id)).where(
        CodeSymbol.snapshot_id == snap.id,
    )
    if q:
        stmt = stmt.where(CodeSymbol.name.ilike(f"%{q}%"))
        count_stmt = count_stmt.where(CodeSymbol.name.ilike(f"%{q}%"))
    total = db.scalar(count_stmt) or 0
    items = list(db.scalars(
        stmt.order_by(CodeSymbol.file_path, CodeSymbol.start_line)
        .offset((page - 1) * page_size)
        .limit(page_size)
    ))
    return PaginatedResponse(
        items=items, total=total, page=page, page_size=page_size,
    )


@router.get(
    "/snapshots/{snapshot_id}/reports",
    response_model=PaginatedResponse[AIReportResponse],
)
def list_snapshot_reports(
    snap: RepoSnapshot = Depends(require_owned_snapshot),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):
    total = db.scalar(
        select(func.count(AIReport.id)).where(AIReport.snapshot_id == snap.id)
    ) or 0
    items = list(
        db.scalars(
            select(AIReport)
            .where(AIReport.snapshot_id == snap.id)
            .order_by(AIReport.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
    )
    return PaginatedResponse(
        items=items, total=total, page=page, page_size=page_size,
    )


@router.post(
    "/snapshots/{snapshot_id}/ai-summary",
    response_model=AIReportResponse,
    dependencies=[Depends(rate_limit_ai)],
)
def generate_ai_summary(
    snap: RepoSnapshot = Depends(require_owned_snapshot),
    db: Session = Depends(get_db),
):
    if not ai_gemini.is_ai_available():
        raise HTTPException(
            status_code=503,
            detail={
                "code": "ai_unavailable",
                "message": "Gemini API is not configured or unavailable",
            },
        )
    repo = db.get(Repository, snap.repository_id)
    chunks = vector_store.query_chunks(
        str(snap.id), snap.commit_sha,
        "application architecture entry points core modules",
        n_results=8,
    )
    try:
        repo_full = f"{repo.github_owner}/{repo.github_name}"
        res = ai_gemini.generate_architecture_summary(
            chunks, repo_full, snap.commit_sha,
        )
    except ai_gemini.GeminiUnavailableError as exc:
        raise HTTPException(
            status_code=503,
            detail={"code": "ai_unavailable", "message": str(exc)},
        ) from exc

    run = AnalysisRun(
        snapshot_id=snap.id,
        commit_sha=snap.commit_sha,
        engine_type="ai",
        status="completed",
        engine_version="0.1.0",
    )
    db.add(run)
    db.flush()
    prompt_hash = hashlib.sha256(snap.commit_sha.encode()).hexdigest()
    report = AIReport(
        snapshot_id=snap.id,
        analysis_run_id=run.id,
        commit_sha=snap.commit_sha,
        report_type="architecture",
        prompt_hash=prompt_hash,
        content_markdown=res["content_markdown"],
        citations_json=res["citations"],
        model_name=res["model_name"],
    )
    db.add(report)
    db.commit()
    db.refresh(report)
    return report


@router.post(
    "/snapshots/{snapshot_id}/ask",
    response_model=AIReportResponse,
    dependencies=[Depends(rate_limit_ai)],
)
def ask_snapshot_question(
    body: AskRequest,
    snap: RepoSnapshot = Depends(require_owned_snapshot),
    db: Session = Depends(get_db),
):
    if not ai_gemini.is_ai_available():
        raise HTTPException(
            status_code=503,
            detail={
                "code": "ai_unavailable",
                "message": "Gemini API is not configured or unavailable",
            },
        )

    file_rows = list(db.scalars(
        select(FileMetric).where(FileMetric.snapshot_id == snap.id),
    ))
    file_dicts = [
        {
            "file_path": f.file_path,
            "language": f.language,
            "loc": f.loc,
            "content_text": f.content_text,
        }
        for f in file_rows
    ]
    file_loc_map = {f.file_path: f.loc for f in file_rows}
    chunks = hybrid_rag.retrieve_hybrid(
        str(snap.id), snap.commit_sha, body.question, file_dicts, top_k=8,
    )

    try:
        res = ai_gemini.ask_grounded_question(
            body.question, chunks, snap.commit_sha,
        )
    except ai_gemini.GeminiUnavailableError as exc:
        raise HTTPException(
            status_code=503,
            detail={"code": "ai_unavailable", "message": str(exc)},
        ) from exc

    verified_citations = hybrid_rag.verify_citations(
        res["citations"], file_loc_map,
    )
    prompt_hash = hashlib.sha256(body.question.encode()).hexdigest()
    report = AIReport(
        snapshot_id=snap.id,
        analysis_run_id=None,
        commit_sha=snap.commit_sha,
        report_type="qa",
        prompt_hash=prompt_hash,
        question_text=body.question,
        content_markdown=res["answer"],
        citations_json=verified_citations,
        model_name=res["model_name"],
    )
    db.add(report)
    db.commit()
    db.refresh(report)
    return report


def _snapshot_file_dicts(db: Session, snap: RepoSnapshot) -> list[dict]:
    rows = list(db.scalars(
        select(FileMetric).where(FileMetric.snapshot_id == snap.id),
    ))
    return [
        {
            "file_path": f.file_path,
            "language": f.language,
            "loc": f.loc,
            "cyclomatic_complexity": f.cyclomatic_complexity,
            "maintainability_index": f.maintainability_index,
            "churn_score": f.churn_score,
            "maintenance_risk_score": f.maintenance_risk_score,
            "risk_label": f.risk_label,
            "imports_json": f.imports_json or [],
            "content_text": f.content_text or "",
        }
        for f in rows
    ]


def _snapshot_security_findings(db: Session, snap: RepoSnapshot, files: list[dict]) -> tuple[int, list[dict]]:
    run = db.scalar(
        select(AnalysisRun)
        .where(AnalysisRun.snapshot_id == snap.id, AnalysisRun.engine_type == "security")
        .order_by(AnalysisRun.created_at.desc())
    )
    if run and run.summary_json is not None:
        findings = run.summary_json.get("findings", [])
        return run.summary_json.get("finding_count", len(findings)), findings
    findings = security_scan.scan_snapshot_security(files)
    return len(findings), findings


@router.get("/snapshots/{snapshot_id}/graph")
def get_snapshot_dependency_graph(
    snap: RepoSnapshot = Depends(require_owned_snapshot),
    db: Session = Depends(get_db),
) -> dict:
    return dependency_graph.build_dependency_graph(
        _snapshot_file_dicts(db, snap),
    )


@router.post("/snapshots/{snapshot_id}/impact")
def analyze_snapshot_impact(
    body: ImpactRequest,
    snap: RepoSnapshot = Depends(require_owned_snapshot),
    db: Session = Depends(get_db),
) -> dict:
    return dependency_graph.analyze_change_impact(
        body.file_path, _snapshot_file_dicts(db, snap),
    )


@router.get("/snapshots/{snapshot_id}/maintenance")
def get_snapshot_maintenance(
    snap: RepoSnapshot = Depends(require_owned_snapshot),
    db: Session = Depends(get_db),
) -> dict:
    return reporting.compute_maintenance_ranking(
        _snapshot_file_dicts(db, snap),
    )


@router.get("/snapshots/{snapshot_id}/security")
def get_snapshot_security(
    snap: RepoSnapshot = Depends(require_owned_snapshot),
    db: Session = Depends(get_db),
) -> dict:
    total, findings = _snapshot_security_findings(db, snap, _snapshot_file_dicts(db, snap))
    return {"total": total, "items": findings}


@router.get("/snapshots/{snapshot_id}/onboarding")
def get_snapshot_onboarding(
    snap: RepoSnapshot = Depends(require_owned_snapshot),
    db: Session = Depends(get_db),
) -> dict:
    repo = db.get(Repository, snap.repository_id)
    files = _snapshot_file_dicts(db, snap)
    graph = dependency_graph.build_dependency_graph(files)
    repo_name = (
        f"{repo.github_owner}/{repo.github_name}"
        if repo
        else str(snap.repository_id)
    )
    return onboarding.generate_onboarding_roadmap(repo_name, files, graph)


@router.get("/snapshots/{snapshot_id}/export")
def export_snapshot(
    snap: RepoSnapshot = Depends(require_owned_snapshot),
    format: str = Query("markdown", pattern="^(json|markdown|csv)$"),
    db: Session = Depends(get_db),
):
    files = _snapshot_file_dicts(db, snap)
    _, findings = _snapshot_security_findings(db, snap, files)
    for f in files:
        f.pop("content_text", None)
    body, media_type = reporting.export_snapshot_report(
        {
            "id": snap.id,
            "commit_sha": snap.commit_sha,
            "branch": snap.branch,
        },
        files,
        findings,
        format,
    )
    ext = "md" if format == "markdown" else format
    fname = f"reponexus-{snap.commit_sha[:8]}.{ext}"
    return Response(
        content=body,
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{fname}"'},
    )
