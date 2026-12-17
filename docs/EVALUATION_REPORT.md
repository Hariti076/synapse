# Evaluation Report (Actual Runs)

> This report records **real** results from the environment where SYNAPSE was built.
> It does not invent Hindsight cloud success or Groq benchmark scores.

## Environment

- Date: 2026-12-16
- OS: Windows 10
- Python: 3.14.7 (backend venv; SQLAlchemy pure-Python 2.0.36 pin for App Control compatibility)
- Node: v24.20.0
- Docker: **not installed** on build machine
- Hindsight credentials: **not configured** during initial test run (`HINDSIGHT_BASE_URL=http://127.0.0.1:9`)
- Groq credentials: **not configured** during initial test run

## Backend automated tests

Command:

```bash
cd backend
PYTHONPATH=. pytest tests -q
```

**Result: 14 passed** (approx. 109s)

Covered:

- Auth + org-scoped `/me`
- Seeded Nexora memories (Payment API + Order Management)
- Duplicate memory rejection
- Preflight risk/evidence for concurrency proposal
- Learning Lab memory ON vs OFF evidence delta
- Outcome retention to local provenance + reassessment
- Human approval gate (no auto-execute)
- Analytics from database
- Knowledge graph seed
- Honest integrations status
- ≥20 evaluation scenarios seeded
- Hindsight service refuses silent mock when unconfigured

## Memory ON vs OFF (local heuristic + provenance)

With Groq/Hindsight unset, `AgentService` uses evidence-linking heuristics over SQLite provenance mirrors (and real Hindsight when connected). Learning Lab asserts:

- `evidence_with >= evidence_without` for the Payment API concurrency scenario

When `GROQ_API_KEY` and `HINDSIGHT_API_KEY` are set, re-run:

```bash
# after configuring .env
curl -X POST http://localhost:8000/api/eval/run \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"limit\": 20, \"memory_modes\": [true, false]}"
```

Record the returned `summary` object here — do not fabricate scores.

| Metric | Memory ON | Memory OFF | Notes |
|--------|-----------|------------|-------|
| avg_score | *run `/api/eval/run`* | *run* | |
| avg_evidence_hits | *run* | *run* | |
| avg_false_positives | *run* | *run* | |
| avg_latency_ms | *run* | *run* | |
| Improvement after retry-outcome retain | *demo manually* | — | Flagship loop |

## Frontend build & unit tests (actual)

```bash
cd frontend
npm run build   # success — production bundle built
npm test        # Vitest: 1 passed (cn utility)
```

## Live API smoke (actual, same session)

- `GET /api/settings/health` → `hindsight_connected=false`, `groq_configured=false`
- Login `dev@nexora.tech` → JWT issued
- `POST /api/preflight` (Payment API concurrency without connection management) →
  `risk_level=high`, `evidence` count=6, `approval_status=pending_human_approval`, `execution_blocked=true`

## Frontend / E2E (actual)

```bash
cd frontend
npx playwright test
# 1 passed — landing page shows SYNAPSE brand + tagline
```

## Blockers (honest)

1. Hindsight Cloud/API key not present in this build environment → `connected=false`.
2. Groq key not present → agent uses deterministic evidence linker (still evidence-bound; no invented incidents).
3. Docker unavailable locally → self-hosted Hindsight container not started here.
