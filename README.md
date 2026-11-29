<div align="center">

# RepoNexus

### AI-Powered, Read-Only Repository Intelligence Platform

*Repository intelligence, reimagined — deterministic AST metrics, dependency blast radius, security & SBOM auditing, and Gemini Hybrid RAG with verified `file:line` citations.*

[![Next.js](https://img.shields.io/badge/Next.js-15-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-2563EB?style=for-the-badge&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Python](https://img.shields.io/badge/Python-3.12+-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![Google Gemini](https://img.shields.io/badge/Google%20Gemini-2.0%20Flash-4285F4?style=for-the-badge&logo=googlegemini&logoColor=white)](https://ai.google.dev/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Redis](https://img.shields.io/badge/Redis-7-DC382D?style=for-the-badge&logo=redis&logoColor=white)](https://redis.io/)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=for-the-badge&logo=docker&logoColor=white)](https://www.docker.com/)

[Features](#what-is-inside-reponexus) · [Architecture](#system-architecture) · [Quick Start](#quick-start-local-development) · [OAuth & AI](#oauth--gemini-ai-setup) · [Deploy on Render](#deploy-to-production-on-render-frontend--backend) · [Docker Compose](#production-deployment-docker-compose) · [API Reference](#api-reference) · [Project Structure](#project-structure)

</div>

---

## Overview

**RepoNexus** gives engineering teams, security reviewers, and researchers complete visibility into any public GitHub codebase **without cloning untrusted code onto a developer machine or executing build scripts**.

Every repository ingestion produces an **immutable, commit-pinned snapshot (`RepoSnapshot`)**. Deterministic static analyzers, dependency graph engines, ML maintenance risk models, and a **BM25 + ChromaDB + Google Gemini Hybrid RAG** pipeline run against that snapshot — guaranteeing every AI answer, refactoring preview, and security finding is grounded in exact `file:line` evidence.

---

## What Is Inside RepoNexus

### 1. Deterministic Intelligence Engines
| Engine | Capabilities | Implementation |
| --- | --- | --- |
| **GitHub Ingestion** | Validates public HTTPS URLs, resolves branch HEAD SHAs, streams tarballs safely with size/count limits | [github_fetch.py](backend/app/engines/github_fetch.py) |
| **Static AST & Radon** | Extracts LOC, Cyclomatic Complexity (CC), Maintainability Index (MI), imports, and functions/classes | [static_analysis.py](backend/app/engines/static_analysis.py) |
| **Dependency & Impact** | Builds internal module graphs, detects circular dependencies (DFS), and calculates blast radius (BFS) | [dependency_graph.py](backend/app/engines/dependency_graph.py) |
| **ML Risk & Priority** | Bounded `0.0–1.0` file risk scores and 0–100 priority rankings combining complexity, LOC, coupling, and churn | [ml_maintenance.py](backend/app/engines/ml_maintenance.py) |
| **Security Scanner** | Detects hardcoded AWS/GitHub/PEM secrets, `eval()`/`exec()`, `pickle.loads()`, and `shell=True` sinks | [security_scan.py](backend/app/engines/security_scan.py) |
| **Hybrid RAG + Gemini** | Fuses BM25 lexical search + ChromaDB vectors via Reciprocal Rank Fusion (RRF) with verified citations | [hybrid_rag.py](backend/app/engines/hybrid_rag.py) |

### 2. Workplace, AI Assistant & Innovation Lab
- **Workspaces Hub & Telemetry Chart:** Search, sort, pin, and rename workspaces; trigger **Seed Demo** or **Analyze All**; inspect live repository/snapshot/risk telemetry charts; and replay CLI sessions.
- **Floating Gemini Workspace Assistant:** Always-available bottom-right chat (`Ask Gemini AI`) in the workplace with live read-only context across all workspaces, repositories, snapshots, and top risk hotspots.
- **Universal Search (`Ctrl+K`):** Instant search across workspaces and repositories from the top header and bottom macOS-style `<Dock />`.
- **Snapshot Innovation Lab** (`/app/snapshots/[id]` → **Innovation Lab** tab):
  - **Blast Radius Simulator:** Select any file to compute direct and transitive dependents and impact percentage.
  - **Snapshot Diff & Risk Drift:** Compare commit snapshots to detect newly added files, complexity spikes, and risk drift.
  - **AI Refactor Preview:** Read-only unified diff suggestions powered by Google Gemini.
  - **CycloneDX 1.5 SBOM & Remediation:** Export standardized SBOM JSON + actionable security checklists.
  - **Role Onboarding Playbooks & Quizzes:** Interactive 5-minute paths for `backend`, `frontend`, and `security` engineers.
- **Workspace Innovation Lab** (`/app`):
  - **Cross-Repo Semantic Search:** Search symbols, modules, and code snippets across every repository in a workspace.
  - **Executable Architecture Fitness Rules:** Enforce `max_complexity` and `max_risk_score` thresholds across all snapshots.
  - **Health Digest & PR Guardrails:** Generate ready-to-post GitHub PR Markdown guardrail reviews (`PASS` / `BLOCK`).

### 3. Authentication, Profiles & 60-30-10 Design System
- **Auth & Security:** Argon2id password hashing, email verification, password reset, **Google OIDC** & **GitHub OAuth (PKCE S256)**, multi-session revocation, and strict SSRF/prompt-fencing protections.
- **Multi-Profile Settings:** Edit profile bio, avatar, GitHub handle, default export/sort preferences, change password, export portable profile JSON, or create a new profile that must verify its own email before sign-in.
- **Theme-Aware UI:** 60% White · 30% Black · 10% Electric Blue (`#2563EB`) design system with full Light/Dark mode support across the Landing Page, Auth pages, Contact Us (`/contact`), and Workplace (`/app`).

---

## System Architecture

```text
┌───────────────────────────────────────────────────────────────────────────┐
│                         Frontend (Next.js 15 App Router)                  │
│   Landing (/) · Auth (/login, /register) · Contact (/contact) · /app/*    │
└─────────────────────────────────────┬─────────────────────────────────────┘
                                      │ HTTPS / REST JSON (+ Bearer JWT)
                                      ▼
┌───────────────────────────────────────────────────────────────────────────┐
│                          Backend API (FastAPI /api/v1)                    │
│  Auth · Users · Workspaces · Repositories · Snapshots · Innovation Lab    │
└──────────┬──────────────────────────┬──────────────────────────┬──────────┘
           │                          │                          │
           ▼                          ▼                          ▼
┌─────────────────────┐   ┌───────────────────────┐   ┌─────────────────────┐
│ PostgreSQL / SQLite │   │  Redis / In-Mem TTL   │   │ Celery / Background │
│   (Relational DB)   │   │ (Rate Limit & OAuth)  │   │  Analysis Pipeline  │
└─────────────────────┘   └───────────────────────┘   └──────────┬──────────┘
                                                                 │
                              ┌──────────────────────────────────┴──────────┐
                              ▼                                             ▼
                   ┌─────────────────────┐                       ┌─────────────────────┐
                   │   ChromaDB Vectors  │                       │  Google Gemini API  │
                   │  (Semantic Chunks)  │                       │ (Grounded Q&A/Diff) │
                   └─────────────────────┘                       └─────────────────────┘
```

### Security & Zero-Execution Guarantees
1. **No `git clone` / No Code Execution:** Repository archives are streamed into bounded temporary memory/paths with zip-slip/symlink traversal checks (`app/security/archive.py`) and never executed.
2. **SSRF & URL Validation:** Only public `https://github.com/{owner}/{repo}` targets are accepted; private/loopback IP ranges are blocked (`app/security/ssrf.py`).
3. **Prompt Injection Fencing:** Untrusted repository source code is wrapped in strict XML fences before reaching Gemini (`app/security/prompt_fence.py`), and every returned citation is verified against actual snapshot line ranges.
4. **Graceful AI Degradation:** If `GEMINI_API_KEY` is missing or rate-limited, all deterministic engines remain 100% functional and AI endpoints degrade cleanly.

---

## Quick Start (Local Development)

### Prerequisites
- **Python 3.12+**
- **Node.js 20+** and **npm**
- *(Optional)* **Docker Desktop** for PostgreSQL, Redis, and ChromaDB (SQLite + in-memory fallback work automatically out of the box)

### 1. Start the Backend (`http://127.0.0.1:8001`)

**Windows (PowerShell):**
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\activate
pip install -e ".[dev]"
copy .env.example .env
```

Update `backend/.env` for local SQLite development:
```env
APP_ENV=development
SECRET_KEY=local-dev-secret-key-change-in-production-min-32-bytes
FRONTEND_URL=http://localhost:5173
BACKEND_URL=http://localhost:8001
ALLOWED_ORIGINS=http://localhost:5173
DATABASE_URL=sqlite:///./reponexus_local.db
GEMINI_API_KEY=your-gemini-api-key
```

Run migrations and start FastAPI:
```powershell
.\.venv\Scripts\alembic.exe upgrade head
.\.venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8001 --reload
```

### 2. Start the Frontend (`http://localhost:5173`)
```powershell
cd frontend
npm install
```

Create `frontend/.env.local`:
```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:8001/api/v1
```

Start the Next.js dev server:
```powershell
npm run dev
```

### 3. First Walkthrough
1. Open **`http://localhost:5173`**.
2. Click **Sign in** (`/login`) — use **Create account** (`/register`), sign in with **Google/GitHub**, or use the **Demo** button (`demo@reponexus.dev` / `DemoPassword123!` when seeded).
3. Inside **`/app`**, click **Seed Demo** on a workspace to inspect a full `pallets/flask` snapshot immediately, or paste any public GitHub URL in **Repositories**.
4. Open **Ask Gemini AI** in the bottom-right corner to query all your workspaces and workflows.

---

## OAuth & Gemini AI Setup

Add these credentials in `backend/.env`:
```env
GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-google-client-secret
GITHUB_CLIENT_ID=your-github-oauth-client-id
GITHUB_CLIENT_SECRET=your-github-oauth-client-secret
GEMINI_API_KEY=your-google-gemini-api-key
GEMINI_MODEL=gemini-3.5-flash
```

Register these exact **Authorized Redirect URIs** in Google Cloud Console and GitHub Developer Settings:

| Provider | Environment | Redirect URI |
| --- | --- | --- |
| **Google OIDC** | Local (`8001`) | `http://localhost:8001/api/v1/auth/oauth/google/callback` |
| **Google OIDC** | Render | `https://reponexus-api.onrender.com/api/v1/auth/oauth/google/callback` |
| **GitHub OAuth** | Local (`8001`) | `http://localhost:8001/api/v1/auth/oauth/github/callback` |
| **GitHub OAuth** | Render | `https://reponexus-api.onrender.com/api/v1/auth/oauth/github/callback` |

---

## Deploy to Production on Render (Frontend + Backend)

The **[render.yaml](render.yaml)** Blueprint provisions the **Next.js frontend**, **FastAPI backend**, **Celery analysis worker**, **private ChromaDB with persistent disk**, and **Redis**. The worker and ChromaDB require paid Render compute and disk. Supply an existing PostgreSQL database URL when the Blueprint first creates the API.

### Step 1 — Push Your Repository to GitHub
Ensure your latest code (including `render.yaml`) is pushed to `main` on GitHub (`Soujanya-20-create/reponexus`).

### Step 2 — Create a Render Blueprint
1. Sign in to **[Render Dashboard](https://dashboard.render.com/)**.
2. Click **New + → Blueprint**.
3. Connect your GitHub account and select **`Soujanya-20-create/reponexus`**.
4. Render reads `render.yaml` and creates 5 resources:
   - **`reponexus-api`** (Python FastAPI web service, `rootDir: backend`, runs `alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port $PORT`, healthcheck `/api/v1/health`)
   - **`reponexus-web`** (Node.js Next.js 15 web service, `rootDir: frontend`, runs `npm install && npm run build` and `npm run start -- -H 0.0.0.0 -p $PORT`)
   - **`reponexus-redis`** (Managed Redis, wired to `REDIS_URL`)
   - **`reponexus-worker`** (Celery worker that processes queued repository snapshots)
   - **`reponexus-chroma`** (private persistent vector store)
5. Set `DATABASE_URL` to the connection URL for a dedicated RepoNexus database, using the `postgresql+psycopg://` driver prefix, then click **Apply**. If sharing a Postgres instance, create a separate logical database first and use its name in the URL path. Keep the URL in Render's secret environment settings, never in Git.

### Step 3 — Configure Environment Variables on Render
Once Render creates the services and assigns their URLs (for example `https://reponexus-api.onrender.com` and `https://reponexus-web.onrender.com`):

1. **In `reponexus-web` → Environment**, set:
   ```env
   NEXT_PUBLIC_API_BASE_URL=https://reponexus-api.onrender.com/api/v1
   ```
   The Next.js server rewrites browser requests from `/api/v1/*` to this backend URL. Deploy the frontend after changing it.

2. **In `reponexus-api` → Environment**, set:
   ```env
   DATABASE_URL=postgresql+psycopg://USER:PASSWORD@HOST:5432/reponexus
   FRONTEND_URL=https://reponexus-web.onrender.com
   BACKEND_URL=https://reponexus-api.onrender.com
   ALLOWED_ORIGINS=https://reponexus-web.onrender.com
   GEMINI_API_KEY=your-google-gemini-api-key
   GOOGLE_CLIENT_ID=your-google-client-id
   GOOGLE_CLIENT_SECRET=your-google-client-secret
   GITHUB_CLIENT_ID=your-github-client-id
   GITHUB_CLIENT_SECRET=your-github-client-secret
   RESEND_API_KEY=your-resend-api-key
   SMTP_FROM_EMAIL=verified-sender@your-domain.example
   ```
   Use the actual API hostname if Render assigns a different one. `sync: false` prompts only when a Blueprint first creates a service; edit the existing service's Environment page for later changes.

The API, worker, and ChromaDB must all be healthy before repository analysis and vector search are available. Render's persistent disks require paid compute. Configure a durable PostgreSQL database and backups before production traffic.

For verification and password reset emails, configure `RESEND_API_KEY` and a sender address verified with Resend. The HTTPS API takes precedence over SMTP. Render free web services cannot use common SMTP ports 25, 465, or 587. Without a working email transport, production registration returns 503 instead of creating an unusable account. Password reset always returns the same response for existing and unknown addresses; check backend logs if delivery fails. Refresh sessions use a secure, HTTP-only, same-origin cookie. OAuth callbacks exchange a short-lived, one-use ticket after returning to the frontend.

The Google and GitHub sign-in buttons navigate directly to the API host. This allows Render's free-service wake-up page to finish before the provider redirect; the callback still returns to the frontend and exchanges the ticket through the same-origin API path. If a provider page has been left open for more than 10 minutes, start a fresh sign-in from `/login` so its OAuth state has not expired.

### Step 4 — Configure OAuth Redirect URIs
Add your Render backend callback URLs in **Google Cloud Console** and **GitHub OAuth App** settings:
- **Google OAuth Redirect URI:** `https://reponexus-api.onrender.com/api/v1/auth/oauth/google/callback`
- **GitHub OAuth Callback URL:** `https://reponexus-api.onrender.com/api/v1/auth/oauth/github/callback`

### Step 5 — Verify Live Deployment
```bash
curl -fsS https://reponexus-api.onrender.com/api/v1/health
```
Then open **`https://reponexus-web.onrender.com`** in your browser.

---

## Production Deployment (Docker Compose)

The production stack in `infrastructure/docker-compose.yml` provisions **PostgreSQL 16**, **Redis 7**, **ChromaDB**, **FastAPI**, **Celery Worker**, and **Next.js 15**.

1. **Configure Environment:**
   ```bash
   cp backend/.env.example backend/.env
   cp infrastructure/.env.example infrastructure/.env
   ```
   Ensure:
   - `APP_ENV=production`
   - `SECRET_KEY` is a random 64-char hex string (`openssl rand -hex 32`)
   - `FRONTEND_URL`, `BACKEND_URL`, and `ALLOWED_ORIGINS` match your production HTTPS origins
   - `DATABASE_URL`, `REDIS_URL`, `CHROMA_HOST`, `GEMINI_API_KEY`, and either `RESEND_API_KEY` or working `SMTP_*` are populated
   - Set `POSTGRES_PASSWORD` in `infrastructure/.env` to a long URL-safe random value. Set `FRONTEND_URL` and `BACKEND_URL` to the public HTTPS URLs that reach the frontend and API.
   - Put a TLS reverse proxy in front of port 3000. The Compose stack publishes only the frontend; its `/api/v1/*` rewrite reaches the private API. Set `BACKEND_URL` to the public origin that routes those API paths for OAuth callbacks (usually the same value as `FRONTEND_URL`).

2. **Build & Start Stack:**
   ```bash
   docker compose -f infrastructure/docker-compose.yml up -d --build
   ```

3. **Apply Database Migrations:**
   ```bash
   docker compose -f infrastructure/docker-compose.yml exec backend alembic upgrade head
   ```

4. **Verify Health:**
   ```bash
   curl -fsS http://localhost:3000/api/v1/health
   ```

---

## API Reference

| Group | Method & Path | Purpose |
| --- | --- | --- |
| **Health** | `GET /api/v1/health` | Service liveness check |
| **Auth** | `POST /api/v1/auth/register`, `POST /login`, `POST /refresh`, `POST /logout` | Email/password auth & token rotation |
| **OAuth** | `GET /api/v1/auth/oauth/{provider}/login`, `GET /.../callback` | Google OIDC & GitHub PKCE OAuth |
| **Users** | `GET/PATCH/DELETE /api/v1/users/me`, `POST /profiles`, `GET /quota`, `GET /export` | Profile management, verified profile creation & data export |
| **Workspaces** | `GET/POST /api/v1/workspaces`, `GET /search`, `POST /chat`, `GET /{id}/overview` | Workspace CRUD, universal search & Gemini chat |
| **Automation** | `POST /api/v1/workspaces/{id}/seed-demo`, `POST /{id}/analyze-all` | Demo seeding & batch repository analysis |
| **Repos & Snaps** | `POST /api/v1/workspaces/{id}/repositories`, `GET /api/v1/snapshots/{id}/*` | Ingestion, AST metrics, graphs & Q&A |
| **Innovation Lab** | `GET /api/v1/innovations/snapshots/{id}/diff`, `blast-radius`, `playbook`, `sbom` | Diff drift, blast radius, onboarding & CycloneDX SBOM |
| **Innovation Lab** | `POST /api/v1/innovations/snapshots/{id}/refactor-preview` | Gemini unified diff refactor preview |
| **Innovation Lab** | `GET /api/v1/innovations/workspaces/{id}/semantic-search`, `digest`, `POST /fitness-check` | Cross-repo search, fitness rules & PR guardrails |

Interactive OpenAPI/Swagger docs are available locally at **`http://127.0.0.1:8001/docs`**.

---

## Testing & Verification

```powershell
# Backend lint + unit & integration tests (34 tests)
cd backend
.\.venv\Scripts\ruff.exe check app tests
.\.venv\Scripts\pytest.exe -q

# Frontend TypeScript check + Vitest suite + Next.js production build
cd frontend
npx tsc --noEmit
npm test -- --run
npm run build
```

---

## Project Structure

```text
Proct/
├── .github/workflows/ci.yml      # GitHub Actions CI (ruff, pytest, tsc, vitest, build)
├── backend/
│   ├── alembic/                  # SQLAlchemy Alembic schema migrations
│   ├── app/
│   │   ├── api/v1/               # FastAPI routers (auth, users, workspaces, repositories, snapshots, innovations)
│   │   ├── auth/                 # Argon2id, JWT, PKCE OAuth, email verification
│   │   ├── engines/              # AST/Radon, dependency graph, ML risk, security, Hybrid RAG, Gemini
│   │   ├── security/             # SSRF, archive guards, prompt fencing, rate limiting
│   │   ├── config.py             # Pydantic v2 settings loader
│   │   ├── models.py             # SQLAlchemy 2.0 ORM models
│   │   └── schemas.py            # Request/response schemas
│   ├── tests/                    # Pytest test suite
│   └── .env.example              # Production environment template
├── frontend/
│   ├── src/app/                  # Next.js 15 App Router routes (/, /contact, /login, /register, /app/*)
│   ├── src/components/           # AppShell, Dock, WorkspaceAssistant, Innovation Lab, React Bits, UI
│   ├── src/lib/                  # API client, AuthProvider, ThemeProvider
│   └── src/routes/               # Page views
├── infrastructure/
│   ├── backend.Dockerfile
│   ├── frontend.Dockerfile
│   ├── docker-compose.yml        # Full production stack
│   └── nginx.conf                # Reverse proxy configuration
├── docs/                         # Architecture & technical documentation
├── research/                     # Evaluation & model training scripts
└── README.md
```

---

<div align="center">
Built with precision · 60% White · 30% Black · 10% Electric Blue
</div>
