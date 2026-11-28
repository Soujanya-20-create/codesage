<div align="center">

# RepoNexus — AI-Powered Repository Intelligence Platform

**Repository intelligence, reimagined.**

[![Next.js](https://img.shields.io/badge/Next.js-15-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-2563EB?style=for-the-badge&logo=react&logoColor=white)](https://react.dev/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Python](https://img.shields.io/badge/Python-3.12+-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![Google Gemini](https://img.shields.io/badge/Google%20Gemini-2.0%20Flash-4285F4?style=for-the-badge&logo=googlegemini&logoColor=white)](https://ai.google.dev/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Redis](https://img.shields.io/badge/Redis-7-DC382D?style=for-the-badge&logo=redis&logoColor=white)](https://redis.io/)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=for-the-badge&logo=docker&logoColor=white)](https://www.docker.com/)

Read-only GitHub repository ingestion, deterministic AST & complexity metrics, dependency blast radius simulation, security & SBOM auditing, and **Gemini-powered Hybrid RAG** with verified `file:line` citations.

</div>

---

## Table of Contents
1. [What Is Inside RepoNexus](#what-is-inside-reponexus)
2. [How It Works](#how-it-works)
3. [Tech Stack](#tech-stack)
4. [Quick Start (Local Development)](#quick-start-local-development)
5. [OAuth & Gemini AI Setup](#oauth--gemini-ai-setup)
6. [Production Deployment (Docker Compose)](#production-deployment-docker-compose)
7. [API & Innovation Endpoints](#api--innovation-endpoints)
8. [Testing & Verification](#testing--verification)
9. [Project Structure](#project-structure)

---

## What Is Inside RepoNexus

### Core Analysis Engines
- **Read-Only Public GitHub Ingestion:** Validates `https://github.com/{owner}/{repo}` URLs, resolves branch HEAD commit SHAs, and streams tarballs safely without cloning or executing untrusted build scripts.
- **Static AST & Radon Engine:** Extracts Lines of Code (LOC), Cyclomatic Complexity (CC), Maintainability Index (MI), imports, and symbols (`CodeSymbol`) via Python `ast`, `radon`, and JS/TS parsers.
- **Predictive Maintenance Risk:** Computes bounded file-level risk scores (`0.0–1.0`) and transparent 0–100 priority rankings combining complexity, LOC, coupling, and commit churn.
- **Security & Secrets Scanner:** Flags hardcoded AWS/GitHub/PEM secrets, `eval()`/`exec()`, `pickle.loads()`, and `subprocess(..., shell=True)` sinks.
- **Hybrid RAG + Google Gemini Q&A:** Fuses BM25 lexical search with ChromaDB semantic vectors via Reciprocal Rank Fusion (RRF), fences untrusted code in XML tags, and verifies every `file:line` citation.

### Workspace, Chat & Innovation Lab
- **Workspaces Hub & Telemetry Chart:** Search/sort/pin/rename workspaces, seed instant demo snapshots, trigger **Analyze All**, inspect interactive telemetry charts, and replay CLI workflows.
- **Floating Gemini Workspace Assistant:** Bottom-right AI chat (`Ask Gemini AI`) with live access to all workspaces, repositories, snapshots, and top risk hotspots.
- **Snapshot Innovation Lab:**
  - **Blast Radius Simulator:** Direct & transitive dependent impact analysis across module imports.
  - **Snapshot Diff & Risk Drift:** Compare commit snapshots to spot complexity spikes and risk regressions.
  - **AI Refactor Preview:** Read-only unified diff suggestions powered by Gemini.
  - **CycloneDX 1.5 SBOM & Remediation:** Export standardized SBOM JSON + security action items.
  - **Onboarding Playbooks & Quizzes:** Role-tailored (`backend`, `frontend`, `security`) 5-minute guides.
- **Workspace Innovation Lab:**
  - **Cross-Repo Semantic Search** across every repository in a workspace.
  - **Executable Architecture Fitness Rules** (`max_complexity`, `max_risk_score`).
  - **Workspace Health Digest & PR Guardrails** (`PASS` / `BLOCK` Markdown review comments).
- **Full Auth, Profiles & 60-30-10 UI:** Argon2id passwords, email verification, password reset, Google OIDC & GitHub OAuth (PKCE S256), multi-profile switching, active session revocation, and full Light/Dark mode.

---

## How It Works

```text
GitHub Repository / Demo Seed
        │
        ▼  (Read-only tarball stream · Zero code execution)
┌──────────────────────────────────────────────────────────┐
│                  Immutable RepoSnapshot                  │
└───────┬──────────────────┬──────────────────┬────────────┘
        ▼                  ▼                  ▼
  AST & Radon         ML Risk &          Security Scan &
  Call Graph          Hotspots           CycloneDX SBOM
        │                  │                  │
        └──────────────────┼──────────────────┘
                           ▼
             BM25 + ChromaDB Vector Index
                           │
                           ▼
        Google Gemini AI (Grounded file:line Citations)
```

1. **Connect a Repository:** Create a workspace in `/app`, paste a public GitHub URL (or click **Seed Demo** for an instant `pallets/flask` snapshot).
2. **Parallel Analysis Pipeline:** RepoNexus parses files deterministically, builds the import graph, scores risk hotspots, scans for security issues, and indexes semantic chunks.
3. **Explore & Simulate:** Inspect the **Code Explorer**, **Dependencies**, **Security**, **Innovation Lab**, or ask the **Ask Gemini AI** assistant in the bottom-right corner.
4. **Export & Enforce:** Export Markdown, JSON, CSV, or CycloneDX SBOM reports and run Architecture Fitness checks.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · shadcn/ui · Aceternity · React Bits · Libraries.dev · Motion |
| **Backend** | Python 3.12+ · FastAPI · SQLAlchemy 2.0 · Pydantic v2 · Celery |
| **AI & Vectors** | Google Gemini (`google-genai`) · ChromaDB · BM25 + Reciprocal Rank Fusion |
| **Data & Cache** | PostgreSQL 16 (Production) / SQLite (Local Dev) · Alembic · Redis 7 (with in-memory dev fallback) |
| **Auth & Security** | Authlib (Google OIDC + GitHub PKCE OAuth) · Argon2 (`pwdlib`) · PyJWT · `httpx` |

---

## Quick Start (Local Development)

### 1. Backend (`http://127.0.0.1:8001`)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\activate
pip install -e ".[dev]"
copy .env.example .env
# Edit backend/.env for local SQLite + Gemini key:
# APP_ENV=development
# DATABASE_URL=sqlite:///./reponexus_local.db
# FRONTEND_URL=http://localhost:5173
# BACKEND_URL=http://localhost:8001
# GEMINI_API_KEY=your-gemini-api-key

.\.venv\Scripts\alembic.exe upgrade head
.\.venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8001 --reload
```

### 2. Frontend (`http://localhost:5173`)
```powershell
cd frontend
npm install
# Create frontend/.env.local:
# NEXT_PUBLIC_API_BASE_URL=http://localhost:8001/api/v1
npm run dev
```

Open **`http://localhost:5173`**, visit **`/login`**, or click the **Demo** button (`demo@reponexus.dev` / `DemoPassword123!` when seeded).

---

## OAuth & Gemini AI Setup

Set these keys in `backend/.env`:
```env
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
GITHUB_CLIENT_ID=...
GITHUB_CLIENT_SECRET=...
GEMINI_API_KEY=...
GEMINI_MODEL=gemini-2.0-flash
```

Register these exact **Authorized Redirect URIs**:
- **Google OAuth:**
  - Local: `http://localhost:8001/api/v1/auth/oauth/google/callback`
  - Production: `https://api.reponexus.dev/api/v1/auth/oauth/google/callback`
- **GitHub OAuth:**
  - Local: `http://localhost:8001/api/v1/auth/oauth/github/callback`
  - Production: `https://api.reponexus.dev/api/v1/auth/oauth/github/callback`

---

## Production Deployment (Docker Compose)

1. Copy `backend/.env.example` to `backend/.env` and set production secrets:
   - `APP_ENV=production`
   - `SECRET_KEY` (32+ random bytes)
   - `FRONTEND_URL`, `BACKEND_URL`, `ALLOWED_ORIGINS` set to your HTTPS domains
   - Strong PostgreSQL password in `DATABASE_URL`
   - `GEMINI_API_KEY`, OAuth credentials, and `SMTP_*` settings
2. Launch all services (PostgreSQL, Redis, ChromaDB, FastAPI, Celery worker, Next.js, Nginx):
   ```bash
   docker compose -f infrastructure/docker-compose.yml up -d --build
   ```
3. Run database migrations inside the backend container:
   ```bash
   docker compose -f infrastructure/docker-compose.yml exec backend alembic upgrade head
   ```

---

## API & Innovation Endpoints

- **Auth:** `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `POST /api/v1/auth/refresh`, `GET /api/v1/auth/oauth/{provider}/login`
- **Users & Profiles:** `GET/PATCH/DELETE /api/v1/users/me`, `POST /api/v1/users/profiles`, `POST /api/v1/users/me/change-password`, `GET /api/v1/users/me/quota`, `GET /api/v1/users/me/export`
- **Workspaces & Chat:** `GET/POST /api/v1/workspaces`, `GET /api/v1/workspaces/search`, `POST /api/v1/workspaces/chat`, `POST /api/v1/workspaces/{id}/seed-demo`, `POST /api/v1/workspaces/{id}/analyze-all`, `GET /api/v1/workspaces/{id}/overview`
- **Innovation Lab:**
  - `GET /api/v1/innovations/snapshots/{id}/diff`
  - `GET /api/v1/innovations/snapshots/{id}/blast-radius`
  - `POST /api/v1/innovations/snapshots/{id}/refactor-preview`
  - `GET /api/v1/innovations/snapshots/{id}/playbook`
  - `GET /api/v1/innovations/snapshots/{id}/sbom`
  - `GET /api/v1/innovations/workspaces/{id}/semantic-search`
  - `POST /api/v1/innovations/workspaces/{id}/fitness-check`
  - `GET /api/v1/innovations/workspaces/{id}/digest`

---

## Testing & Verification

```powershell
# Backend lint & tests
cd backend
.\.venv\Scripts\ruff.exe check app tests
.\.venv\Scripts\pytest.exe -q

# Frontend types, unit tests & production build
cd frontend
npx tsc --noEmit
npm test -- --run
npm run build
```

---

## Project Structure

```text
Proct/
├── backend/
│   ├── alembic/                  # Database migrations
│   ├── app/
│   │   ├── api/v1/               # FastAPI routers (auth, users, workspaces, repositories, snapshots, innovations)
│   │   ├── auth/                 # Argon2id, JWT, PKCE OAuth, email tokens
│   │   ├── engines/              # AST/Radon, dependency graph, ML risk, security, Hybrid RAG, Gemini
│   │   ├── security/             # SSRF, archive guards, prompt fencing, rate limiting
│   │   ├── models.py             # SQLAlchemy 2.0 ORM models
│   │   └── schemas.py            # Pydantic v2 schemas
│   ├── tests/                    # Pytest integration & workflow suite
│   └── .env.example              # Production-ready environment template
├── frontend/
│   ├── src/app/                  # Next.js 15 App Router pages (/, /contact, /login, /register, /app/*)
│   ├── src/components/           # AppShell, Dock, WorkspaceAssistant, Innovation Lab, React Bits, UI
│   └── src/routes/               # Client route views
├── infrastructure/               # Dockerfiles, docker-compose.yml, nginx.conf
└── docs/                         # Architecture & technical documentation
```
