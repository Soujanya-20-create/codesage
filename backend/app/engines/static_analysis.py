import ast
from pathlib import Path

from radon.complexity import cc_visit
from radon.metrics import mi_visit

_SKIP_DIRS = {
    ".git", "node_modules", "__pycache__", ".venv", "venv",
    "dist", "build", ".next", ".pytest_cache",
}
_BINARY_EXTS = {
    ".png", ".jpg", ".jpeg", ".gif", ".ico", ".svg", ".webp",
    ".woff", ".woff2", ".ttf", ".eot", ".pdf", ".zip", ".tar",
    ".gz", ".exe", ".dll", ".so", ".dylib", ".pyc", ".pyo", ".lock",
}
_LANG_MAP = {
    ".py": "python",
    ".ts": "typescript",
    ".tsx": "typescript",
    ".js": "javascript",
    ".jsx": "javascript",
    ".json": "json",
    ".md": "markdown",
    ".yml": "yaml",
    ".yaml": "yaml",
    ".sql": "sql",
    ".css": "css",
    ".html": "html",
}


def detect_language(file_path: Path) -> str:
    return _LANG_MAP.get(file_path.suffix.lower(), "other")


def should_skip_file(file_path: Path) -> bool:
    if any(part in _SKIP_DIRS for part in file_path.parts):
        return True
    return file_path.suffix.lower() in _BINARY_EXTS


def analyze_python_content(content: str) -> dict:
    lines = content.splitlines()
    loc = len(lines)
    try:
        ast.parse(content)
    except SyntaxError:
        return {"loc": loc, "cyclomatic_complexity": 1.0, "maintainability_index": None}

    try:
        blocks = cc_visit(content)
        cc = sum(b.complexity for b in blocks) / len(blocks) if blocks else 1.0
        mi = float(mi_visit(content, multi=True))
    except Exception:
        cc = 1.0
        mi = None
    mi_rounded = round(mi, 2) if mi is not None else None
    return {
        "loc": loc,
        "cyclomatic_complexity": round(cc, 2),
        "maintainability_index": mi_rounded,
    }


def analyze_snapshot_files(root_dir: Path) -> list[dict]:
    results: list[dict] = []
    for path in sorted(root_dir.rglob("*")):
        if not path.is_file():
            continue
        rel = path.relative_to(root_dir)
        # GitHub tarballs wrap files in a single top-level `<owner>-<repo>-<sha>/` folder
        parts = rel.parts[1:] if len(rel.parts) > 1 else rel.parts
        rel_clean = Path(*parts)
        if should_skip_file(rel_clean):
            continue
        try:
            content = path.read_text(encoding="utf-8")
        except UnicodeDecodeError:
            continue

        lang = detect_language(rel_clean)
        if lang == "python":
            metrics = analyze_python_content(content)
        else:
            metrics = {"loc": len(content.splitlines()), "cyclomatic_complexity": 1.0, "maintainability_index": None}

        results.append({
            "file_path": rel_clean.as_posix(),
            "language": lang,
            "content": content,
            **metrics,
        })
    return results
