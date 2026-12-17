# SYNAPSE API Documentation

Base URL: `http://localhost:8000`  
Interactive docs: `http://localhost:8000/docs`

## Auth

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/auth/signup` | Create org + admin/engineer user |
| POST | `/api/auth/login` | `{email,password,organization_slug}` → JWT |
| GET | `/api/auth/me` | Current user + organization |

## Memories

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/memories` | List/filter vault (`q`, `memory_type`, `service`, `team`) |
| GET | `/api/memories/{id}` | Inspect one record |
| POST | `/api/memories` | Create + optional Hindsight RETAIN |
| POST | `/api/memories/recall` | Direct Hindsight RECALL |

## Agent

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/incidents/analyze` | Incident Intelligence |
| POST | `/api/preflight` | Decision Preflight (memory on/off) |
| GET | `/api/preflight` | List assessments |
| GET | `/api/preflight/{id}` | Assessment detail |
| POST | `/api/preflight/{id}/approval` | Human approval |
| POST | `/api/outcomes` | Outcome Learning → RETAIN |
| POST | `/api/learning-lab/compare` | Memory ON vs OFF |

## Intelligence surfaces

| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/analytics/overview` | DB-derived metrics |
| GET | `/api/graph` | Knowledge graph nodes/edges |
| POST | `/api/handover` | Role-specific handover |
| GET | `/api/eval/scenarios` | ≥20 evaluation scenarios |
| POST | `/api/eval/run` | Run memory on/off evaluation |
| GET | `/api/settings/integrations` | Honest Hindsight/Groq status |
| GET | `/api/settings/health` | Liveness |
| POST | `/api/settings/seed` | Reseed Nexora (admin) |
