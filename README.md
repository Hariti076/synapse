# SYNAPSE — Organizational Memory & Proactive Failure Prevention Agent

**Never make the same mistake twice.**

SYNAPSE is a **memory-first agentic system**: it assigns investigation missions, independently selects tools (including real Hindsight **RETAIN / RECALL / REFLECT**), evaluates evidence, requests human approval, and learns from verified outcomes.

It is **not** a generic chatbot and does **not** autonomously change production infrastructure.

## Stack

| Layer | Tech |
|-------|------|
| Frontend | React, TypeScript, Vite, Tailwind CSS, Recharts, React Flow |
| Backend | Python, FastAPI |
| Database | SQLite (PostgreSQL-compatible SQLAlchemy URL) |
| Memory | Vectorize Hindsight (`hindsight-client`) |
| LLM | GroqCloud (function calling + JSON validation) |
| Tests | Pytest, Vitest, Playwright |
| Deploy prep | Vercel (frontend), Render (API), Docker, GitHub Actions |

## Quick start

### 1. Configure environment

```bash
cp .env.example .env
# Add GROQ_API_KEY and HINDSIGHT_API_KEY — see docs/ENVIRONMENT.md
```

Never commit `.env`. Keys stay backend-only.

### 2. Backend

```bash
python -m venv .venv
# Windows:
.\.venv\Scripts\python -m pip install -r backend\requirements.txt
$env:PYTHONPATH="backend"
.\.venv\Scripts\python -m uvicorn app.main:app --reload --app-dir backend --port 8000
```

API: http://localhost:8000 · Docs: http://localhost:8000/docs

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
```

App: http://localhost:5173

### Demo login (Nexora Technologies — demo workspace only)

These credentials are **public demo accounts** for the seeded Nexora org. They are not personal or production secrets. Use only against a local/demo SYNAPSE instance.

| Email | Password | Role |
|-------|----------|------|
| `admin@nexora.tech` | `NexoraDemo!2026` | admin |
| `dev@nexora.tech` | `NexoraDemo!2026` | engineer |
| `sre@nexora.tech` | `NexoraDemo!2026` | sre |
| `qa@nexora.tech` | `NexoraDemo!2026` | qa |

Organization slug: `nexora`

## Agent workflow (primary demo)

1. Sign in → **Agent Console** (`/app`).
2. Assign a natural-language mission (e.g. Payment API concurrency without pool changes).
3. Observe live tool selection logs, recalled memories, risks, and recommendations.
4. Approve / reject (human gate — execution always blocked).
5. Record a **verified** learning outcome → Hindsight RETAIN.
6. Re-run a related mission / Learning Lab three-mode compare to show influence.

Optional: **DEMO EVENT SIMULATOR** on the console, or a real signed webhook:

`POST /api/webhooks/events` with `X-Synapse-Signature: sha256=<hmac>`  
(see `docs/API.md` and `.env.example` `SYNAPSE_WEBHOOK_SECRET`).

## Learning Lab (fair comparison)

Same proposal + same Groq model across three modes:

1. No historical memory  
2. Local SQLite memory only  
3. Hindsight-powered memory  

## UI preview (Warm Luxury)

Final approved design screenshots (representative set):

- Landing: `docs/ui-redesign-2026/warm-luxury-final/landing-1440.png`
- Agent Console: `docs/ui-redesign-2026/warm-luxury-final/agent-console-1440.png`
- Full tour (desktop/mobile): `docs/acceptance/screenshots/`

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Environment & keys](docs/ENVIRONMENT.md)
- [Hindsight integration](docs/HINDSIGHT_INTEGRATION.md)
- [Hindsight & Band AI compliance](docs/COMPLIANCE_HINDSIGHT_BAND.md)
- [API](docs/API.md)
- [Install](docs/INSTALL.md)
- [Submission readiness](docs/SUBMISSION_READINESS_REPORT.md)
- [Hackathon acceptance report](docs/HACKATHON_ACCEPTANCE_REPORT.md)
- [Demo script](docs/DEMO_SCRIPT.md)
- [Band AI Desktop usage](docs/BAND_AI_DESKTOP.md)
- [LICENSE](LICENSE) (MIT)

## Tests & builds

```bash
# Backend
cd backend
..\ .venv\Scripts\python -m pytest tests -q

# Frontend production build
cd frontend
npm run build
```

## Deployment (do not deploy without permission)

- Frontend: Vercel (`frontend/`, `frontend/vercel.json`) — set `VITE_API_BASE_URL`
- Backend: Render (`render.yaml`) — set `GROQ_API_KEY`, `HINDSIGHT_API_KEY`, `SYNAPSE_CORS_ORIGINS`, `SYNAPSE_WEBHOOK_SECRET`
- Optional: `docker compose up`

## GitHub repository prep

1. Create an empty GitHub repo (private or public as required by the hackathon).
2. Add remote: `git remote add origin git@github.com:<org>/<repo>.git`
3. Push only after explicit owner approval: `git push -u origin HEAD`
4. Ensure GitHub Actions secrets (if used) never mirror committed `.env` files.

## License

MIT — hackathon project.
