import ast
import re

from app.security.redaction import redact_secrets

_SECRET_PATTERNS: list[tuple[str, str, re.Pattern[str]]] = [
    ("high", "AWS Access Key", re.compile(r"\bAKIA[0-9A-Z]{16}\b")),
    (
        "critical",
        "GitHub Token",
        re.compile(
            r"\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b"
            r"|\bgithub_pat_[A-Za-z0-9_]{20,}\b"
        ),
    ),
    (
        "critical",
        "Private Key Material",
        re.compile(r"-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----"),
    ),
    (
        "medium",
        "Hardcoded Secret Assignment",
        re.compile(
            r"(?i)\b(api_key|secret_key|password|passwd|client_secret)"
            r"""\s*=\s*['"][^'"]{8,}['"]"""
        ),
    ),
]

_REMEDIATION_SECRET = (
    "Move sensitive credentials to server-side environment variables "
    "and rotate exposed secrets."
)


def scan_file_security(
    file_path: str, language: str, content: str,
) -> list[dict]:
    findings: list[dict] = []
    lines = content.splitlines()

    for line_no, line in enumerate(lines, start=1):
        for sev, title, pat in _SECRET_PATTERNS:
            if pat.search(line):
                findings.append({
                    "severity": sev,
                    "title": title,
                    "file_path": file_path,
                    "line": line_no,
                    "snippet": redact_secrets(line.strip())[:160],
                    "remediation": _REMEDIATION_SECRET,
                })

    if language == "python":
        try:
            tree = ast.parse(content)
        except SyntaxError:
            return findings
        for node in ast.walk(tree):
            if isinstance(node, ast.Call):
                name = ""
                if isinstance(node.func, ast.Name):
                    name = node.func.id
                elif isinstance(node.func, ast.Attribute):
                    name = node.func.attr
                if name in {"eval", "exec"}:
                    findings.append({
                        "severity": "high",
                        "title": f"Unsafe dynamic code execution ({name})",
                        "file_path": file_path,
                        "line": node.lineno,
                        "snippet": f"{name}(...)",
                        "remediation": (
                            f"Avoid {name}() on untrusted input; "
                            "use ast.literal_eval or explicit dispatch."
                        ),
                    })
                elif (
                    name == "loads"
                    and isinstance(node.func, ast.Attribute)
                    and getattr(node.func.value, "id", "") == "pickle"
                ):
                    findings.append({
                        "severity": "high",
                        "title": "Unsafe pickle deserialization",
                        "file_path": file_path,
                        "line": node.lineno,
                        "snippet": "pickle.loads(...)",
                        "remediation": (
                            "Use JSON or a safe schema-validated format "
                            "instead of pickle."
                        ),
                    })
                elif any(
                    kw.arg == "shell"
                    and isinstance(kw.value, ast.Constant)
                    and kw.value.value is True
                    for kw in node.keywords
                ):
                    findings.append({
                        "severity": "high",
                        "title": "Subprocess shell=True invocation",
                        "file_path": file_path,
                        "line": node.lineno,
                        "snippet": f"{name}(..., shell=True)",
                        "remediation": (
                            "Pass argument lists with shell=False "
                            "to prevent command injection."
                        ),
                    })
    return findings


def scan_snapshot_security(file_metrics: list[dict]) -> list[dict]:
    all_findings: list[dict] = []
    for f in file_metrics:
        content = f.get("content_text") or ""
        if content:
            all_findings.extend(
                scan_file_security(f["file_path"], f["language"], content),
            )
    order = {"critical": 0, "high": 1, "medium": 2, "low": 3}
    all_findings.sort(
        key=lambda x: (order.get(x["severity"], 9), x["file_path"], x["line"]),
    )
    return all_findings
