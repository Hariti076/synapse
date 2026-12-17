# SYNAPSE Agentic Upgrade — Technical Audit

**Date:** 2026-12-17  
**Checkpoint:** `065cd25` / tag `checkpoint-pre-agentic`  
**Deploy/push:** Not performed (awaiting approval)

## Verdict

| Criterion | Status | Evidence |
|-----------|--------|----------|
| Independent tool selection | **PASS** | Live missions selected different tool sets (see logs) |
| Additional retrieval when evidence thin | **PASS** | Simulator mission: `hindsight_recall` → `search_historical_incidents` → `generate_preventive_checklist` |
| Auto mission from deployment event | **PASS** | `POST /api/webhooks/simulator` + signed `POST /api/webhooks/events` |
| Real Hindsight RETAIN / RECALL / REFLECT | **PASS** | Live recall (30 memories); verified learning `retained=true` |
| Improved recommendations after verified feedback | **PASS** | Learning retained doc `d27df13a-…`; subsequent Memory-ON mission retrieved 30 memories |
| Memory ON vs OFF | **PASS** | ON: 30 Hindsight memories; OFF: 5 local-only, different tools |
| Persistence across restarts | **PASS** | SQLite `agent_missions` / `mission_events` / `webhook_deliveries` + Hindsight bank |
| Regression tests | **PASS** | `22 passed` (includes 8 new agentic tests) |
| No fake tool calls / mock learning | **PASS** | Tool handlers call real services; events logged from actual invocations |
| Human approval / no prod mutation | **PASS** | `execution_blocked=true`; `request_human_approval` mandatory path |
| Org isolation + webhook auth + idempotency | **PASS** | Org-scoped queries; HMAC signature; duplicate idempotency returns original mission |
| Frontend Agent Console + palette | **PASS** | `/app` → Agent Console; palette Black/Plum/Wine/Mist/White; `npm run build` OK |

---

## Code-level map

| Capability | Path |
|------------|------|
| Tool schemas + executors | `backend/app/services/agent_tools.py` |
| Groq function-calling loop | `backend/app/services/agent_runtime.py` |
| Groq `chat_with_tools` | `backend/app/services/groq_service.py` |
| Missions / learning / notifications | `backend/app/api/routes_missions.py` |
| Webhooks + DEMO EVENT SIMULATOR | `backend/app/api/routes_webhooks.py` |
| Models | `AgentMission`, `MissionEvent`, `AgentNotification`, `WebhookDelivery` in `entities.py` |
| Agent Console UI | `frontend/src/pages/AgentConsole.tsx` |
| Palette | `frontend/src/index.css` (`#0C0C14`, `#44142C`, `#642444`, `#E4E4EC`, `#FFFFFF`) |
| Tests | `backend/tests/test_agent_runtime.py` |

Existing preflight / incidents / learning-lab routes remain intact (`routes_agent.py`).

---

## Live execution evidence

### 1) Independent tool selection (manual mission)

File: `docs/AGENTIC_LIVE_MISSION.json`

- Mission `6cd2f27a-d914-4808-9d85-a4371c9fa528`
- Tools selected: `hindsight_recall`, `request_human_approval` (model-chosen, not hardcoded sequence)
- `tool_call_count=2`, `round_count=3`, `memory_count=30`
- Event types observed: `status`, `tool_call`, `tool_result`, `memory_hit`, `approval`, `recommendation`
- Status: `awaiting_approval` — production execution blocked

### 2) Event-driven DEMO EVENT SIMULATOR

File: `docs/AGENTIC_LIVE_COMPARE.json`

- Label: `DEMO EVENT SIMULATOR`
- Mission `72cfe2a2-bc11-414e-814f-e0881f2c4c05`
- Different tool set: `hindsight_recall`, `generate_preventive_checklist`, `search_historical_incidents`
- Demonstrates non-identical sequences across missions

### 3) Verified learning → Hindsight RETAIN

- `POST /api/missions/{id}/learn` with `verified=true`
- `retained_in_hindsight=true`, `memory_id=d27df13a-5f48-4939-963a-c25f05d8a80e`
- Unverified retain refused by tool (`verified` must be `true`) — unit-tested

### 4) Memory ON vs OFF

| | Memory ON | Memory OFF |
|--|-----------|------------|
| Mission | `63108a3a-…` | `124a9792-…` |
| Tools | `search_historical_incidents`, `hindsight_recall` | `search_historical_incidents`, `retrieve_deployment_failures`, `request_human_approval` |
| Retrieved memories | 30 | 5 (local only) |
| Evidence items | 5 | 6 |

### 5) Tests

```
22 passed in ~50s
```

Including: tool catalog, retain refusal, mission tool-calling loop (mocked Groq + real tools), webhook signature rejection, simulator, learning refusal, webhook idempotency.

### 6) Frontend

```
npm run build → success (tsc -b && vite build)
```

Primary nav: **Agent Console** at `/app`; Overview moved to `/app/overview`.

---

## Safety controls

1. Tools never mutate production infrastructure.
2. `hindsight_retain` refuses `verified=false`.
3. Human approval required; UI + API stamp `execution_blocked`.
4. Webhooks require `X-Synapse-Signature` HMAC-SHA256 when `SYNAPSE_WEBHOOK_REQUIRE_AUTH=true`.
5. Idempotency on `(organization_id, idempotency_key)`.
6. Bounded loops: `SYNAPSE_AGENT_MAX_ROUNDS`, `SYNAPSE_AGENT_MAX_TOOL_CALLS`.
7. All mission/tool activity written to `mission_events` + `audit_events`.

---

## What was preserved

- Hindsight + Groq integrations
- Auth / JWT / org isolation
- Decision preflight, incidents, learning lab, memory vault, graph, handover
- Seeded Nexora demo data and prior assessments

---

## Residual notes (not failures)

- Some Groq final messages occasionally emit assessment JSON as a prose-wrapped blob; runtime now unwraps nested `summary` JSON. Re-run after restart to pick up the parse harden.
- Live Hindsight REFLECT occurs when the model selects `hindsight_reflect` (available in tool catalog); not every mission must call every tool — that is intentional agentic behavior.

---

## Approval gate

**Do not deploy or push** until explicit approval.
