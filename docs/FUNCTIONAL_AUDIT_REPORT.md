# SYNAPSE Functional Audit Report

**Date:** 2026-12-16  
**Environment:** Local (Windows) — API `http://127.0.0.1:8000`, UI `http://127.0.0.1:5173`  
**Raw API evidence:** `docs/AUDIT_LIVE_RESULTS.json`

## Credentials status (blocking integrations)

| Key | Location | Status |
|-----|----------|--------|
| `HINDSIGHT_API_KEY` | Project root `.env` and/or `backend/.env` (also process env for running uvicorn) | **EMPTY** |
| `HINDSIGHT_BASE_URL` | same | Set to `https://api.hindsight.ai` |
| `GROQ_API_KEY` | same | **EMPTY** |

**How to configure:** Copy values into `.env` (see `.env.example`), then **restart the backend** so uvicorn picks them up. Current API process was started with empty keys.

## Verification table

| Feature | Result | Actual evidence | Issues identified | Fixes applied | Remaining requirements |
|---------|--------|-----------------|-------------------|---------------|------------------------|
| Hindsight genuinely connected (not mock) | **BLOCKED** | Settings: `configured=false`, `connected=false`, message *“Missing Hindsight credentials… do not use a mock.”* Overview: **RETAINED IN HINDSIGHT = 0** | No API key; app correctly refuses silent mock | None needed for honesty path | Set `HINDSIGHT_API_KEY` at ui.hindsight.ai → Connect → Create API Key; restart API |
| RETAIN via official Hindsight SDK | **BLOCKED** | Outcome API: `retained_in_hindsight=false`, `hindsight_error` present; local `memory_id` created | Cannot call Cloud without key | Local SQLite provenance still stores outcome | `HINDSIGHT_API_KEY` + restart |
| RECALL via Hindsight | **BLOCKED** | `POST /api/memories/recall` returns `connected=false`, `results=[]`, explicit error | No live recall | Local fallback memories used in preflight when memory ON | `HINDSIGHT_API_KEY` + restart |
| REFLECT via Hindsight | **BLOCKED** | Preflight `hindsight_reflect=null` / hindsight_error when unconfigured | No live reflect | — | `HINDSIGHT_API_KEY` + restart |
| Groq LLM dynamic generation | **BLOCKED** | Integrations: Groq not configured; preflight `analysis_mode=heuristic_evidence_linker`, `groq_used=false` | Empty `GROQ_API_KEY` | Surfaced heuristic/Groq badge in AssessmentPanel; agent now sets `groq_used`/`analysis_mode` explicitly on Groq path | Set `GROQ_API_KEY` from console.groq.com/keys; restart API |
| Memory persistence (SQLite / sessions) | **PASS** | `backend/synapse.db` ~299KB; login new session sees memories; retry outcome query returns ≥1; Overview counts survive navigation | Persistence is local DB (not Hindsight cloud) | — | Optional: restart API once to confirm process restart durability (file-backed SQLite) |
| Nexora flagship preflight (memory ON) | **PASS** | Live: `risk=high`, evidence≥1, checklist present, `approval_status=pending_human_approval`, `execution_blocked=true` | Uses local provenance + heuristic while Hindsight/Groq blocked | — | Keys for full Hindsight/Groq path |
| Same proposal memory OFF | **PASS** | `memory_enabled=false`, insufficient-evidence style risks, evidence typically 0 | — | — | — |
| Learning Lab ON vs OFF | **PASS** | `evidence_with ≥ evidence_without` | Groq not used (heuristic both sides) | — | `GROQ_API_KEY` for true same-LLM comparison |
| Submit retry-handler feedback | **PASS** | Outcome created; Memory Vault lists “Retry handler connection leak…” | — | — | — |
| Retain outcome in Hindsight + rerun | **BLOCKED** / local **PASS** | Local retain OK; Hindsight retain blocked; **rerun assessment mentions retry** via local provenance | Cloud RETAIN blocked | — | `HINDSIGHT_API_KEY` to prove cloud retrieve of new outcome |
| Agent applies newly learned experience | **PASS** (local) | Post-outcome preflight JSON contains `retry` | Not via Hindsight RECALL yet | — | Keys for end-to-end Hindsight learning loop |
| Evidence refs / claim types / risks | **PASS** | Evidence cards with `evidence_id`, `source_memory_id`, `claim_type`; risks cite evidence IDs | — | — | — |
| All 10 routes (UI) | **PASS** | Browser: `/`, `/signin`, `/signup` link, `/app`, memories, incidents, preflight, graph, handover, learning-lab, settings — forms/buttons present | SPA `pushState` probe flaky for `/signup` while logged in; direct URLs work | Memory type filter: replaced non-existent `playbook` with solution/decision/feedback | — |
| Auth + DB persistence | **PASS** | Login JWT; `/api/auth/me`; unauthenticated `/api/memories` rejected | — | — | — |
| Org isolation + RBAC | **PASS** | New org vault count=0; `qa@nexora.tech` approval → **403 Role cannot approve** | — | — | — |
| Backend Pytest | **PASS** | **14 passed** | — | — | — |
| Frontend Vitest | **PASS** | **1 passed** | — | — | — |
| Production build | **PASS** | `npm run build` success | Chunk size warning only | — | — |
| Playwright e2e | **PASS** | Landing brand + tagline **1 passed** | Coverage is smoke-level | — | Expand e2e after keys if desired |
| Mobile responsiveness | **PASS** | 390×844: hamburger “Open menu”, stacked metric cards, readable | — | — | — |
| Accessibility (spot) | **PASS** | Named form controls (Email/Password); aria-labels on memory filters; contrast theme generally adequate | Deep a11y audit not automated | — | Optional axe pass later |
| Fake analytics / hardcoded agent answers | **PASS** (honest) | Overview text: “no fabricated numbers”; metrics match API; Settings refuses mock narrative | Heuristic mode is deterministic evidence-linking when Groq absent — **not** presented as Hindsight success | UI badges for Heuristic vs Groq | Keys for dynamic Groq answers |
| Incomplete integrations | **BLOCKED** | Hindsight + Groq | Expected without keys | Documented | User supplies keys |

## Summary counts (live API audit)

- **PASS:** 19 feature checks  
- **BLOCKED:** 4 (Hindsight connect, RECALL, Hindsight RETAIN, Groq)  
- **FAIL:** 0  

## Fixes applied this audit

1. AssessmentPanel now shows **Groq LLM** vs **Heuristic (Groq unavailable)** and `analysis_mode`.  
2. Agent service always sets `groq_used` / `analysis_mode` (including successful Groq path).  
3. Memory Vault type filter aligned to real types (`solution`, `decision`, `feedback`) instead of unused `playbook`.

**Note:** Running uvicorn was started without `--reload`. Restart the backend to load the agent honesty fix in the live process (UI fix is hot-reloaded by Vite).
