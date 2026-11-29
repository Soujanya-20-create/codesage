import logging

import httpx
from google import genai

from app.config import settings
from app.security.prompt_fence import build_grounded_prompt


class GeminiUnavailableError(RuntimeError):
    pass


logger = logging.getLogger("reponexus.ai")


def is_ai_available() -> bool:
    return any((settings.GEMINI_API_KEY.strip(), settings.GROQ_API_KEY.strip(),
                settings.OPENROUTER_API_KEY.strip()))


def is_gemini_available() -> bool:
    return bool(settings.GEMINI_API_KEY and settings.GEMINI_API_KEY.strip())


def _chat_completion(prompt: str, *, key: str, model: str, url: str) -> tuple[str, str]:
    response = httpx.post(
        url,
        headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"},
        json={"model": model, "messages": [{"role": "user", "content": prompt}]},
        timeout=25.0,
    )
    response.raise_for_status()
    body = response.json()
    answer = body["choices"][0]["message"]["content"]
    if not isinstance(answer, str) or not answer.strip():
        raise ValueError("AI provider returned an empty answer")
    return answer, str(body.get("model") or model)


def generate_with_model(prompt: str) -> tuple[str, str]:
    if not is_ai_available():
        raise GeminiUnavailableError("Nexus AI is not configured")
    if is_gemini_available():
        try:
            client = genai.Client(api_key=settings.GEMINI_API_KEY)
            response = client.models.generate_content(model=settings.GEMINI_MODEL, contents=prompt)
            if response.text and response.text.strip():
                return response.text, settings.GEMINI_MODEL
            raise ValueError("AI provider returned an empty answer")
        except Exception as exc:
            logger.warning("Gemini unavailable; trying next AI provider: %s", type(exc).__name__)
    providers = (
        ("groq", settings.GROQ_API_KEY, settings.GROQ_MODEL,
         "https://api.groq.com/openai/v1/chat/completions"),
        ("openrouter", settings.OPENROUTER_API_KEY, settings.OPENROUTER_MODEL,
         "https://openrouter.ai/api/v1/chat/completions"),
    )
    for provider, key, model, url in providers:
        if not key.strip():
            continue
        try:
            return _chat_completion(prompt, key=key, model=model, url=url)
        except Exception as exc:
            logger.warning("%s unavailable; trying next AI provider: %s", provider, type(exc).__name__)
    raise GeminiUnavailableError("All configured Nexus AI providers are unavailable")


def _generate(prompt: str) -> str:
    return generate_with_model(prompt)[0]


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
    text, model = generate_with_model(prompt)
    return {"content_markdown": text, "citations": _extract_citations(chunks), "model_name": model}


def ask_grounded_question(question: str, chunks: list[dict], commit_sha: str) -> dict:
    prompt = build_grounded_prompt(question, chunks, commit_sha)
    text, model = generate_with_model(prompt)
    return {"answer": text, "citations": _extract_citations(chunks), "model_name": model}
