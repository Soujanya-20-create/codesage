from collections import defaultdict, deque
from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth.deps import get_current_user, require_owned_snapshot, require_owned_workspace
from app.db import get_db
from app.engines.ai_gemini import GeminiUnavailableError, _generate, is_ai_available
from app.models import (
    AnalysisRun,
    FileMetric,
    Repository,
    RepoSnapshot,
    User,
    Workspace,
)
from app.security.rate_limit import rate_limit_ai

router = APIRouter()


@router.get("/snapshots/{snapshot_id}/diff")
def snapshot_diff(
    compare_to: str | None = Query(default=None),
    snap: RepoSnapshot = Depends(require_owned_snapshot),
    db: Session = Depends(get_db),
) -> dict:
    """Compare this snapshot against a prior snapshot of the same repository."""
    if compare_to:
        other = db.get(RepoSnapshot, compare_to)
        if not other or other.repository_id != snap.repository_id:
            raise HTTPException(
                status_code=404,
                detail={"code": "not_found", "message": "Comparison snapshot not found"},
            )
    else:
        other = db.scalar(
            select(RepoSnapshot)
            .where(
                RepoSnapshot.repository_id == snap.repository_id,
                RepoSnapshot.id != snap.id,
            )
            .order_by(RepoSnapshot.created_at.desc())
        )

    cur_files = {f.file_path: f for f in db.scalars(select(FileMetric).where(FileMetric.snapshot_id == snap.id)).all()}
    prev_files = (
        {f.file_path: f for f in db.scalars(select(FileMetric).where(FileMetric.snapshot_id == other.id)).all()}
        if other
        else {}
    )

    added = sorted(set(cur_files) - set(prev_files))
    removed = sorted(set(prev_files) - set(cur_files))
    drift = []
    for path in sorted(set(cur_files) & set(prev_files)):
        c, p = cur_files[path], prev_files[path]
        r_delta = round(c.maintenance_risk_score - p.maintenance_risk_score, 3)
        cc_delta = round(c.cyclomatic_complexity - p.cyclomatic_complexity, 2)
        if r_delta != 0 or cc_delta != 0:
            drift.append({
                "file_path": path,
                "risk_delta": r_delta,
                "complexity_delta": cc_delta,
                "current_risk": round(c.maintenance_risk_score, 3),
            })

    avg_cur = round(sum(f.maintenance_risk_score for f in cur_files.values()) / max(len(cur_files), 1), 3)
    avg_prev = round(sum(f.maintenance_risk_score for f in prev_files.values()) / max(len(prev_files), 1), 3)

    return {
        "snapshot_id": str(snap.id),
        "baseline_snapshot_id": str(other.id) if other else None,
        "added_files": added,
        "removed_files": removed,
        "risk_drift": round(avg_cur - avg_prev, 3) if other else 0.0,
        "changed_metrics": sorted(drift, key=lambda x: abs(x["risk_delta"]), reverse=True)[:15],
        "briefing": (
            f"Compared against baseline {other.commit_sha[:8]}: {len(added)} added, {len(removed)} removed, "
            f"average risk drift {round(avg_cur - avg_prev, 3):+.3f}."
            if other
            else "No prior snapshot found for baseline diff; showing current snapshot baseline metrics."
        ),
    }


@router.get("/snapshots/{snapshot_id}/blast-radius")
def blast_radius(
    file_path: str = Query(..., min_length=1),
    snap: RepoSnapshot = Depends(require_owned_snapshot),
    db: Session = Depends(get_db),
) -> dict:
    """Compute direct and transitive dependents for a file in the dependency graph."""
    metrics = list(db.scalars(select(FileMetric).where(FileMetric.snapshot_id == snap.id)).all())
    module_stem = file_path.rsplit(".", 1)[0].replace("/", ".")
    reverse_adj: dict[str, set[str]] = defaultdict(set)
    for m in metrics:
        for imp in m.imports_json or []:
            reverse_adj[str(imp)].add(m.file_path)

    targets = {file_path, module_stem}
    direct: set[str] = set()
    for t in targets:
        direct |= reverse_adj.get(t, set())
    visited: dict[str, int] = {file_path: 0}
    queue: deque[tuple[str, int]] = deque([(file_path, 0)])
    for d in sorted(direct):
        if d not in visited:
            visited[d] = 1
            queue.append((d, 1))
    transitive: list[dict] = [{"file_path": d, "depth": 1} for d in sorted(direct)]
    while queue:
        node, depth = queue.popleft()
        if depth == 0:
            continue
        node_stem = node.rsplit(".", 1)[0].replace("/", ".")
        callers = reverse_adj.get(node, set()) | reverse_adj.get(node_stem, set())
        for caller in sorted(callers):
            if caller not in visited:
                visited[caller] = depth + 1
                queue.append((caller, depth + 1))
                transitive.append({"file_path": caller, "depth": depth + 1})

    total_files = max(snap.file_count, len(metrics), 1)
    impact_pct = round(min(100.0, (len(transitive) / total_files) * 100.0), 1)
    return {
        "target_file": file_path,
        "direct_dependents": sorted(direct),
        "transitive_dependents": transitive,
        "affected_count": len(transitive),
        "impact_pct": impact_pct,
    }


@router.post("/snapshots/{snapshot_id}/refactor-preview", dependencies=[Depends(rate_limit_ai)])
def refactor_preview(
    body: dict,
    snap: RepoSnapshot = Depends(require_owned_snapshot),
    db: Session = Depends(get_db),
) -> dict:
    """Generate a read-only refactoring diff preview for a high-risk file."""
    file_path = str(body.get("file_path") or "").strip()
    goal = str(body.get("goal") or "Reduce cyclomatic complexity and extract helper functions").strip()
    metric = db.scalar(
        select(FileMetric).where(FileMetric.snapshot_id == snap.id, FileMetric.file_path == file_path)
    )
    if not metric:
        raise HTTPException(status_code=404, detail={"code": "not_found", "message": "File metric not found"})

    code_snippet = (metric.content_text or "")[:3500]
    if is_ai_available() and code_snippet:
        prompt = (
            f"Provide a concise read-only unified diff (```diff) and 2-sentence explanation "
            f"to refactor `{file_path}`.\n"
            f"Goal: {goal}\n"
            f"Current cyclomatic complexity: {metric.cyclomatic_complexity}, "
            f"risk: {metric.maintenance_risk_score:.2f}.\n\n"
            f"SOURCE:\n{code_snippet}"
        )
        try:
            text = _generate(prompt)
            return {"file_path": file_path, "goal": goal, "preview_markdown": text, "source": "nexus_ai"}
        except GeminiUnavailableError:
            pass

    fallback_diff = (
        f"### Read-Only Refactor Preview for `{file_path}`\n"
        f"- **Complexity**: `{metric.cyclomatic_complexity}` · **Risk**: `{metric.maintenance_risk_score:.2f}`\n"
        f"- **Goal**: {goal}\n\n"
        f"```diff\n"
        f"--- a/{file_path}\n"
        f"+++ b/{file_path}\n"
        f"@@ -1,4 +1,7 @@\n"
        f"+# Extracted pure helper to lower branch depth & improve testability\n"
        f"+def _validate_and_dispatch(payload):\n"
        f"+    return payload\n"
        f"```"
    )
    return {"file_path": file_path, "goal": goal, "preview_markdown": fallback_diff, "source": "deterministic"}


@router.get("/snapshots/{snapshot_id}/playbook")
def role_onboarding_playbook(
    role: str = Query(default="backend"),
    snap: RepoSnapshot = Depends(require_owned_snapshot),
    db: Session = Depends(get_db),
) -> dict:
    """Return a role-tailored onboarding path and interactive quiz grounded in snapshot files."""
    metrics = list(
        db.scalars(
            select(FileMetric)
            .where(FileMetric.snapshot_id == snap.id)
            .order_by(FileMetric.maintenance_risk_score.desc())
            .limit(8)
        ).all()
    )
    top_file = metrics[0].file_path if metrics else "README.md"
    steps = [
        {"title": f"1. Entrypoint & Core Flow ({role})", "file": top_file, "minutes": 5},
        {
            "title": "2. Dependency & Blast Radius Review",
            "file": metrics[1].file_path if len(metrics) > 1 else top_file,
            "minutes": 5,
        },
        {
            "title": "3. Security & Guardrail Checklist",
            "file": metrics[2].file_path if len(metrics) > 2 else top_file,
            "minutes": 4,
        },
    ]
    quiz = [
        {
            "question": f"Which file currently carries the highest maintenance risk in this {role} review?",
            "options": [m.file_path for m in metrics[:3]] or [top_file],
            "answer_index": 0,
        },
        {
            "question": "How does RepoNexus guarantee untrusted repository code cannot execute during analysis?",
            "options": [
                "Read-only AST & static scanning without executing build scripts",
                "Running npm install & pytest inside the host shell",
                "Disabling branch protection",
            ],
            "answer_index": 0,
        },
    ]
    return {"role": role, "snapshot_id": str(snap.id), "steps": steps, "quiz": quiz}


@router.get("/snapshots/{snapshot_id}/sbom")
def snapshot_sbom(
    snap: RepoSnapshot = Depends(require_owned_snapshot),
    db: Session = Depends(get_db),
) -> dict:
    """Export CycloneDX-style SBOM inventory and security remediation checklist."""
    repo = db.get(Repository, snap.repository_id)
    sec_run = db.scalar(
        select(AnalysisRun).where(AnalysisRun.snapshot_id == snap.id, AnalysisRun.engine_type == "security")
    )
    findings = (sec_run.summary_json or {}).get("findings", []) if sec_run else []
    metrics = list(db.scalars(select(FileMetric).where(FileMetric.snapshot_id == snap.id)).all())
    components = sorted({str(imp) for m in metrics for imp in (m.imports_json or [])})[:50]

    remediation = [
        {
            "id": str(idx),
            "severity": f.get("severity", "medium"),
            "file_path": f.get("file_path", ""),
            "line_number": f.get("line", f.get("line_number", 1)),
            "title": f.get("title", "Security finding"),
            "action": (
                f"Rotate/remove or patch `{f.get('title', 'finding')}` at "
                f"{f.get('file_path', 'file')}:{f.get('line', f.get('line_number', 1))}"
            ),
        }
        for idx, f in enumerate(findings)
        if isinstance(f, dict)
    ]
    return {
        "bomFormat": "CycloneDX",
        "specVersion": "1.5",
        "metadata": {
            "timestamp": datetime.now(UTC).isoformat(),
            "repository": f"{repo.github_owner}/{repo.github_name}" if repo else str(snap.repository_id),
            "license": repo.license_name if repo else "Unknown",
            "commit_sha": snap.commit_sha,
        },
        "components": [{"type": "module", "name": c} for c in components],
        "remediation_checklist": remediation,
    }


@router.get("/workspaces/{workspace_id}/semantic-search")
def workspace_semantic_search(
    q: str = Query(..., min_length=1),
    ws: Workspace = Depends(require_owned_workspace),
    db: Session = Depends(get_db),
) -> dict:
    """Search across all repositories and snapshots in a workspace."""
    repos = list(db.scalars(select(Repository).where(Repository.workspace_id == ws.id)).all())
    repo_map = {r.id: f"{r.github_owner}/{r.github_name}" for r in repos}
    snaps = (
        list(
            db.scalars(
                select(RepoSnapshot).where(RepoSnapshot.repository_id.in_(list(repo_map.keys())))
            ).all()
        )
        if repo_map
        else []
    )
    snap_repo = {s.id: repo_map.get(s.repository_id, "") for s in snaps}
    q_low = q.strip().lower()
    matches: list[dict] = []
    if snap_repo:
        metrics = db.scalars(
            select(FileMetric).where(FileMetric.snapshot_id.in_(list(snap_repo.keys())))
        ).all()
        for m in metrics:
            hay = f"{m.file_path}\n{m.content_text or ''}".lower()
            if q_low in hay:
                matches.append({
                    "repository": snap_repo.get(m.snapshot_id, ""),
                    "snapshot_id": str(m.snapshot_id),
                    "file_path": m.file_path,
                    "risk_label": m.risk_label,
                    "snippet": (m.content_text or "")[:180],
                })
                if len(matches) >= 20:
                    break
    return {"query": q, "workspace_id": str(ws.id), "results": matches}


@router.post("/workspaces/{workspace_id}/fitness-check")
def workspace_fitness_check(
    body: dict,
    ws: Workspace = Depends(require_owned_workspace),
    db: Session = Depends(get_db),
) -> dict:
    """Run executable architecture fitness rules across all repositories in a workspace."""
    max_cc = float(body.get("max_complexity", 15.0))
    max_risk = float(body.get("max_risk_score", 0.8))

    repos = list(db.scalars(select(Repository).where(Repository.workspace_id == ws.id)).all())
    repo_ids = [r.id for r in repos]
    snaps = (
        list(db.scalars(select(RepoSnapshot).where(RepoSnapshot.repository_id.in_(repo_ids))).all())
        if repo_ids
        else []
    )
    snap_ids = [s.id for s in snaps]
    violations: list[dict] = []
    if snap_ids:
        for m in db.scalars(select(FileMetric).where(FileMetric.snapshot_id.in_(snap_ids))).all():
            if m.cyclomatic_complexity > max_cc or m.maintenance_risk_score > max_risk:
                violations.append({
                    "snapshot_id": str(m.snapshot_id),
                    "file_path": m.file_path,
                    "cyclomatic_complexity": m.cyclomatic_complexity,
                    "risk_score": round(m.maintenance_risk_score, 3),
                    "rule": f"CC <= {max_cc} and Risk <= {max_risk}",
                })
    return {
        "workspace_id": str(ws.id),
        "passed": len(violations) == 0,
        "rules": {"max_complexity": max_cc, "max_risk_score": max_risk},
        "violations": violations[:25],
    }


@router.get("/workspaces/{workspace_id}/digest")
def workspace_health_digest(
    ws: Workspace = Depends(require_owned_workspace),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    """Generate a workspace health digest and PR guardrail summary."""
    repos = list(db.scalars(select(Repository).where(Repository.workspace_id == ws.id)).all())
    repo_ids = [r.id for r in repos]
    snaps = (
        list(db.scalars(select(RepoSnapshot).where(RepoSnapshot.repository_id.in_(repo_ids))).all())
        if repo_ids
        else []
    )
    snap_ids = [s.id for s in snaps]
    hotspots = (
        list(
            db.scalars(
                select(FileMetric)
                .where(FileMetric.snapshot_id.in_(snap_ids))
                .order_by(FileMetric.maintenance_risk_score.desc())
                .limit(3)
            ).all()
        )
        if snap_ids
        else []
    )
    sec_runs = (
        list(
            db.scalars(
                select(AnalysisRun).where(
                    AnalysisRun.snapshot_id.in_(snap_ids),
                    AnalysisRun.engine_type == "security",
                )
            ).all()
        )
        if snap_ids
        else []
    )
    cve_count = sum(len((r.summary_json or {}).get("findings", [])) for r in sec_runs)
    guardrail_status = "BLOCK" if cve_count > 0 or any(h.maintenance_risk_score >= 0.85 for h in hotspots) else "PASS"
    pr_comment = (
        f"### RepoNexus PR Guardrail: **{guardrail_status}**\n"
        f"- Workspace: `{ws.name}` ({len(repos)} repos, {len(snaps)} snapshots)\n"
        f"- Security findings: **{cve_count}**\n"
        + (
            "- Top hotspots: " + ", ".join(f"`{h.file_path}` ({h.maintenance_risk_score:.2f})" for h in hotspots)
            if hotspots
            else "- No high-risk hotspots detected."
        )
    )
    return {
        "workspace": ws.name,
        "owner_email": user.email,
        "repositories": len(repos),
        "snapshots": len(snaps),
        "security_findings": cve_count,
        "guardrail_status": guardrail_status,
        "top_hotspots": [
            {"file_path": h.file_path, "risk_score": round(h.maintenance_risk_score, 3), "risk_label": h.risk_label}
            for h in hotspots
        ],
        "pr_guardrail_markdown": pr_comment,
    }
