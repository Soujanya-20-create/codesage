# RepoNexus — AI-Powered Repository Intelligence Platform

**Repository intelligence, reimagined.**

RepoNexus is a full-stack, read-only repository intelligence platform that analyzes public GitHub repositories, maps module dependencies and blast radius, scores maintenance risk, scans for security hotspots, generates developer onboarding roadmaps, and answers architectural questions using **Hybrid RAG (BM25 + ChromaDB + Gemini)** with verified `file:line` citations.

---

## Table of Contents
1. [Key Features](#key-features)
2. [Tech Stack](#tech-stack)
3. [System Architecture](#system-architecture)
4. [Security & Zero-Execution Guarantees](#security--zero-execution-guarantees)
5. [Quick Start (Local Development — No Docker Required)](#quick-start-local-development--no-docker-required)
6. [Production Setup (Docker Compose)](#production-setup-docker-compose)
7. [Environment Variables](#environment-variables)
8. [REST API Reference](#rest-api-reference)
9. [Academic Benchmarks & Research](#academic-benchmarks--research)
10. [Testing & Verification](#testing--verification)
11. [Project Structure](#project-structure)

---

## Key Features

- **Read-Only Public GitHub Ingestion:** Validates `https://github.com/{owner}/{repo}` URLs, resolves branch HEAD commit SHAs, and streams tarballs safely without ever cloning or executing repository code.
- **Static Analysis & Symbol Explorer:** Extracts Lines of Code (LOC), Cyclomatic Complexity (CC), Maintainability Index (MI), imports, and functions/classes (`CodeSymbol`) via Python `ast`, `radon`, and JS/TS regex parsers.
- **Predictive Maintenance Risk & Priority Ranking:** Computes bounded file-level risk scores (`0.0–1.0`) and transparent 0–100 priority rankings combining complexity, LOC, coupling, and GitHub commit churn.
- **Interactive Dependency Graph & Change Impact Analysis:** Builds an internal module import graph, detects circular dependencies via DFS, and estimates downstream blast radius (direct/indirect dependents and related tests) via BFS.
- **Security Hotspot Scanner:** Detects hardcoded AWS/GitHub/PEM secrets, `eval()`/`exec()`, `pickle.loads()`, and `subprocess(..., shell=True)` patterns.
- **Hybrid RAG + Gemini AI Q&A:** Fuses BM25 lexical search and ChromaDB semantic vectors with Reciprocal Rank Fusion (RRF), fences untrusted code in XML tags, and verifies every cited file and line range. Gracefully degrades to `degraded_llm` (`503 ai_unavailable`) if `GEMINI_API_KEY` is unset.
- **Developer Onboarding & Exports:** Generates 5-stage developer onboarding roadmaps, supports multi-snapshot commit comparison, and exports intelligence reports in **Markdown**, **JSON**, and **CSV**.
- **Full Auth & 60-30-10 UI/UX:** Argon2id passwords, email verification, password reset, Google OIDC & GitHub OAuth (PKCE S256), session management, and a Next.js 15 App Router UI with **60% White · 30% Black · 10% Blue** Light/Dark workspace toggle.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · shadcn/ui · `@react-bits` · Aceternity UI · Motion |
| **Backend** | Python 3.12+ · FastAPI · SQLAlchemy 2.0 · Pydantic v2 · Celery |
| **AI & Vector Store** | Google Gemini (`google-genai`) · ChromaDB · BM25 + Reciprocal Rank Fusion |
| **Database & Cache** | PostgreSQL 16 (production) / SQLite (local dev) · Alembic · Redis 7 (with in-memory dev fallback) |
| **Auth & Security** | Authlib (Google OIDC + GitHub OAuth PKCE) · Argon2 (`pwdlib`) · PyJWT · `httpx` |
| **Analysis & ML** | `ast` · Radon · scikit-learn · NumPy |

---

## System Architecture

```
Next.js 15 (App Router)  ──HTTP/JSON──▶  FastAPI (/api/v1)
                                             │
                 ┌───────────────────────────┼───────────────────────────┐
                 ▼                           ▼                           ▼
         PostgreSQL / SQLite          Redis / In-Mem              Celery / Local Thread
         (11 relational tables)       (Rate limits & OAuth)       (Snapshot pipeline)
                                                                         │
                                                           ┌─────────────┴─────────────┐
                                                           ▼                           ▼
                                                     ChromaDB (Vectors)          Gemini AI (RAG)
```

Every `analysis_run`, `file_metric`, `code_symbol`, `ai_report`, and ChromaDB chunk is strictly bound to `(snapshot_id, commit_sha)` under an authenticated user's owned `workspace`.

---

## Security & Zero-Execution Guarantees

1. **Zero Code Execution:** Repository files are never executed or imported at runtime.
2. **SSRF Defense:** Outbound requests only target allowlisted hosts (`github.com`, `api.github.com`, `codeload.github.com`, `accounts.google.com`) with DNS resolution blocking private, loopback, and link-local IPs.
3. **Safe Tarball Extraction:** Enforces `MAX_REPO_SIZE_MB`, `MAX_FILES_PER_SNAPSHOT`, and `MAX_FILE_SIZE_KB`, while rejecting symlinks, hardlinks, device nodes, and `..` path traversal.
4. **Prompt Injection Fencing & Secret Redaction:** Untrusted code is redacted for secrets/high-entropy tokens and wrapped in `<untrusted_repo_content>` tags before reaching Gemini.
5. **Tenant Isolation:** Cross-user workspace/repository/snapshot access fails closed with `404` to prevent ID enumeration.

---

## Quick Start (Local Development — No Docker Required)

RepoNexus includes automatic local development fallbacks (SQLite database, in-memory rate limiting, one-click dev email verification, and background-thread snapshot analysis) so you can run the entire stack locally without Docker or Redis.

### 1. Backend Setup
```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS/Linux:
# source .venv/bin/activate

pip install -e ".[dev]"
cp .env.example .env
```

In `backend/.env` for local SQLite mode, set:
```env
APP_ENV=development
DATABASE_URL=sqlite:///./reponexus_local.db
```

Initialize the database tables and start FastAPI:
```bash
python -c "from app.db import engine; from app.models import Base; Base.metadata.create_all(bind=engine)"
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```
*(If port `8000` is occupied on your machine, run on `--port 8001` and set `NEXT_PUBLIC_API_BASE_URL=http://localhost:8001/api/v1` in `frontend/.env`.)*

### 2. Frontend Setup
```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Open:
- **Frontend App:** `http://localhost:5173`
- **Documentation Page:** `http://localhost:5173/docs`
- **Backend Swagger UI:** `http://localhost:8000/docs`

---

## Production Setup (Docker Compose)

1. Copy environment templates and configure production secrets:
   ```bash
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env
   ```
   Ensure `APP_ENV=production` and `SECRET_KEY` is at least 32 random bytes (`openssl rand -hex 32`).
2. Boot PostgreSQL 16, Redis 7, ChromaDB, FastAPI, Celery worker, and Next.js:
   ```bash
   docker compose -f infrastructure/docker-compose.yml up --build -d
   ```
3. Access the production app at `http://localhost:3000` and API docs at `http://localhost:8000/docs`.

---

## Environment Variables

### Backend (`backend/.env`)
| Variable | Description | Default / Example |
| --- | --- | --- |
| `APP_ENV` | `development` or `production` | `development` |
| `SECRET_KEY` | JWT signing secret (min 32 bytes in prod) | `change-me-...` |
| `DATABASE_URL` | PostgreSQL or SQLite SQLAlchemy URL | `postgresql+psycopg://...` |
| `REDIS_URL` | Redis broker & rate-limit store | `redis://localhost:6379/0` |
| `CHROMA_HOST` / `CHROMA_PORT` | ChromaDB server host & port | `localhost` / `8100` |
| `GEMINI_API_KEY` | Google Gemini API key (optional; degrades gracefully) | `""` |
| `GITHUB_API_TOKEN` | Optional GitHub PAT for higher churn-API limits | `""` |
| `GOOGLE_CLIENT_ID` / `SECRET` | Optional Google OIDC credentials | `""` |
| `GITHUB_CLIENT_ID` / `SECRET` | Optional GitHub OAuth credentials | `""` |

### Frontend (`frontend/.env`)
| Variable | Description | Default |
| --- | --- | --- |
| `NEXT_PUBLIC_API_BASE_URL` | FastAPI `/api/v1` base URL | `http://localhost:8000/api/v1` |

---

## REST API Reference

- **Health:** `GET /api/v1/health`
- **Auth:** `POST /api/v1/auth/register`, `/verify-email`, `/login`, `/refresh`, `/logout`, `/password-reset/request`, `/password-reset/confirm`, `GET /api/v1/auth/oauth/{provider}/login`
- **Users:** `GET/PATCH/DELETE /api/v1/users/me`, `GET/DELETE /api/v1/users/me/sessions`
- **Workspaces:** `GET/POST /api/v1/workspaces`, `GET/PATCH/DELETE /api/v1/workspaces/{id}`, `GET /api/v1/workspaces/{id}/stats`
- **Repositories:** `GET/POST /api/v1/workspaces/{id}/repositories`, `GET/DELETE /api/v1/repositories/{id}`, `POST /api/v1/repositories/compare`
- **Snapshots & Intelligence:**
  - `GET/POST /api/v1/repositories/{id}/snapshots`
  - `GET/DELETE /api/v1/snapshots/{id}`, `POST /cancel`, `POST /retry`
  - `GET /api/v1/snapshots/{id}/files`, `/files/content?path=...`, `/symbols?q=...`, `/reports`
  - `GET /api/v1/snapshots/{id}/graph`, `/maintenance`, `/security`, `/onboarding`, `/export?format=markdown|json|csv`
  - `POST /api/v1/snapshots/{id}/impact`, `/ask`, `/ai-summary`

---

## Academic Benchmarks & Research

Reproducible evaluation scripts live in `research/`:
- **Experiment A (Hybrid RAG vs BM25):**
  ```bash
  python research/eval_hybrid_rag.py
  ```
- **Experiment B (Defect Prediction Model Comparison — LR, DT, RF, GB):**
  ```bash
  python research/train_defect_model.py
  ```

---

## Testing & Verification

### Backend
```bash
cd backend
ruff check app tests
pytest -q
```

### Frontend
```bash
cd frontend
npx tsc --noEmit
npm test -- --run
npm run build
```

---

## Project Structure

```
├── backend/
│   ├── alembic/             # Database migrations
│   ├── app/
│   │   ├── api/v1/          # FastAPI routers (auth, users, workspaces, repos, snapshots)
│   │   ├── auth/            # Argon2id, JWT, PKCE OAuth, email, ownership deps
│   │   ├── engines/         # Static AST, ML risk, Hybrid RAG, Graph, Security, Onboarding, Export
│   │   ├── security/        # SSRF guard, safe tarball, redaction, prompt fence, rate limits
│   │   └── tasks/           # Celery worker & snapshot pipeline
│   └── tests/               # Pytest suite (33 tests)
├── frontend/
│   ├── public/images/       # Visual assets for parallax showcase
│   └── src/
│       ├── app/             # Next.js 15 App Router pages (/docs, /security, /privacy, /terms, /app/*)
│       ├── components/      # shadcn/ui, @react-bits, Aceternity UI, AppShell, DependencyGraphView
│       ├── routes/          # Interactive client views (Landing, Auth, Workspaces, Repos, Snapshots, Settings)
│       ├── lib/             # API client, AuthProvider, 60-30-10 ThemeProvider
│       └── styles/          # Design tokens (60% White · 30% Black · 10% Blue)
├── docs/                    # Architecture, security threat model, local setup
├── infrastructure/          # Dockerfiles, docker-compose.yml, nginx.conf
└── research/                # Academic evaluation scripts (Experiment A & B)
```
