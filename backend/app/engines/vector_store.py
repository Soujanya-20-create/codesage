import hashlib

import chromadb

from app.config import settings
from app.security.redaction import redact_secrets


def get_chroma_client() -> chromadb.ClientAPI:
    # shortcut: single-node containerized ChromaDB HttpClient collection
    # partitioned by metadata; upgrade to sharded vector store if chunk
    # volume exceeds single-node memory
    return chromadb.HttpClient(host=settings.CHROMA_HOST, port=settings.CHROMA_PORT)


def get_collection(client: chromadb.ClientAPI | None = None):
    c = client or get_chroma_client()
    return c.get_or_create_collection(name=settings.CHROMA_COLLECTION, metadata={"hnsw:space": "cosine"})


def chunk_file(content: str, file_path: str, max_chunk_lines: int = 80) -> list[dict]:
    lines = content.splitlines()
    if not lines:
        return []
    chunks: list[dict] = []
    for idx, start in enumerate(range(0, len(lines), max_chunk_lines)):
        end = min(start + max_chunk_lines, len(lines))
        chunk_text = redact_secrets("\n".join(lines[start:end]))
        chunks.append({
            "chunk_idx": idx,
            "file_path": file_path,
            "start_line": start + 1,
            "end_line": end,
            "content": chunk_text,
        })
    return chunks


def make_chunk_id(snapshot_id: str, file_path: str, chunk_idx: int) -> str:
    path_hash = hashlib.sha256(file_path.encode("utf-8")).hexdigest()[:16]
    return f"{snapshot_id}:{path_hash}:{chunk_idx}"


def index_snapshot_chunks(
    snapshot_id: str,
    commit_sha: str,
    workspace_id: str,
    repository_id: str,
    files: list[dict],
    collection=None,
) -> int:
    col = collection or get_collection()
    ids: list[str] = []
    documents: list[str] = []
    metadatas: list[dict] = []

    for f in files:
        for c in chunk_file(f.get("content", ""), f["file_path"]):
            ids.append(make_chunk_id(snapshot_id, f["file_path"], c["chunk_idx"]))
            documents.append(c["content"])
            metadatas.append({
                "workspace_id": str(workspace_id),
                "repository_id": str(repository_id),
                "snapshot_id": str(snapshot_id),
                "commit_sha": commit_sha,
                "file_path": f["file_path"],
                "language": f["language"],
                "start_line": c["start_line"],
                "end_line": c["end_line"],
            })

    if ids:
        for i in range(0, len(ids), 100):
            col.upsert(ids=ids[i : i + 100], documents=documents[i : i + 100], metadatas=metadatas[i : i + 100])
    return len(ids)


def query_chunks(snapshot_id: str, commit_sha: str, query_text: str, n_results: int = 8, collection=None) -> list[dict]:
    col = collection or get_collection()
    res = col.query(
        query_texts=[query_text],
        n_results=n_results,
        where={"$and": [{"snapshot_id": str(snapshot_id)}, {"commit_sha": commit_sha}]},
    )
    docs = (res.get("documents") or [[]])[0]
    metas = (res.get("metadatas") or [[]])[0]
    return [{"content": d, **(m or {})} for d, m in zip(docs, metas, strict=False)]


def delete_by_scope(scope_key: str, scope_id: str, collection=None) -> None:
    col = collection or get_collection()
    col.delete(where={scope_key: str(scope_id)})
