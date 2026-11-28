import logging
import math
import re

# shortcut: regex + Shannon-entropy secret redaction list,
# upgrade to dedicated scanner like gitleaks if false negatives appear
_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    (
        "PEM_KEY",
        re.compile(
            r"-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----"
            r"[\s\S]*?"
            r"-----END [A-Z0-9 ]*PRIVATE KEY-----"
        ),
    ),
    ("AWS_KEY", re.compile(r"\bAKIA[0-9A-Z]{16}\b")),
    (
        "GITHUB_TOKEN",
        re.compile(
            r"\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b"
            r"|\bgithub_pat_[A-Za-z0-9_]{20,}\b"
        ),
    ),
    ("GOOGLE_API_KEY", re.compile(r"\bAIza[0-9A-Za-z\-_]{35}\b")),
    (
        "BEARER_TOKEN",
        re.compile(r"(?i)\bBearer\s+[A-Za-z0-9\-._~+/]+=*"),
    ),
    (
        "ASSIGNMENT_SECRET",
        re.compile(
            r"(?i)\b(api_key|apikey|secret_key|password|passwd"
            r"|client_secret|access_token)\s*[:=]\s*"
            r"""['\"]?([^\s'\"`]{8,})['\"]?"""
        ),
    ),
]
_HIGH_ENTROPY_CANDIDATE = re.compile(r"\b[A-Za-z0-9+/=_-]{24,}\b")


def _shannon_entropy(s: str) -> float:
    if not s:
        return 0.0
    counts = {c: s.count(c) for c in set(s)}
    length = len(s)
    return -sum(
        (cnt / length) * math.log2(cnt / length) for cnt in counts.values()
    )


def redact_secrets(text: str) -> str:
    if not text:
        return text
    result = text
    for label, pattern in _PATTERNS:
        if label == "ASSIGNMENT_SECRET":
            result = pattern.sub(
                lambda m: f"{m.group(1)}=[REDACTED:SECRET]", result,
            )
        else:
            result = pattern.sub(f"[REDACTED:{label}]", result)

    def _entropy_sub(match: re.Match[str]) -> str:
        tok = match.group(0)
        if tok.startswith("[REDACTED:"):
            return tok
        if (
            any(c.isdigit() for c in tok)
            and any(c.isalpha() for c in tok)
            and _shannon_entropy(tok) >= 4.5
        ):
            return "[REDACTED:HIGH_ENTROPY]"
        return tok

    return _HIGH_ENTROPY_CANDIDATE.sub(_entropy_sub, result)


class SecretRedactionFilter(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        if isinstance(record.msg, str):
            record.msg = redact_secrets(record.msg)
        if record.args:
            if isinstance(record.args, dict):
                record.args = {
                    k: redact_secrets(v) if isinstance(v, str) else v
                    for k, v in record.args.items()
                }
            elif isinstance(record.args, tuple):
                record.args = tuple(
                    redact_secrets(a) if isinstance(a, str) else a
                    for a in record.args
                )
        return True
