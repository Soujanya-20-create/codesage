import contextlib
import hashlib
import logging
import shutil
import tempfile
from collections import Counter
from datetime import UTC, datetime
from pathlib import Path
from uuid import UUID

from sqlalchemy import delete

from app.db import SessionLocal
from app.engines import ai_gemini, github_fetch, security_scan, static_analysis, symbol_parser, vector_store
from app.engines.ml_maintenance import MaintenanceRiskScorer
from app.models import (
    AIReport,
    AnalysisRun,
    CodeSymbol,
    FileMetric,
    Repository,
    RepoSnapshot,
    Workspace,
)
from app.security.redaction import redact_secrets
from app.tasks.celery_app import celery_app

logger = logging.getLogger("reponexus.worker")


@celery_app.task(bind=True, max_retries=2)
def analyze_snapshot_task(self, snapshot_id: str) -> dict:
    db = SessionLocal()
    tmp_dir = Path(tempfile.mkdtemp(prefix="reponexus_"))
    try:
        snap = db.get(RepoSnapshot, UUID(snapshot_id))
        if not snap or snap.status == "cancelled":
            return {"status": "cancelled" if snap else "deleted"}
        repo = db.get(Repository, snap.repository_id)
        ws = db.get(Workspace, repo.workspace_id) if repo else None
        if not repo or not ws:
            return {"status": "deleted"}

        snap.status = "ingesting"
        snap.progress_pct = 15
        snap.current_step = "downloading"
        snap.started_at = datetime.now(UTC)
        snap.error_message = None
        db.commit()

        github_fetch.download_and_extract_tarball(repo.github_owner, repo.github_name, snap.commit_sha, tmp_dir)

        db.refresh(snap)
        if snap.status == "cancelled":
            return {"status": "cancelled"}

        snap.status = "analyzing"
        snap.progress_pct = 40
        snap.current_step = "parsing_symbols"
        db.commit()

        files = static_analysis.analyze_snapshot_files(tmp_dir)
        churn_map = github_fetch.fetch_file_churn(repo.github_owner, repo.github_name, snap.commit_sha)
        lang_counts: Counter[str] = Counter()
        all_symbols: list[dict] = []

        for f in files:
            f["churn_score"] = churn_map.get(f["file_path"], 0.0)
            lang_counts[f["language"]] += f["loc"]
            syms, imps = symbol_parser.extract_symbols_and_imports(f["file_path"], f["language"], f.get("content", ""))
            f["imports"] = imps
            all_symbols.extend(syms)

        snap.progress_pct = 65
        snap.current_step = "analyzing_metrics"
        db.commit()

        scorer = MaintenanceRiskScorer()
        scorer.score_files(files)
        security_findings = security_scan.scan_snapshot_security([
            {"file_path": f["file_path"], "language": f["language"], "content_text": f.get("content", "")}
            for f in files
        ])

        db.execute(delete(FileMetric).where(FileMetric.snapshot_id == snap.id))
        db.execute(delete(CodeSymbol).where(CodeSymbol.snapshot_id == snap.id))

        for f in files:
            db.add(
                FileMetric(
                    snapshot_id=snap.id,
                    commit_sha=snap.commit_sha,
                    file_path=f["file_path"],
                    language=f["language"],
                    loc=f["loc"],
                    cyclomatic_complexity=f["cyclomatic_complexity"],
                    maintainability_index=f["maintainability_index"],
                    churn_score=f["churn_score"],
                    maintenance_risk_score=f["maintenance_risk_score"],
                    risk_label=f["risk_label"],
                    imports_json=f["imports"],
                    content_text=redact_secrets(f.get("content", "")),
                )
            )

        for sym in all_symbols:
            db.add(
                CodeSymbol(
                    snapshot_id=snap.id,
                    commit_sha=snap.commit_sha,
                    file_path=sym["file_path"],
                    name=sym["name"],
                    kind=sym["kind"],
                    start_line=sym["start_line"],
                    end_line=sym["end_line"],
                )
            )

        snap.file_count = len(files)
        snap.total_bytes = sum(len(f.get("content", "").encode("utf-8")) for f in files)
        snap.language_stats_json = dict(lang_counts)

        static_run = AnalysisRun(
            snapshot_id=snap.id,
            commit_sha=snap.commit_sha,
            engine_type="static",
            status="completed",
            engine_version="0.2.0",
            summary_json={
                "file_count": len(files),
                "total_loc": sum(f["loc"] for f in files),
                "symbol_count": len(all_symbols),
            },
            completed_at=datetime.now(UTC),
        )
        ml_run = AnalysisRun(
            snapshot_id=snap.id,
            commit_sha=snap.commit_sha,
            engine_type="ml",
            status="completed",
            engine_version="0.2.0",
            summary_json={
                "high_risk_files": sum(
                    1 for f in files if f["risk_label"] == "high"
                ),
            },
            completed_at=datetime.now(UTC),
        )
        security_run = AnalysisRun(
            snapshot_id=snap.id,
            commit_sha=snap.commit_sha,
            engine_type="security",
            status="completed",
            engine_version="0.2.0",
            summary_json={"finding_count": len(security_findings), "findings": security_findings[:1000]},
            completed_at=datetime.now(UTC),
        )
        db.add_all([static_run, ml_run, security_run])
        db.commit()

        db.expire_all()
        snap = db.get(RepoSnapshot, snap.id)
        if not snap or snap.status == "cancelled":
            with contextlib.suppress(Exception):
                vector_store.delete_by_scope("snapshot_id", snapshot_id)
            return {"status": "cancelled" if snap else "deleted"}

        snap.progress_pct = 80
        snap.current_step = "indexing_vectors"
        db.commit()

        try:
            vector_store.index_snapshot_chunks(
                snapshot_id=str(snap.id),
                commit_sha=snap.commit_sha,
                workspace_id=str(ws.id),
                repository_id=str(repo.id),
                files=files,
            )
        except Exception as exc:
            logger.warning("ChromaDB indexing failed for snapshot=%s: %s", snap.id, exc)

        db.refresh(snap)
        if snap.status == "cancelled":
            with contextlib.suppress(Exception):
                vector_store.delete_by_scope("snapshot_id", snapshot_id)
            return {"status": "cancelled"}

        snap.progress_pct = 90
        snap.current_step = "ai_summary"
        db.commit()

        ai_run = AnalysisRun(
            snapshot_id=snap.id,
            commit_sha=snap.commit_sha,
            engine_type="ai",
            status="running",
            engine_version="0.2.0",
        )
        db.add(ai_run)
        db.commit()
        db.refresh(ai_run)

        try:
            chunks = [
                {
                    "file_path": f["file_path"],
                    "start_line": 1,
                    "end_line": min(80, max(1, f["loc"])),
                    "content": f.get("content", "")[:2000],
                }
                for f in files[:6]
            ]
            repo_full = f"{repo.github_owner}/{repo.github_name}"
            res = ai_gemini.generate_architecture_summary(
                chunks, repo_full, snap.commit_sha,
            )
            db.add(
                AIReport(
                    snapshot_id=snap.id,
                    analysis_run_id=ai_run.id,
                    commit_sha=snap.commit_sha,
                    report_type="architecture",
                    prompt_hash=hashlib.sha256(snap.commit_sha.encode()).hexdigest(),
                    content_markdown=res["content_markdown"],
                    citations_json=res["citations"],
                    model_name=res["model_name"],
                )
            )
            ai_run.status = "completed"
            ai_run.completed_at = datetime.now(UTC)
        except ai_gemini.GeminiUnavailableError as exc:
            ai_run.status = "degraded_llm"
            ai_run.error_message = str(exc)
            ai_run.completed_at = datetime.now(UTC)

        db.refresh(snap)
        if snap.status == "cancelled":
            db.rollback()
            with contextlib.suppress(Exception):
                vector_store.delete_by_scope("snapshot_id", snapshot_id)
            return {"status": "cancelled"}

        snap.status = "completed"
        snap.progress_pct = 100
        snap.current_step = "completed"
        snap.completed_at = datetime.now(UTC)
        db.commit()
        return {"status": "completed", "files": len(files), "symbols": len(all_symbols)}
    except Exception as exc:
        logger.exception("Snapshot analysis failed for %s", snapshot_id)
        snap = db.get(RepoSnapshot, UUID(snapshot_id))
        if snap and snap.status != "cancelled":
            snap.status = "failed"
            snap.current_step = "failed"
            snap.error_message = str(exc)[:1000]
            db.commit()
        return {"status": "failed", "error": str(exc)}
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)
        db.close()
