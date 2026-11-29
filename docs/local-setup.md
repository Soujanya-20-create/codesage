# RepoNexus Local Setup

## Prerequisites
- **Python 3.12+**
- **Node.js 22+**
- **Docker & Docker Compose** (optional — required only for PostgreSQL 16, Redis 7, ChromaDB production mode)

---

## Option A: Quick Local Development (No Docker Required)

1. **Backend:**
   ```bash
   cd backend
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1   # Windows PowerShell
   pip install -e ".[dev]"
   cp .env.example .env
   ```
   Set `DATABASE_URL=sqlite:///./reponexus_local.db` in `backend/.env`, then initialize and run:
   ```bash
   python -c "from app.db import engine; from app.models import Base; Base.metadata.create_all(bind=engine)"
   uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
   ```

2. **Frontend (Next.js 15):**
   ```bash
   cd frontend
   npm install
   cp .env.example .env
   npm run dev
   ```
   Open `http://localhost:5173`.

---

## Option B: Full Stack via Docker Compose

1. Copy environment templates:
   - `cp backend/.env.example backend/.env`
   - `cp frontend/.env.example frontend/.env`
2. Set `SECRET_KEY` (at least 32 chars) and optional `GOOGLE_CLIENT_ID`/`SECRET`, `GITHUB_CLIENT_ID`/`SECRET`, `GITHUB_API_TOKEN`, `GEMINI_API_KEY` in `backend/.env`.
3. Boot all services:
   ```bash
   docker compose -f infrastructure/docker-compose.yml up --build
   ```
4. Open `http://localhost:3000` (Next.js UI) and `http://localhost:8000/docs` (FastAPI OpenAPI).

---

## Running Tests
- **Backend:** `cd backend && ruff check app tests && pytest -q`
- **Frontend:** `cd frontend && npx tsc --noEmit && npm test -- --run && npm run build`
