import contextlib
import math
import re
from collections import Counter

from app.engines import vector_store

_TOKEN_RE = re.compile(r"[A-Za-z_][A-Za-z0-9_]{1,}")


def _tokenize(text: str) -> list[str]:
    return [t.lower() for t in _TOKEN_RE.findall(text)]


def bm25_search(query: str, chunks: list[dict], top_k: int = 8, k1: float = 1.5, b: float = 0.75) -> list[dict]:
    if not chunks:
        return []
    q_tokens = _tokenize(query)
    if not q_tokens:
        return chunks[:top_k]

    doc_tokens = [_tokenize(c.get("content", "")) for c in chunks]
    avg_dl = sum(len(d) for d in doc_tokens) / max(len(doc_tokens), 1)
    n_docs = len(chunks)

    df: Counter[str] = Counter()
    for d in doc_tokens:
        for tok in set(d):
            df[tok] += 1

    scored: list[tuple[float, dict]] = []
    for chunk, d_toks in zip(chunks, doc_tokens, strict=False):
        tf = Counter(d_toks)
        dl = len(d_toks)
        score = 0.0
        for qt in q_tokens:
            if qt not in tf:
                continue
            idf = math.log((n_docs - df[qt] + 0.5) / (df[qt] + 0.5) + 1.0)
            freq = tf[qt]
            score += idf * (freq * (k1 + 1.0)) / (freq + k1 * (1.0 - b + b * dl / max(avg_dl, 1.0)))
        if score > 0:
            scored.append((score, chunk))

    scored.sort(key=lambda x: x[0], reverse=True)
    return [c for _, c in scored[:top_k]]


def reciprocal_rank_fusion(ranked_lists: list[list[dict]], k: int = 60, top_k: int = 8) -> list[dict]:
    scores: dict[tuple, float] = {}
    items: dict[tuple, dict] = {}
    for rlist in ranked_lists:
        for rank, item in enumerate(rlist, start=1):
            key = (item.get("file_path"), item.get("start_line"), item.get("end_line"))
            scores[key] = scores.get(key, 0.0) + 1.0 / (k + rank)
            items[key] = item
    ordered = sorted(scores.items(), key=lambda x: x[1], reverse=True)
    return [items[key] for key, _ in ordered[:top_k]]


def retrieve_hybrid(
    snapshot_id: str,
    commit_sha: str,
    query: str,
    file_metrics: list[dict],
    top_k: int = 8,
) -> list[dict]:
    all_chunks: list[dict] = []
    for fm in file_metrics:
        content = fm.get("content_text") or ""
        if content:
            for c in vector_store.chunk_file(content, fm["file_path"]):
                all_chunks.append(c)

    bm25_hits = bm25_search(query, all_chunks, top_k=top_k)
    vector_hits: list[dict] = []
    with contextlib.suppress(Exception):
        # Graceful fallback to BM25-only when ChromaDB is unavailable
        vector_hits = vector_store.query_chunks(snapshot_id, commit_sha, query, n_results=top_k)

    fused = reciprocal_rank_fusion([bm25_hits, vector_hits], top_k=top_k)
    return fused if fused else all_chunks[:top_k]


def verify_citations(citations: list[dict], file_loc_map: dict[str, int]) -> list[dict]:
    verified: list[dict] = []
    for c in citations:
        fp = c.get("file_path")
        if fp not in file_loc_map:
            continue
        max_line = max(1, file_loc_map[fp])
        start = max(1, min(int(c.get("start_line", 1)), max_line))
        end = max(start, min(int(c.get("end_line", start)), max_line))
        verified.append({"file_path": fp, "start_line": start, "end_line": end, "verified": True})
    return verified
