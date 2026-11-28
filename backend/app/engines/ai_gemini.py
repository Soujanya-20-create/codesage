from google import genai

from app.config import settings
from app.security.prompt_fence import build_grounded_prompt


class GeminiUnavailableError(RuntimeError):
    pass


def is_gemini_available() -> bool:
    return bool(settings.GEMINI_API_KEY and settings.GEMINI_API_KEY.strip())


def _generate(prompt: str) -> str:
    if not is_gemini_available():
        raise GeminiUnavailableError("GEMINI_API_KEY is not configured")
    try:
        client = genai.Client(api_key=settings.GEMINI_API_KEY)
        resp = client.models.generate_content(model=settings.GEMINI_MODEL, contents=prompt)
        return resp.text or ""
    except Exception as exc:
        raise GeminiUnavailableError(f"Gemini request failed: {exc}") from exc


def _extract_citations(chunks: list[dict]) -> list[dict]:
    seen = set()
    citations: list[dict] = []
    for c in chunks:
        key = (c.get("file_path"), c.get("start_line"), c.get("end_line"))
        if key[0] and key not in seen:
            seen.add(key)
            citations.append({
                "file_path": c["file_path"],
                "start_line": c.get("start_line", 1),
                "end_line": c.get("end_line", 1),
            })
    return citations


def generate_architecture_summary(chunks: list[dict], repo_name: str, commit_sha: str) -> dict:
    question = (
        f"Provide a concise architectural overview of repository '{repo_name}' "
        f"at commit {commit_sha}, citing key files and line ranges."
    )
    prompt = build_grounded_prompt(question, chunks, commit_sha)
    text = _generate(prompt)
    return {"content_markdown": text, "citations": _extract_citations(chunks), "model_name": settings.GEMINI_MODEL}


def ask_grounded_question(question: str, chunks: list[dict], commit_sha: str) -> dict:
    prompt = build_grounded_prompt(question, chunks, commit_sha)
    text = _generate(prompt)
    return {"answer": text, "citations": _extract_citations(chunks), "model_name": settings.GEMINI_MODEL}
