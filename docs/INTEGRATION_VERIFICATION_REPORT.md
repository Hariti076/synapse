# SYNAPSE Integration Verification Report

**Date:** 2026-12-17  
**Official Hindsight client:** `hindsight-client` against `https://api.hindsight.ai` (matches [Python SDK docs](https://hindsight.ai/oss/sdks/python))  
**Evidence file (redacted):** `docs/INTEGRATION_LIVE_EVIDENCE.json`  
**API keys:** Configured in `backend/.env` only — never returned to frontend; status payloads redact `hsk_`/`gsk_` patterns.

## Verification table

| Feature | Status | Actual evidence |
|---------|--------|-----------------|
| Hindsight base URL + SDK | **PASS** | `HINDSIGHT_BASE_URL=https://api.hindsight.ai`; client `Hindsight(base_url, api_key, timeout)`; `get_version` → api_version **1.3.0** |
| Live Hindsight connectivity | **PASS** | Health/integrations: `hindsight_connected=true`; message *Connected to Hindsight. RETAIN/RECALL/REFLECT available.* |
| RETAIN | **PASS** | Sync: **8** memories retained (`sync_failed=0`); new outcome `retained_in_hindsight=true` |
| RECALL | **PASS** | `POST /api/memories/recall` → `recall_count=30`, sample mentions Payment API / leaked connections |
| REFLECT | **PASS** | Preflight `hindsight_reflect` length **2567–2630** chars with memory ON |
| SQLite → Hindsight sync (no dupes) | **PASS** | First sync synced=8 skipped=0; second sync synced=0 skipped=9 failed=0 |
| Groq dynamic reasoning | **PASS** | After context-budget fix: preflight memory ON `groq_used=true`, `analysis_mode=groq_json`; Learning Lab both sides `groq_used=true` |
| Decision Preflight (memory ON) | **PASS** | `risk=high`, evidence present, checklist present, `execution_blocked=true`, retrieved memories from Hindsight, Groq JSON |
| Learning Lab ON vs OFF | **PASS** | `evidence_with=7` vs `evidence_without=1` (post-fix); both Groq-backed |
| Outcome retain + improved next assessment | **PASS** | Outcome retained to Hindsight; reassessment `post_retry_mentioned=true`, risk escalated to **critical**, retrieved=45 |
| Persistence after backend restart | **PASS** | Before/after restart: memories=9, retained=9; health still hs=true groq=true |
| Org-level isolation | **PASS** | New org memory count **0** |
| No silent mock | **PASS** | Connected path uses real SDK; failures surface errors; no mock memory subsystem |
| Keys not exposed to frontend | **PASS** | Integrations response has no key fields; `_safe_status` redacts secret-like strings |
| Backend Pytest | **PASS** | **14 passed** |
| Frontend Vitest | **PASS** | **1 passed** |
| Production build | **PASS** | `npm run build` success |
| Playwright e2e | **PASS** | Landing brand/tagline **1 passed** (after reinstalling Chromium) |

**FAIL:** none  
**BLOCKED:** none for the requested integration scope

## Fixes applied during this integration pass

1. Added `POST /api/settings/sync-hindsight` — retains only `retained_in_hindsight=false` rows using stable `document_id`.  
2. Status sanitization so API responses cannot echo key material.  
3. Bounded Groq prompt context (top 12 memories, truncated reflect) so memory-ON assessments use Groq instead of falling back to heuristic when Hindsight returns large recall sets.

## Remaining issues / notes

1. Keep `.env` out of git; rotate keys if they were ever pasted into chat/logs.  
2. Hindsight Cloud indexing can lag a few seconds after RETAIN; demo script already waits briefly before reassess.  
3. Reflect can be slow (budget/network); latency is expected for live demos.  
4. Deploy/push still awaiting your approval.

## Local URLs & demo

- Frontend: http://127.0.0.1:5173  
- Backend: http://127.0.0.1:8000  
- Login: `admin@nexora.tech` / `NexoraDemo!2026` / org `nexora`
