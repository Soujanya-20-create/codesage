import ipaddress
import re
import socket
from urllib.parse import urlparse

_SEGMENT_RE = re.compile(r"^[A-Za-z0-9_.-]+$")
_ALLOWED_HOSTS = {"github.com", "api.github.com", "codeload.github.com", "accounts.google.com"}


def validate_github_url(url: str) -> tuple[str, str]:
    parsed = urlparse(url.strip())
    if parsed.scheme != "https":
        raise ValueError("Only https:// GitHub URLs are permitted")
    if parsed.netloc.lower() != "github.com":
        raise ValueError("Host must be github.com")
    if parsed.username or parsed.password or parsed.port or parsed.query or parsed.fragment:
        raise ValueError("URL must not contain credentials, port, query, or fragment")

    parts = [p for p in parsed.path.split("/") if p]
    if len(parts) != 2:
        raise ValueError("URL must be in https://github.com/{owner}/{repo} format")
    owner, repo = parts
    if repo.endswith(".git"):
        repo = repo[:-4]
    if not owner or not repo or owner in (".", "..") or repo in (".", ".."):
        raise ValueError("Invalid GitHub owner or repository name")
    if not _SEGMENT_RE.match(owner) or not _SEGMENT_RE.match(repo):
        raise ValueError("Invalid characters in GitHub owner or repository name")
    return owner, repo


def _is_blocked_ip(ip_str: str) -> bool:
    ip = ipaddress.ip_address(ip_str)
    return (
        ip.is_private
        or ip.is_loopback
        or ip.is_link_local
        or ip.is_multicast
        or ip.is_reserved
        or ip.is_unspecified
    )


def validate_outbound_request(url: str) -> None:
    parsed = urlparse(url)
    if parsed.scheme != "https":
        raise ValueError("Outbound requests must use HTTPS")
    host = (parsed.hostname or "").lower()
    if host not in _ALLOWED_HOSTS:
        raise ValueError(f"Outbound host '{host}' is not in the allowlist")
    try:
        infos = socket.getaddrinfo(host, 443, type=socket.SOCK_STREAM)
    except socket.gaierror as exc:
        raise ValueError(f"DNS resolution failed for {host}") from exc
    if not infos:
        raise ValueError(f"No IP addresses resolved for {host}")
    for info in infos:
        ip_str = info[4][0]
        if _is_blocked_ip(ip_str):
            raise ValueError(f"Blocked non-public IP address {ip_str} for {host}")
