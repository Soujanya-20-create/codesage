import csv
import io
import json
from datetime import UTC, datetime


def compute_maintenance_ranking(file_metrics: list[dict]) -> dict:
    # Explicit transparent heuristic (not an ML model):
    # 25% CC + 20% churn + 15% coupling + 30% risk + 10% size
    ranked: list[dict] = []
    for f in file_metrics:
        cc_risk = min(f["cyclomatic_complexity"] / 25.0, 1.0) * 100
        churn_risk = min(f["churn_score"] / 200.0, 1.0) * 100
        imports = f.get("imports_json") or []
        coupling_risk = min(len(imports) / 15.0, 1.0) * 100
        defect_risk = f["maintenance_risk_score"] * 100
        size_risk = min(f["loc"] / 500.0, 1.0) * 100
        priority = round(
            0.25 * cc_risk
            + 0.20 * churn_risk
            + 0.15 * coupling_risk
            + 0.30 * defect_risk
            + 0.10 * size_risk,
            1,
        )

        reasons: list[str] = []
        if f["cyclomatic_complexity"] >= 10:
            reasons.append("high cyclomatic complexity")
        if f["churn_score"] >= 50:
            reasons.append("frequent recent changes")
        if f["loc"] >= 300:
            reasons.append("large file size")
        ranked.append({
            "file_path": f["file_path"],
            "priority_score": priority,
            "risk_label": f["risk_label"],
            "reasons": reasons or ["baseline maintenance profile"],
        })
    ranked.sort(key=lambda x: x["priority_score"], reverse=True)
    return {
        "formula": (
            "0.25*complexity + 0.20*churn + 0.15*coupling "
            "+ 0.30*risk + 0.10*size (transparent heuristic, not ML)"
        ),
        "items": ranked[:50],
    }


def export_snapshot_report(
    snapshot: dict,
    files: list[dict],
    security_findings: list[dict],
    fmt: str,
) -> tuple[str, str]:
    meta = {
        "snapshot_id": str(snapshot["id"]),
        "commit_sha": snapshot["commit_sha"],
        "branch": snapshot["branch"],
        "exported_at": datetime.now(UTC).isoformat(),
        "engine_version": "0.2.0",
        "file_count": len(files),
        "security_findings_count": len(security_findings),
    }

    if fmt == "json":
        payload = {
            "metadata": meta,
            "files": files,
            "security_findings": security_findings,
        }
        return json.dumps(payload, indent=2, default=str), "application/json"

    if fmt == "csv":
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow([
            "commit_sha", "file_path", "language", "loc",
            "cyclomatic_complexity", "churn_score",
            "maintenance_risk_score", "risk_label",
        ])
        for f in files:
            writer.writerow([
                snapshot["commit_sha"],
                f["file_path"],
                f["language"],
                f["loc"],
                f["cyclomatic_complexity"],
                f["churn_score"],
                f["maintenance_risk_score"],
                f["risk_label"],
            ])
        return buf.getvalue(), "text/csv"

    # Markdown default
    sha = snapshot["commit_sha"]
    lines = [
        "# RepoNexus Intelligence Report",
        f"- **Commit SHA:** `{sha}`",
        f"- **Branch:** `{snapshot['branch']}`",
        f"- **Exported At:** {meta['exported_at']}",
        f"- **Files Analyzed:** {len(files)}",
        f"- **Security Findings:** {len(security_findings)}",
        "",
        "## Top Risk Files",
        "| File | LOC | Complexity | Risk |",
        "|---|---:|---:|---|",
    ]
    top_files = sorted(
        files, key=lambda x: x["maintenance_risk_score"], reverse=True,
    )[:15]
    for f in top_files:
        risk = f["maintenance_risk_score"]
        label = f["risk_label"]
        lines.append(
            f"| `{f['file_path']}` | {f['loc']} "
            f"| {f['cyclomatic_complexity']} | {risk:.2f} ({label}) |"
        )
    return "\n".join(lines), "text/markdown"
