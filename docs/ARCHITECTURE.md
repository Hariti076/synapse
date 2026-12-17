# SYNAPSE Architecture

```
┌──────────────────────────────────────────────────────────────────────┐
│                     React / Vite Frontend                             │
│  Agent Console · Overview · Vault · Preflight · Lab · Graph · Settings│
└───────────────────────────────┬──────────────────────────────────────┘
                                │ HTTPS/JSON + JWT
┌───────────────────────────────▼──────────────────────────────────────┐
│                        FastAPI (SYNAPSE API)                          │
│  Auth · Memories · Missions · Webhooks · Agent · Analytics · Eval     │
│                                                                       │
│  ┌────────────────┐  ┌──────────────┐  ┌──────────────────────────┐  │
│  │ AgentRuntime   │  │ GroqService  │  │ HindsightService         │  │
│  │ tool-calling   │──│ chat + tools │  │ retain/recall/reflect    │  │
│  │ bounded loops  │  │ JSON validate│  │ (official SDK, isolated) │  │
│  └───────┬────────┘  └──────────────┘  └────────────┬─────────────┘  │
│          │  typed tools (RETAIN/RECALL/REFLECT/…)    │                │
│  ┌───────▼──────────────────────────────────────────┼──────────────┐ │
│  │ SQLite / Postgres (SQLAlchemy)                   │              │ │
│  │ orgs · users · memories · missions · events      │              │ │
│  │ assessments · outcomes · webhooks · audit        │              │ │
│  └──────────────────────────────────────────────────┼──────────────┘ │
└─────────────────────────────────────────────────────┼────────────────┘
                                                      │
                                          ┌───────────▼───────────┐
                                          │ Vectorize Hindsight   │
                                          │ Cloud or self-hosted  │
                                          │ Org memory bank       │
                                          └───────────────────────┘

External events ──HMAC──► /api/webhooks/events ──► AgentMission ──► Console notify
```

## Agent control loop

1. Mission created (UI natural language, signed webhook, or demo simulator).
2. Groq selects tools independently within round/tool budgets.
3. Tools execute for real (Hindsight + org-scoped SQLite) and emit `mission_events`.
4. Final assessment JSON is strictly validated (`response_validation.py`); invalid risk levels become `unknown` with insufficient-evidence fallback — never fabricated.
5. Human approval required; production execution is blocked.

## Isolation & security

- JWT auth; passwords hashed with bcrypt
- Organization-scoped queries on every data path
- Role-aware approval flows
- API keys only on backend
- Webhook HMAC + idempotency keys
- Consequential recommendations require human approval
- No automatic production execution path exists

## Fair memory comparison modes

Learning Lab runs the **same proposal + same Groq config** across:

1. `none` — no historical memory  
2. `local` — SQLite provenance only  
3. `hindsight` — Hindsight RECALL/REFLECT (+ sparse local fallback)
