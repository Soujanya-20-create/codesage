from app.models import AnalysisRun, FileMetric, Repository, RepoSnapshot
from tests.conftest import create_verified_user


def test_cross_user_workspace_and_repo_isolation_returns_404(
    client, db_session,
):
    _, ws_a, headers_a = create_verified_user(db_session, "a@example.com")
    _, _, headers_b = create_verified_user(db_session, "b@example.com")

    r_a = client.get(
        f"/api/v1/workspaces/{ws_a.id}", headers=headers_a,
    )
    assert r_a.status_code == 200
    r_b = client.get(
        f"/api/v1/workspaces/{ws_a.id}", headers=headers_b,
    )
    assert r_b.status_code == 404


def test_persisted_security_findings_reach_security_and_sbom(client, db_session):
    _, ws, headers = create_verified_user(db_session, "security@example.com")
    repo = Repository(
        workspace_id=ws.id, github_owner="pallets", github_name="flask",
        html_url="https://github.com/pallets/flask", default_branch="main",
        is_public=True, access_mode="read_only",
    )
    db_session.add(repo)
    db_session.flush()
    snap = RepoSnapshot(repository_id=repo.id, commit_sha="e" * 40, branch="main", status="completed")
    db_session.add(snap)
    db_session.flush()
    finding = {
        "severity": "high", "title": "AWS Access Key", "file_path": "config.py",
        "line": 3, "snippet": "[REDACTED:AWS_KEY]", "remediation": "Rotate key",
    }
    db_session.add(AnalysisRun(
        snapshot_id=snap.id, commit_sha=snap.commit_sha, engine_type="security",
        status="completed", engine_version="0.2.0",
        summary_json={"finding_count": 1, "findings": [finding]},
    ))
    db_session.commit()

    security = client.get(f"/api/v1/snapshots/{snap.id}/security", headers=headers)
    assert security.status_code == 200
    assert security.json()["items"] == [finding]
    sbom = client.get(f"/api/v1/innovations/snapshots/{snap.id}/sbom", headers=headers)
    assert sbom.status_code == 200
    assert sbom.json()["remediation_checklist"][0]["line_number"] == 3


def test_snapshot_files_sort_by_allowlist_and_degraded_ask(
    client, db_session, monkeypatch,
):
    _, ws, headers = create_verified_user(db_session, "owner@example.com")
    repo = Repository(
        workspace_id=ws.id,
        github_owner="pallets",
        github_name="flask",
        html_url="https://github.com/pallets/flask",
        default_branch="main",
        is_public=True,
        access_mode="read_only",
    )
    db_session.add(repo)
    db_session.flush()
    snap = RepoSnapshot(
        repository_id=repo.id,
        commit_sha="a" * 40,
        branch="main",
        status="completed",
        file_count=1,
    )
    db_session.add(snap)
    db_session.flush()
    db_session.add(
        FileMetric(
            snapshot_id=snap.id,
            commit_sha=snap.commit_sha,
            file_path="src/app.py",
            language="python",
            loc=42,
            cyclomatic_complexity=3.0,
            maintainability_index=75.0,
            churn_score=5.0,
            maintenance_risk_score=0.25,
            risk_label="low",
        )
    )
    db_session.commit()

    # Invalid sort_by returns 422
    r_bad = client.get(
        f"/api/v1/snapshots/{snap.id}/files?sort_by=drop_table",
        headers=headers,
    )
    assert r_bad.status_code == 422
    # Valid sort_by succeeds
    r_files = client.get(
        f"/api/v1/snapshots/{snap.id}/files?sort_by=maintenance_risk_score",
        headers=headers,
    )
    assert r_files.status_code == 200
    assert r_files.json()["total"] == 1

    # Degraded AI returns 503 ai_unavailable
    monkeypatch.setattr("app.config.settings.GEMINI_API_KEY", "")
    r_ask = client.post(
        f"/api/v1/snapshots/{snap.id}/ask",
        json={"question": "How does it work?"},
        headers=headers,
    )
    assert r_ask.status_code == 503
    assert r_ask.json()["error"]["code"] == "ai_unavailable"


def test_failed_snapshot_can_be_requeued_and_quota_enforced(
    client, db_session, monkeypatch,
):
    _, ws, headers = create_verified_user(db_session, "quota@example.com")
    repo = Repository(
        workspace_id=ws.id,
        github_owner="pallets",
        github_name="flask",
        html_url="https://github.com/pallets/flask",
        default_branch="main",
        is_public=True,
        access_mode="read_only",
    )
    db_session.add(repo)
    db_session.flush()
    snap = RepoSnapshot(
        repository_id=repo.id,
        commit_sha="b" * 40,
        branch="main",
        status="failed",
    )
    db_session.add(snap)
    db_session.commit()

    monkeypatch.setattr(
        "app.engines.github_fetch.resolve_head_sha",
        lambda *args: "b" * 40,
    )
    r = client.post(
        f"/api/v1/repositories/{repo.id}/snapshots",
        json={},
        headers=headers,
    )
    assert r.status_code == 202
    assert r.json()["status"] == "queued"

    # Exhaust daily quota
    monkeypatch.setattr("app.config.settings.DAILY_SNAPSHOT_QUOTA", 1)
    r2 = client.post(
        f"/api/v1/repositories/{repo.id}/snapshots",
        json={},
        headers=headers,
    )
    assert r2.status_code == 429


def test_retry_commits_queue_state_before_enqueue_and_reports_queue_failure(
    client, db_session, monkeypatch,
):
    from unittest.mock import MagicMock

    _, ws, headers = create_verified_user(db_session, "queue@example.com")
    repo = Repository(
        workspace_id=ws.id,
        github_owner="pallets",
        github_name="flask",
        html_url="https://github.com/pallets/flask",
        default_branch="main",
        is_public=True,
        access_mode="read_only",
    )
    db_session.add(repo)
    db_session.flush()
    snap = RepoSnapshot(repository_id=repo.id, commit_sha="d" * 40, branch="main", status="failed")
    db_session.add(snap)
    db_session.commit()

    def assert_committed(snapshot_id):
        db_session.expire_all()
        persisted = db_session.get(RepoSnapshot, snap.id)
        assert snapshot_id == str(snap.id)
        assert persisted.status == "queued"
        return MagicMock(id="queued-task")

    monkeypatch.setattr("app.api.v1.snapshots.analyze_snapshot_task.delay", assert_committed)
    response = client.post(f"/api/v1/snapshots/{snap.id}/retry", headers=headers)
    assert response.status_code == 202
    db_session.refresh(snap)
    assert snap.celery_task_id == "queued-task"

    snap.status = "failed"
    db_session.commit()
    monkeypatch.setattr("app.config.settings.APP_ENV", "production")
    monkeypatch.setattr("app.api.v1.snapshots.analyze_snapshot_task.delay", MagicMock(side_effect=OSError("offline")))
    failed = client.post(f"/api/v1/snapshots/{snap.id}/retry", headers=headers)
    assert failed.status_code == 503
    assert failed.json()["error"]["code"] == "analysis_queue_unavailable"
    db_session.refresh(snap)
    assert snap.status == "failed"


def test_retry_uses_inline_analysis_on_workerless_production(client, db_session, monkeypatch):
    from unittest.mock import MagicMock

    _, ws, headers = create_verified_user(db_session, "inline@example.com")
    repo = Repository(
        workspace_id=ws.id, github_owner="example", github_name="small-repo",
        html_url="https://github.com/example/small-repo", default_branch="main",
        is_public=True, access_mode="read_only",
    )
    db_session.add(repo)
    db_session.flush()
    snap = RepoSnapshot(repository_id=repo.id, commit_sha="f" * 40, branch="main", status="failed")
    db_session.add(snap)
    db_session.commit()

    started = []

    class FakeThread:
        def __init__(self, *, target, args, daemon, name):
            self.args = args

        def start(self):
            db_session.expire_all()
            assert db_session.get(RepoSnapshot, snap.id).status == "queued"
            started.append(self.args[0])

    monkeypatch.setattr("app.config.settings.APP_ENV", "production")
    monkeypatch.setattr("app.config.settings.ANALYSIS_EXECUTION_MODE", "inline")
    monkeypatch.setattr("app.api.v1.snapshots.threading.Thread", FakeThread)
    monkeypatch.setattr(
        "app.api.v1.snapshots.analyze_snapshot_task.delay",
        MagicMock(side_effect=OSError("no worker")),
    )

    response = client.post(f"/api/v1/snapshots/{snap.id}/retry", headers=headers)
    assert response.status_code == 202
    assert response.json()["status"] == "queued"
    assert started == [str(snap.id)]


def test_analyze_all_retries_existing_failed_snapshot(client, db_session, monkeypatch):
    from unittest.mock import MagicMock

    _, ws, headers = create_verified_user(db_session, "all-retry@example.com")
    repo = Repository(
        workspace_id=ws.id, github_owner="example", github_name="small-repo",
        html_url="https://github.com/example/small-repo", default_branch="main",
        is_public=True, access_mode="read_only",
    )
    db_session.add(repo)
    db_session.flush()
    snap = RepoSnapshot(repository_id=repo.id, commit_sha="e" * 40, branch="main", status="failed")
    db_session.add(snap)
    db_session.commit()
    monkeypatch.setattr("app.engines.github_fetch.resolve_head_sha", lambda *args: "e" * 40)
    monkeypatch.setattr(
        "app.api.v1.snapshots.analyze_snapshot_task.delay",
        MagicMock(return_value=MagicMock(id="retry-task")),
    )

    response = client.post(f"/api/v1/workspaces/{ws.id}/analyze-all", headers=headers)
    assert response.status_code == 200
    assert response.json()["queued_count"] == 1
    db_session.refresh(snap)
    assert snap.status == "queued"


def test_snapshot_cancel_retry_and_code_explorer_endpoints(
    client, db_session,
):
    from app.models import CodeSymbol

    _, ws, headers = create_verified_user(db_session, "explorer@example.com")
    repo = Repository(
        workspace_id=ws.id,
        github_owner="pallets",
        github_name="flask",
        html_url="https://github.com/pallets/flask",
        default_branch="main",
        is_public=True,
        access_mode="read_only",
    )
    db_session.add(repo)
    db_session.flush()
    snap = RepoSnapshot(
        repository_id=repo.id,
        commit_sha="c" * 40,
        branch="main",
        status="queued",
    )
    db_session.add(snap)
    db_session.flush()
    db_session.add(
        FileMetric(
            snapshot_id=snap.id,
            commit_sha=snap.commit_sha,
            file_path="app.py",
            language="python",
            loc=2,
            cyclomatic_complexity=1.0,
            maintainability_index=90.0,
            churn_score=0.0,
            maintenance_risk_score=0.1,
            risk_label="low",
            imports_json=["os"],
            content_text="import os\ndef hello(): pass",
        )
    )
    db_session.add(
        CodeSymbol(
            snapshot_id=snap.id,
            commit_sha=snap.commit_sha,
            file_path="app.py",
            name="hello",
            kind="function",
            start_line=2,
            end_line=2,
        )
    )
    db_session.commit()

    cancel_r = client.post(
        f"/api/v1/snapshots/{snap.id}/cancel", headers=headers,
    )
    assert cancel_r.json()["status"] == "cancelled"
    retry_r = client.post(
        f"/api/v1/snapshots/{snap.id}/retry", headers=headers,
    )
    assert retry_r.status_code == 202

    fc = client.get(
        f"/api/v1/snapshots/{snap.id}/files/content?path=app.py",
        headers=headers,
    )
    assert fc.status_code == 200
    assert fc.json()["symbols"][0]["name"] == "hello"

    syms = client.get(
        f"/api/v1/snapshots/{snap.id}/symbols?q=hel", headers=headers,
    )
    assert syms.status_code == 200
    assert syms.json()["total"] == 1


def test_phase4_6_intelligence_endpoints(client, db_session):
    _, ws, headers = create_verified_user(db_session, "intel@example.com")
    repo = Repository(
        workspace_id=ws.id,
        github_owner="pallets",
        github_name="flask",
        html_url="https://github.com/pallets/flask",
        default_branch="main",
        is_public=True,
        access_mode="read_only",
    )
    db_session.add(repo)
    db_session.flush()
    snap1 = RepoSnapshot(
        repository_id=repo.id,
        commit_sha="d" * 40,
        branch="main",
        status="completed",
        file_count=2,
    )
    snap2 = RepoSnapshot(
        repository_id=repo.id,
        commit_sha="e" * 40,
        branch="main",
        status="completed",
        file_count=1,
    )
    db_session.add_all([snap1, snap2])
    db_session.flush()
    db_session.add_all([
        FileMetric(
            snapshot_id=snap1.id,
            commit_sha=snap1.commit_sha,
            file_path="app/core.py",
            language="python",
            loc=50,
            cyclomatic_complexity=4.0,
            maintainability_index=80.0,
            churn_score=10.0,
            maintenance_risk_score=0.3,
            risk_label="low",
            imports_json=[],
            content_text="def core():\n    return eval('1+1')\n",
        ),
        FileMetric(
            snapshot_id=snap1.id,
            commit_sha=snap1.commit_sha,
            file_path="app/main.py",
            language="python",
            loc=20,
            cyclomatic_complexity=2.0,
            maintainability_index=90.0,
            churn_score=5.0,
            maintenance_risk_score=0.2,
            risk_label="low",
            imports_json=["app.core"],
            content_text="from app.core import core\n",
        ),
        FileMetric(
            snapshot_id=snap2.id,
            commit_sha=snap2.commit_sha,
            file_path="app/core.py",
            language="python",
            loc=60,
            cyclomatic_complexity=5.0,
            maintainability_index=75.0,
            churn_score=15.0,
            maintenance_risk_score=0.45,
            risk_label="medium",
            imports_json=[],
            content_text="def core():\n    return 2\n",
        ),
    ])
    db_session.commit()

    graph_r = client.get(f"/api/v1/snapshots/{snap1.id}/graph", headers=headers)
    assert graph_r.status_code == 200
    assert len(graph_r.json()["nodes"]) == 2
    assert len(graph_r.json()["edges"]) == 1

    impact_r = client.post(
        f"/api/v1/snapshots/{snap1.id}/impact",
        json={"file_path": "app/core.py"},
        headers=headers,
    )
    assert impact_r.status_code == 200
    assert "app/main.py" in impact_r.json()["direct_dependents"]

    maint_r = client.get(
        f"/api/v1/snapshots/{snap1.id}/maintenance", headers=headers,
    )
    assert maint_r.status_code == 200
    assert len(maint_r.json()["items"]) == 2

    sec_r = client.get(
        f"/api/v1/snapshots/{snap1.id}/security", headers=headers,
    )
    assert sec_r.status_code == 200
    assert sec_r.json()["total"] >= 1

    onb_r = client.get(
        f"/api/v1/snapshots/{snap1.id}/onboarding", headers=headers,
    )
    assert onb_r.status_code == 200
    assert len(onb_r.json()["steps"]) >= 1

    exp_r = client.get(
        f"/api/v1/snapshots/{snap1.id}/export?format=json", headers=headers,
    )
    assert exp_r.status_code == 200
    assert exp_r.headers["content-type"].startswith("application/json")

    cmp_r = client.post(
        "/api/v1/repositories/compare",
        json={"snapshot_ids": [str(snap1.id), str(snap2.id)]},
        headers=headers,
    )
    assert cmp_r.status_code == 200
    assert len(cmp_r.json()["snapshots"]) == 2

    stats_r = client.get(
        f"/api/v1/workspaces/{ws.id}/stats", headers=headers,
    )
    assert stats_r.status_code == 200
    assert stats_r.json()["repository_count"] == 1
    assert stats_r.json()["completed_snapshots"] == 2


def test_workspace_hub_and_user_profile_features(client, db_session):
    _, ws, headers = create_verified_user(db_session, "hub@example.com")

    # Seed demo repo & verify overview + global search + pin/rename
    seed_r = client.post(f"/api/v1/workspaces/{ws.id}/seed-demo", headers=headers)
    assert seed_r.status_code == 200
    repo_id = seed_r.json()["repository_id"]

    pin_ws = client.patch(
        f"/api/v1/workspaces/{ws.id}",
        json={"name": "Renamed Hub", "is_pinned": True},
        headers=headers,
    )
    assert pin_ws.status_code == 200
    assert pin_ws.json()["is_pinned"] is True

    pin_repo = client.patch(
        f"/api/v1/repositories/{repo_id}",
        json={"is_pinned": True},
        headers=headers,
    )
    assert pin_repo.status_code == 200
    assert pin_repo.json()["is_pinned"] is True

    ov = client.get(f"/api/v1/workspaces/{ws.id}/overview", headers=headers)
    assert ov.status_code == 200
    assert len(ov.json()["repositories"]) == 1
    assert len(ov.json()["risk_leaderboard"]) >= 1

    srch = client.get("/api/v1/workspaces/search?q=flask", headers=headers)
    assert srch.status_code == 200
    assert len(srch.json()["repositories"]) == 1

    # Profile update, quota, export, password change, and create new profile
    prof = client.patch(
        "/api/v1/users/me",
        json={
            "full_name": "Updated Architect",
            "bio": "Systems engineer",
            "github_username": "@octocat",
            "preferences_json": {"default_export_format": "json"},
        },
        headers=headers,
    )
    assert prof.status_code == 200
    assert prof.json()["github_username"] == "octocat"

    quota = client.get("/api/v1/users/me/quota", headers=headers)
    assert quota.status_code == 200
    assert quota.json()["daily_limit"] >= 1

    exp = client.get("/api/v1/users/me/export", headers=headers)
    assert exp.status_code == 200
    assert "Updated Architect" in exp.text

    cp = client.post(
        "/api/v1/users/me/change-password",
        json={
            "current_password": "super-strong-password-123",
            "new_password": "even-stronger-password-456",
        },
        headers=headers,
    )
    assert cp.status_code == 200

    profile_payload = {
        "email": "second@example.com",
        "password": "another-strong-password-123",
        "full_name": "Second Profile",
        "bio": "Researcher",
    }
    unauthenticated = client.post("/api/v1/users/profiles", json=profile_payload)
    assert unauthenticated.status_code == 401

    new_prof = client.post(
        "/api/v1/users/profiles",
        json=profile_payload,
        headers=headers,
    )
    assert new_prof.status_code == 201
    assert "Verify its email" in new_prof.json()["message"]
    from sqlalchemy import select

    from app.models import User

    new_user = db_session.scalar(select(User).where(User.email == "second@example.com"))
    assert new_user is not None
    assert new_user.is_email_verified is False

    # Innovation Hub & Workspace Chat endpoints
    snap_id = seed_r.json()["snapshot_id"]
    diff_r = client.get(f"/api/v1/innovations/snapshots/{snap_id}/diff", headers=headers)
    assert diff_r.status_code == 200

    blast_r = client.get(
        f"/api/v1/innovations/snapshots/{snap_id}/blast-radius?file_path=src/flask/config.py",
        headers=headers,
    )
    assert blast_r.status_code == 200
    assert blast_r.json()["affected_count"] >= 1

    ref_r = client.post(
        f"/api/v1/innovations/snapshots/{snap_id}/refactor-preview",
        json={"file_path": "src/flask/app.py"},
        headers=headers,
    )
    assert ref_r.status_code == 200
    assert "preview_markdown" in ref_r.json()

    pb_r = client.get(f"/api/v1/innovations/snapshots/{snap_id}/playbook?role=backend", headers=headers)
    assert pb_r.status_code == 200
    assert len(pb_r.json()["quiz"]) >= 1

    sbom_r = client.get(f"/api/v1/innovations/snapshots/{snap_id}/sbom", headers=headers)
    assert sbom_r.status_code == 200
    assert sbom_r.json()["bomFormat"] == "CycloneDX"

    sem_r = client.get(f"/api/v1/innovations/workspaces/{ws.id}/semantic-search?q=Flask", headers=headers)
    assert sem_r.status_code == 200
    assert len(sem_r.json()["results"]) >= 1

    fit_r = client.post(
        f"/api/v1/innovations/workspaces/{ws.id}/fitness-check",
        json={"max_complexity": 10.0, "max_risk_score": 0.5},
        headers=headers,
    )
    assert fit_r.status_code == 200
    assert fit_r.json()["passed"] is False

    dig_r = client.get(f"/api/v1/innovations/workspaces/{ws.id}/digest", headers=headers)
    assert dig_r.status_code == 200
    assert "pr_guardrail_markdown" in dig_r.json()

    chat_r = client.post(
        "/api/v1/workspaces/chat",
        json={"message": "Summarize my workspaces"},
        headers=headers,
    )
    assert chat_r.status_code == 200
    assert "reply" in chat_r.json()


def test_nexus_ai_workspace_guide_uses_owned_risk_data(client, db_session):
    _, ws, headers = create_verified_user(db_session, "nexus@example.com")
    repo = Repository(
        workspace_id=ws.id, github_owner="example", github_name="service",
        html_url="https://github.com/example/service", default_branch="main",
        is_public=True, access_mode="read_only",
    )
    db_session.add(repo)
    db_session.flush()
    snap = RepoSnapshot(repository_id=repo.id, commit_sha="a" * 40, branch="main", status="completed")
    db_session.add(snap)
    db_session.flush()
    db_session.add(FileMetric(
        snapshot_id=snap.id, commit_sha=snap.commit_sha, file_path="src/high_risk.py",
        language="python", loc=100, cyclomatic_complexity=20.0,
        maintainability_index=20.0, churn_score=40.0,
        maintenance_risk_score=0.92, risk_label="high", imports_json=[],
    ))
    db_session.commit()

    response = client.post(
        "/api/v1/workspaces/chat", json={"message": "Which files have the highest maintenance risk?"},
        headers=headers,
    )
    assert response.status_code == 200
    assert response.json()["mode"] == "workspace-guide"
    assert "src/high_risk.py" in response.json()["reply"]

    too_long = client.post(
        "/api/v1/workspaces/chat", json={"message": "x" * 2001}, headers=headers,
    )
    assert too_long.status_code == 400
