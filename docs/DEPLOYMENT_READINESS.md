# Deployment readiness

**Status:** READY FOR OWNER APPROVAL TO PUSH / DEPLOY  
**Do not push or deploy until explicitly approved.**

## Local verification (this gate)

| Gate | Result |
|------|--------|
| Strict risk-level validation | Implemented (`response_validation.py`); retries + insufficient-evidence fallback; never fabricates |
| Pytest | 27 passed |
| Frontend production build | success |
| UI agent workflow (Playwright) | pass — `docs/acceptance/ui_workflow.json` |
| Acceptance secrets scan | `secret_hits=0` |
| Hindsight mandatory ops | PASS (live RETAIN/RECALL/REFLECT) |
| Band AI Desktop | **MISSING** account/session checkboxes — see `docs/COMPLIANCE_HINDSIGHT_BAND.md` |

## Deploy targets (configured, not executed)

| Target | Config | Required secrets |
|--------|--------|------------------|
| Frontend | `frontend/vercel.json` | `VITE_API_BASE_URL` |
| Backend | `render.yaml` | `GROQ_API_KEY`, `HINDSIGHT_API_KEY`, `SYNAPSE_SECRET_KEY`, `SYNAPSE_CORS_ORIGINS`, `SYNAPSE_WEBHOOK_SECRET` |
| Optional | `docker-compose.yml` | Same as backend |

## GitHub prep

1. Create empty GitHub repository.
2. `git remote add origin <url>` (when approved).
3. `git push -u origin HEAD` (only after explicit approval).
4. Confirm `.env` remains untracked.

## Known non-blockers

- Band AI Desktop judging checklist incomplete (process, not product blocker).
- Acceptance markers exist in demo Hindsight bank — see `docs/acceptance/MEMORY_HYGIENE.md`.
