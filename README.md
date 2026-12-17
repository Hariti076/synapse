# SYNAPSE — Organizational Memory & Proactive Failure Prevention Agent

**Never make the same mistake twice.**

SYNAPSE is a persistent-memory AI agent that helps organizations learn from verified incidents, failed attempts, successful solutions, and human feedback — then blocks repeat failures before the next change ships.

It is **not** a generic chatbot. It performs real **Hindsight RETAIN / RECALL / REFLECT**, Groq-backed reasoning, evidence verification, and human approval gates.

## Stack

| Layer | Tech |
|-------|------|
| Frontend | React, TypeScript, Vite, Tailwind CSS, Recharts, React Flow |
| Backend | Python, FastAPI |
| Database | SQLite (PostgreSQL-compatible SQLAlchemy URL) |
| Memory | Vectorize Hindsight (`hindsight-client`) |
| LLM | GroqCloud |
| Tests | Pytest, Vitest, Playwright |
| Deploy prep | Vercel (frontend), Render (API), Docker, GitHub Actions |

## Quick start

### 1. Configure environment

```bash
cp .env.example .env
# Add GROQ_API_KEY and HINDSIGHT_API_KEY when available — see docs/ENVIRONMENT.md
```

### 2. Backend

```bash
python -m venv .venv
# Windows:
.\.venv\Scripts\python -m pip install -r backend\requirements.txt
$env:PYTHONPATH="backend"
.\.venv\Scripts\python -m uvicorn app.main:app --reload --app-dir backend --port 8000
```

API: http://localhost:8000  
Docs: http://localhost:8000/docs

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
```

App: http://localhost:5173

### Demo login (Nexora Technologies)

| Email | Password | Role |
|-------|----------|------|
| `admin@nexora.tech` | `NexoraDemo!2026` | admin |
| `dev@nexora.tech` | `NexoraDemo!2026` | engineer |
| `sre@nexora.tech` | `NexoraDemo!2026` | sre |
| `qa@nexora.tech` | `NexoraDemo!2026` | qa |

Organization slug: `nexora`

## Flagship learning workflow

1. Sign in as `dev@nexora.tech`.
2. Open **Memory Vault** — Payment API pool exhaustion + Order Management related incident.
3. Open **Decision Preflight** — propose increasing Payment API concurrency **without** updating connection management.
4. Review risks, evidence, checklist → **request human approval** (SYNAPSE never auto-executes).
5. Submit **Outcome**: testing found a retry-handler connection leak → RETAIN to Hindsight.
6. Open **Learning Lab** — compare memory ON vs OFF; re-run preflight and confirm the new lesson is considered.

Exact credentials for Hindsight/Groq: [docs/ENVIRONMENT.md](docs/ENVIRONMENT.md)

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Environment & keys](docs/ENVIRONMENT.md)
- [Hindsight integration](docs/HINDSIGHT_INTEGRATION.md)
- [API](docs/API.md)
- [Evaluation report](docs/EVALUATION_REPORT.md)
- [Demo script (3 min)](docs/DEMO_SCRIPT.md)
- [Presentation outline](docs/PRESENTATION_OUTLINE.md)
- [Technical article](docs/TECHNICAL_ARTICLE.md)
- [Social post](docs/SOCIAL_POST.md)
- [Video script](docs/VIDEO_SCRIPT.md)
- [Band AI Desktop usage](docs/BAND_AI_DESKTOP.md)

## Tests

```bash
# Backend
cd backend
set PYTHONPATH=.
..\ .venv\Scripts\python -m pytest tests -q

# Frontend (after UI scaffold)
cd frontend
npm test
npx playwright test
```

## Deployment (do not deploy without permission)

- Frontend: Vercel (`frontend/`, see `frontend/vercel.json`)
- Backend: Render (`render.yaml`)
- Optional local stack: `docker compose up` (requires Docker + Groq key for Hindsight container)

## License

MIT — hackathon project.
