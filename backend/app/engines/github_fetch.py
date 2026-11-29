import io
import logging
from pathlib import Path

import httpx

from app.config import settings
from app.security.archive import safe_extract_tarball
from app.security.url_ssrf import validate_outbound_request

logger = logging.getLogger("reponexus.github")


def _github_headers() -> dict[str, str]:
    headers = {"Accept": "application/vnd.github+json", "User-Agent": "RepoNexus/0.1"}
    if settings.GITHUB_API_TOKEN:
        headers["Authorization"] = f"Bearer {settings.GITHUB_API_TOKEN}"
    return headers


def fetch_repo_metadata(owner: str, repo: str) -> dict:
    url = f"https://api.github.com/repos/{owner}/{repo}"
    validate_outbound_request(url)
    with httpx.Client(timeout=15.0, follow_redirects=False) as client:
        resp = client.get(url, headers=_github_headers())
        resp.raise_for_status()
        data = resp.json()
    if data.get("private", True):
        raise ValueError("Only public GitHub repositories are supported")
    return {
        "github_owner": data["owner"]["login"],
        "github_name": data["name"],
        "html_url": data["html_url"],
        "default_branch": data.get("default_branch", "main"),
        "description": data.get("description"),
        "stars_count": data.get("stargazers_count", 0),
        "forks_count": data.get("forks_count", 0),
        "license_name": (data.get("license") or {}).get("spdx_id"),
        "is_public": not data.get("private", False),
    }


def resolve_head_sha(owner: str, repo: str, branch: str) -> str:
    url = f"https://api.github.com/repos/{owner}/{repo}/branches/{branch}"
    validate_outbound_request(url)
    with httpx.Client(timeout=15.0, follow_redirects=False) as client:
        resp = client.get(url, headers=_github_headers())
        resp.raise_for_status()
        return resp.json()["commit"]["sha"]


def download_and_extract_tarball(owner: str, repo: str, commit_sha: str, dest_dir: Path) -> list[Path]:
    url = f"https://codeload.github.com/{owner}/{repo}/tar.gz/{commit_sha}"
    validate_outbound_request(url)
    max_bytes = settings.MAX_REPO_SIZE_MB * 1024 * 1024
    buf = io.BytesIO()
    with (
        httpx.Client(timeout=60.0, follow_redirects=False) as client,
        client.stream("GET", url, headers=_github_headers()) as resp,
    ):
        if resp.is_redirect:
            loc = resp.headers.get("location", "")
            validate_outbound_request(loc)
            raise ValueError("Unexpected redirect during codeload tarball fetch")
        resp.raise_for_status()
        total = 0
        for chunk in resp.iter_bytes(65536):
            total += len(chunk)
            if total > max_bytes:
                raise ValueError(f"Tarball exceeds MAX_REPO_SIZE_MB ({settings.MAX_REPO_SIZE_MB})")
            buf.write(chunk)
    buf.seek(0)
    return safe_extract_tarball(
        buf,
        dest_dir,
        settings.MAX_REPO_SIZE_MB,
        settings.MAX_FILES_PER_SNAPSHOT,
        settings.max_file_bytes,
    )


def fetch_file_churn(
    owner: str, repo: str, commit_sha: str, lookback_commits: int = 20,
) -> dict[str, float]:
    # shortcut: bounded recent-commit REST lookback (<=20 commits),
    # upgrade to shallow blobless git history when dedicated git workers are added
    churn: dict[str, float] = {}
    per_page = min(lookback_commits, 20)
    list_url = (
        f"https://api.github.com/repos/{owner}/{repo}/commits"
        f"?sha={commit_sha}&per_page={per_page}"
    )
    try:
        validate_outbound_request(list_url)
        with httpx.Client(timeout=15.0, follow_redirects=False) as client:
            resp = client.get(list_url, headers=_github_headers())
            if resp.status_code in (403, 429):
                logger.warning("GitHub REST rate limit hit fetching churn for %s/%s", owner, repo)
                return churn
            resp.raise_for_status()
            commits = resp.json()[:lookback_commits]
            for c in commits:
                detail_url = f"https://api.github.com/repos/{owner}/{repo}/commits/{c['sha']}"
                validate_outbound_request(detail_url)
                d_resp = client.get(detail_url, headers=_github_headers())
                if d_resp.status_code in (403, 429):
                    break
                if d_resp.status_code != 200:
                    continue
                for f in d_resp.json().get("files", []):
                    fname = f.get("filename")
                    if fname:
                        churn[fname] = churn.get(fname, 0.0) + float(f.get("changes", 1))
    except Exception as exc:
        logger.warning("Churn fetch degraded to 0.0 for %s/%s: %s", owner, repo, exc)
    return churn
