# SYNAPSE — Final Hackathon Submission Readiness

**Date:** 2026-12-17  
**HEAD:** `1f4aa7b`  
**Push/deploy:** Not performed (awaiting your approval)

## Overall status: READY FOR DEMO + SUBMISSION PREP

Product, UI, Hindsight/Groq, agent workflow, tests, and docs are ready for local demo and judging.  
**You still must complete Band AI Desktop checkboxes manually** (mandatory hackathon process requirement).  
**GitHub remote is not configured yet** — add remote and push only after you approve.

---

## 1. Local URLs (running now)

| Service | URL |
|---------|-----|
| Frontend | http://127.0.0.1:5173 |
| Backend API | http://127.0.0.1:8000 |
| API docs | http://127.0.0.1:8000/docs |
| Health | http://127.0.0.1:8000/api/settings/health |

Live health at prep time: `status=ok`, `hindsight_connected=true`, `groq_configured=true`.

---

## 2. Demo login credentials

| Field | Value |
|-------|-------|
| Email | `admin@nexora.tech` (or `dev@nexora.tech`) |
| Password | `NexoraDemo!2026` |
| Organization slug | `nexora` |

Also seeded: `sre@nexora.tech`, `qa@nexora.tech` (same password).

---

## 3. UI agent workflow verification

`scripts/ui_agent_workflow.cjs` → **PASS**

- Sign in → Agent Console → Run mission → Approval controls → Learning Lab

---

## 4. Exact sample mission prompts (copy/paste)

Use **Agent Console** → Assign mission. Keep **Memory ON (Hindsight)** checked unless demonstrating OFF.

### A — Autonomous tool selection + Hindsight recall (flagship)

**Title:** `Investigate Payment API concurrency without pool changes`

**Mission:**
```
Investigate the risk of increasing Payment API worker concurrency without updating database connection pool limits or retry-handler session release. Independently select tools: recall relevant organizational memories from Hindsight, search historical incidents, retrieve prior deployment failures and solutions, analyze the proposed change, generate a preventive checklist, and request human approval before any production-impacting action. If evidence is thin, investigate further before concluding.
```

**Service:** `Payment API`

**Expect:** Different tools each run (not a fixed sequence); `hindsight_recall` / local searches; recorded tool timeline; `pending_human_approval`; `execution_blocked`.

### B — Proactive failure prevention (preflight-style)

**Title:** `Black Friday concurrency surge review`

**Mission:**
```
We plan to raise Payment API concurrency for Black Friday traffic while keeping the existing connection pool. Identify recurring failure patterns from organizational memory, cite evidence, list preventive checks, and require human approval. Prefer verified outcomes over anecdotes. If risk cannot be supported by evidence, set risk_level to unknown with insufficient_evidence — never invent a score.
```

**Service:** `Payment API`

### C — Verified outcome learning (after a mission completes)

1. Run mission A or B.  
2. In **Verified learning outcome**, submit something like:

**Actual outcome:**
```
Deployed concurrency increase without pool headroom; connection timeouts spiked within 15 minutes; rolled back.
```

**What was learned:**
```
VERIFIED: Never raise Payment API concurrency without confirming max connections >= workers × connections_per_worker + margin, and retry paths must release DB sessions.
```

3. Check **Prediction was accurate** → **Record verified learning** (requires `verified=true` path).  
4. Run a follow-up mission:

**Title:** `Reassess concurrency after verified learning`

**Mission:**
```
Reassess raising Payment API concurrency. Cite any newly retained verified learnings about pool headroom and retry session release. Recommend whether to proceed and what checklist gates are mandatory before human approval.
```

### D — Event-driven path (optional)

Use **DEMO EVENT SIMULATOR** → `deployment proposal`  
or signed webhook to `POST /api/webhooks/events` (see README / ENVIRONMENT).

### E — Three-mode Learning Lab

Open **Learning Lab** → use default Nexora concurrency proposal → **Compare three memory modes**.

---

## 5. Band AI Desktop (mandatory) — PENDING for you

Repo docs: `docs/BAND_AI_DESKTOP.md`, `docs/COMPLIANCE_HINDSIGHT_BAND.md`

| Item | Status |
|------|--------|
| Boundary documented (Band ≠ Hindsight) | Done |
| Account setup completed | **MISSING** — checkbox unchecked |
| First SYNAPSE review session | **MISSING** |
| Notes/screenshots for judges | **MISSING** |

### Exact steps you must do

1. Finish Band AI Desktop account setup (hackathon portal / Band AI app).  
2. Open or create a workspace pointing at this SYNAPSE repo.  
3. Run a short review session (architecture / demo script critique is enough).  
4. Save notes or screenshots into judging materials (optional paste path into `docs/PRESENTATION_OUTLINE.md`).  
5. Tick the three checkboxes in `docs/BAND_AI_DESKTOP.md`.  
6. Commit that doc update when ready (`git add docs/BAND_AI_DESKTOP.md && git commit …`) — only if you want it in the repo.

SYNAPSE product code does **not** call Band AI APIs; this is a judging-process requirement.

---

## 6. Risk-level inconsistency — RESOLVED / SAFELY HANDLED

| Mechanism | Location |
|-----------|----------|
| Strict enum validation | `backend/app/services/response_validation.py` |
| Bounded repair retries | `agent_runtime._validate_final_assessment` |
| Insufficient-evidence fallback (`risk_level=unknown`) | Same module — **never fabricates** critical/high/medium/low |
| Unit tests | `backend/tests/test_response_validation.py` — **5 passed** |

UI may still show `unknown` when evidence is thin — that is correct, not a bug. Unknown must **not** be treated as safe.

---

## 7. Docs & deployment config (prepared)

| Artifact | Path |
|----------|------|
| README | `README.md` |
| Architecture | `docs/ARCHITECTURE.md` |
| Setup / install | `docs/INSTALL.md` |
| Environment variables | `docs/ENVIRONMENT.md`, `.env.example` |
| Hindsight | `docs/HINDSIGHT_INTEGRATION.md` |
| Render backend | `render.yaml` |
| Vercel frontend | `frontend/vercel.json` |
| Deployment readiness notes | `docs/DEPLOYMENT_READINESS.md` |

---

## 8. Secrets scan

| Check | Result |
|-------|--------|
| Acceptance artifacts scan | `secret_hits=0` |
| Tracked live `.env` files | None (only `.env.example`, docs) |
| Git history add of `.env` | None found |
| Untracked local `.env` | Ignored (keep it that way) |

Do **not** commit `backend/.env` or paste keys into docs/screenshots.

---

## 9. Vercel + Render readiness

### Frontend (Vercel)

| Item | Status / action |
|------|-----------------|
| Config | `frontend/vercel.json` SPA rewrites — ready |
| Root directory | Set to `frontend` |
| Build | `npm install && npm run build` |
| Env | `VITE_API_BASE_URL=https://<your-render-api>.onrender.com` |
| Note | Rebuild after API URL is known |

### Backend (Render)

| Item | Status / action |
|------|-----------------|
| Blueprint | `render.yaml` — ready |
| Env vars to set | `GROQ_API_KEY`, `HINDSIGHT_API_KEY`, `SYNAPSE_SECRET_KEY` (or generate), `SYNAPSE_CORS_ORIGINS` (include Vercel URL), `SYNAPSE_WEBHOOK_SECRET` |
| CORS | Set `SYNAPSE_CORS_ORIGINS=https://<vercel-app>.vercel.app,http://localhost:5173` |
| Persistent storage | **CAUTION:** default `sqlite:///./synapse.db` on ephemeral disk loses data on redeploy. For demo durability: attach a **Render Disk** mounted where the DB file lives, **or** switch to managed Postgres (`SYNAPSE_DATABASE_URL=postgresql+psycopg://…`). |
| Hindsight | Cloud bank persists independently of Render disk |

---

## Manual steps checklist (you)

### Before demo (today)

1. Open http://127.0.0.1:5173 → sign in with demo credentials.  
2. Run sample mission **A**, show tool timeline + memories + approval.  
3. Record verified learning → run follow-up mission **C**.  
4. Open Learning Lab → three-mode compare.  
5. Complete **Band AI Desktop** steps and tick checkboxes.

### Before GitHub (only after you approve push)

1. Create empty GitHub repo.  
2. `git remote add origin <url>`  
3. Confirm `git status` shows no `.env`.  
4. `git push -u origin master` (or your branch).  
5. Optionally create GitHub release / tag for judges.

### Before deploy (only after you approve)

1. Deploy Render API with secrets + CORS.  
2. Prefer Disk or Postgres for SQLite persistence.  
3. Deploy Vercel with `VITE_API_BASE_URL` pointing at Render.  
4. Smoke-test login + one mission on production URLs.

---

## What I will not do until you say so

- Push to GitHub  
- Deploy to Vercel/Render  
- Reset the database  
- Add features or redesign UI
