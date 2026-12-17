# SYNAPSE Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     React / Vite Frontend                    │
│  Landing · Auth · Dashboard · Vault · Preflight · Lab · Graph│
└────────────────────────────┬────────────────────────────────┘
                             │ HTTPS/JSON + JWT
┌────────────────────────────▼────────────────────────────────┐
│                     FastAPI (SYNAPSE API)                    │
│  Auth · Memories · Agent · Analytics · Graph · Eval · Admin  │
│                                                              │
│  ┌──────────────┐  ┌──────────────┐  ┌────────────────────┐ │
│  │ AgentService │  │ GroqService  │  │ HindsightService   │ │
│  │ evidence +   │──│ chat/json    │  │ retain/recall/     │ │
│  │ approval     │  │ (GroqCloud)  │  │ reflect (official) │ │
│  └──────────────┘  └──────────────┘  └─────────┬──────────┘ │
│                                                 │            │
│  ┌──────────────────────────────────────────────┼──────────┐ │
│  │ SQLite (Postgres-compatible SQLAlchemy URL)  │          │ │
│  │ orgs · users · memories · assessments · graph│          │ │
│  │ audit · outcomes · evaluation scenarios/runs │          │ │
│  └──────────────────────────────────────────────┼──────────┘ │
└─────────────────────────────────────────────────┼────────────┘
                                                  │
                                      ┌───────────▼───────────┐
                                      │ Vectorize Hindsight   │
                                      │ Cloud or self-hosted  │
                                      │ Memory Bank / org     │
                                      └───────────────────────┘
```

## Isolation & security

- JWT auth; passwords hashed with bcrypt
- Organization-scoped queries on every data path
- Role-based approval (`admin` / `engineer` / `sre` / `qa` / `viewer`)
- API keys only on backend
- Consequential recommendations require human approval
- No automatic production execution path exists
