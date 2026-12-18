# SYNAPSE Hackathon Acceptance Report

**Date:** 2026-12-17  
**Scope:** Final acceptance audit after agentic upgrade  
**Deploy/push:** Not performed (awaiting approval)

## Overall verdict: PASS

All required acceptance checks passed with live evidence. Local commit prepared after verification.

---

## 1. Fair three-mode comparison — PASS

Same proposal + same Groq model configuration across:

| Mode | `memory_mode` | Memories | Evidence (post-learning re-run) | Notes |
|------|---------------|----------|----------------------------------|-------|
| No historical memory | `none` | 0 | 1 | General practice only |
| Local memory only | `local` | 14 | 0–11 | SQLite provenance |
| Hindsight-powered | `hindsight` | 63 | **55** | RECALL/REFLECT path |

**API:** `POST /api/learning-lab/compare` now returns `none`, `local`, `hindsight` (+ legacy aliases).  
**Evidence files:** `docs/acceptance/three_mode_compare.json`, `docs/acceptance/learning_final.json` (`three_mode_after`).  
**UI:** Learning Lab shows three columns.

Measurable lift after verified retain (same proposal):

- Evidence: none **1** → hindsight **55**
- Memories: none **0** → hindsight **63**

---

## 2. Verified outcome → improved recommendations — PASS

| Step | Result |
|------|--------|
| Mission learning retain | `retained_in_hindsight=true` |
| Marker | `ACCEPTANCE-FINAL-c052386f` |
| Memory id | `cb84d157-8b7a-4c54-8ba8-2b52eeee88f5` |
| Post-mission | `9c7ca1ad-3fdf-4b2a-afeb-c34a3eab0d1f` |
| Marker cited in post | **true** |
| Pool/headroom influence | **true** |
| Post tools | `hindsight_recall`, `search_historical_incidents`, `retrieve_deployment_failures` |
| Post memories retrieved | **29** |

**Fix applied during audit:** Hindsight SDK calls now run in an isolated thread (`hindsight_service._call_isolated`) to avoid FastAPI threadpool asyncio errors (`Timeout context manager should be used inside a task`).

**Evidence:** `docs/acceptance/learning_final.json`

---

## 3. Signed webhook (not simulator) — PASS

| Check | Result |
|-------|--------|
| HMAC-signed `POST /api/webhooks/events` | `accepted` |
| Mission created | `9775a76e-3338-47ed-a799-e1828364288f` |
| Risk | `high` |
| Human approval / execution blocked | `pending_human_approval` / `true` |
| Idempotent replay | `duplicate`, same mission id |
| Bad signature | HTTP **401** |

**Evidence:** `docs/acceptance/signed_webhook.json`

---

## 4. Agent tools, evidence, security, limits, approval — PASS

| Check | Status | Evidence |
|-------|--------|----------|
| Independent tool selection | PASS | Different tool sets across missions (see Agent Console screenshots + mission JSON) |
| Observable tool logs | PASS | `mission_events` with `tool_call` / `tool_result` / `memory_hit` |
| Human approval mandatory | PASS | `human_approval_required`, `execution_blocked` |
| No prod mutation | PASS | Approval note + blocked execution |
| Bounded rounds/tools | PASS | `round_count ≤ 8`, `tool_call_count ≤ 16` |
| Org isolation | PASS | Mission/webhook scoped by `organization_id` |
| Webhook auth | PASS | HMAC required |
| Unverified retain refused | PASS | Unit test + tool guard |

**Evidence:** `docs/acceptance/agent_security.json`

---

## 5. Visual / responsive audit — PASS

**Approved Warm Luxury palette** on all primary surfaces: Ivory `#F8F5EF`, Champagne `#E6DCCD`, Taupe `#B7A18C`, Burgundy `#762E40`, Espresso `#292421`.

**Acceptance screenshots** (desktop 1440×900 + iPhone 13), re-captured on Warm Luxury:

`docs/acceptance/screenshots/`

- landing, signin, agent-console, overview, memories, incidents, preflight, graph, handover, learning-lab, settings  
- each with `-desktop.png` and `-mobile.png`

Capture: `node scripts/screenshot_tour.cjs`  
Curated README set: `docs/ui-redesign-2026/warm-luxury-final/`  
Pre–Warm Luxury historical shots preserved locally in `_local/historical-acceptance-screenshots/` (not tracked).

Desktop Agent Console: burgundy sidebar + mission assign + DEMO EVENT SIMULATOR + live tool logs.  
Mobile: hamburger nav, stacked mission form, readable mission cards.

---

## 6. Secrets not tracked by Git — PASS

- `.env` / `backend/.env` ignored (`.gitignore`)
- `git ls-files` shows no live `.env` secrets (only `.env.example`)
- `frontend/.gitignore` updated to ignore `.env` / `.env.*`

**Evidence:** `docs/acceptance/git_secrets.json`

---

## 7. Regression tests & production builds — PASS

| Gate | Result |
|------|--------|
| Backend pytest | **22 passed** |
| Frontend `npm run build` | **success** (`tsc -b && vite build`) |
| API health (live) | Hindsight connected, Groq configured |

---

## Code changes in this acceptance pass

- Three-mode Learning Lab (`memory_mode`: none/local/hindsight)
- Hindsight isolated-thread client fix for reliable RETAIN/RECALL/REFLECT under FastAPI
- Acceptance artifacts under `docs/acceptance/`
- Screenshot tour script `scripts/screenshot_tour.cjs`
- Acceptance script `scripts/hackathon_acceptance.ps1`

---

## Residual notes (non-blocking)

- Some agent final JSON still occasionally leaves `risk_level=unknown` when the model wraps prose; recommendations/tools/memories remain real and logged.
- First retain attempt during audit failed due to the asyncio context bug; fixed and re-verified with `retained=true`.

---

## Approval gate

**Do not push or deploy** until explicit approval.
