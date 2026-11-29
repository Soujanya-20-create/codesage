# RepoNexus Architecture

## System Overview
RepoNexus is a read-only repository intelligence platform built with **FastAPI + SQLAlchemy 2.0 + Celery + PostgreSQL + ChromaDB** on the backend and **Next.js 15 (App Router) + React 19 + TypeScript + Tailwind CSS v4 + shadcn/ui + `@react-bits`** on the frontend.

## Core Intelligence Engines (Decoupled)
1. **Static Analysis & Symbol Engine** (`app/engines/static_analysis.py`, `app/engines/symbol_parser.py`): Python `ast` + `radon` complexity/maintainability/LOC extraction, symbol indexing (`CodeSymbol`), and import extraction.
2. **Predictive Maintenance Engine** (`app/engines/ml_maintenance.py`, `app/engines/reporting.py`): Deterministic risk scoring on LOC, cyclomatic complexity, maintainability, and GitHub REST churn, plus transparent maintenance priority ranking (`0.25*CC + 0.20*churn + 0.15*coupling + 0.30*risk + 0.10*size`).
3. **Hybrid RAG & Generative AI Engine** (`app/engines/hybrid_rag.py`, `app/engines/ai_gemini.py`, `app/engines/vector_store.py`): BM25 + ChromaDB vector retrieval fused with Reciprocal Rank Fusion (RRF), citation verification, and `google-genai` grounded architecture summaries and Q&A.
4. **Dependency & Impact Engine** (`app/engines/dependency_graph.py`): Internal module import graph construction, DFS circular dependency detection, and BFS downstream change-impact estimation.
5. **Security & Onboarding Engine** (`app/engines/security_scan.py`, `app/engines/onboarding.py`): Pattern + Python AST scanning for secrets, `eval`/`exec`, `pickle.loads`, and `shell=True`, plus ordered developer onboarding roadmaps.

Static and ML engines complete and persist independently; if `GEMINI_API_KEY` is missing or quota-limited, AI runs degrade to `degraded_llm` (`503 ai_unavailable` on `/ai-summary` and `/ask`) without blocking snapshot metrics.

## Snapshot + Commit SHA Provenance
Every `analysis_runs`, `file_metrics`, `code_symbols`, `ai_reports`, and ChromaDB chunk is bound to `(snapshot_id, commit_sha)` under an authenticated user's owned `workspace` and public `read_only` `repository`. Ownership checks fail closed with `404` to prevent ID enumeration.
