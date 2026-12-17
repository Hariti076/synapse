# Environment Configuration Guide

## Required keys

| Variable | Where | Purpose |
|----------|-------|---------|
| `GROQ_API_KEY` | Backend `.env` | Agent reasoning, tool-calling, Learning Lab |
| `GROQ_MODEL` | Backend `.env` | Default `openai/gpt-oss-20b` |
| `HINDSIGHT_BASE_URL` | Backend `.env` | Hindsight Cloud or self-hosted API URL |
| `HINDSIGHT_API_KEY` | Backend `.env` | Required for Hindsight Cloud (`https://api.hindsight.ai`) |
| `HINDSIGHT_BANK_ID` | Backend `.env` | Memory bank id (default `nexora-org-memory`) |
| `SYNAPSE_SECRET_KEY` | Backend `.env` | JWT signing secret |
| `SYNAPSE_WEBHOOK_SECRET` | Backend `.env` | HMAC secret for `/api/webhooks/events` |
| `SYNAPSE_WEBHOOK_REQUIRE_AUTH` | Backend `.env` | Default `true` |
| `SYNAPSE_AGENT_MAX_ROUNDS` | Backend `.env` | Agent loop bound (default `8`) |
| `SYNAPSE_AGENT_MAX_TOOL_CALLS` | Backend `.env` | Tool-call bound (default `16`) |
| `SYNAPSE_CORS_ORIGINS` | Backend `.env` | Comma-separated allowed origins |
| `VITE_API_BASE_URL` | Frontend `.env` | Browser → API base URL (default `http://localhost:8000`) |

API keys stay on the backend only. Never put Groq or Hindsight keys in Vite env vars.

## Obtaining Groq (free tier)

1. Create an account at [console.groq.com](https://console.groq.com).
2. Create an API key under **API Keys**.
3. Set `GROQ_API_KEY` and optionally `GROQ_MODEL=openai/gpt-oss-20b`.

## Obtaining Hindsight

### Option A — Hindsight Cloud (recommended for hackathon)

1. Sign up at [ui.hindsight.ai](https://ui.hindsight.ai).
2. Create an organization.
3. Create a memory bank (optional — SYNAPSE can call `create_bank`).
4. Open **Connect** → **Create API Key**.
5. Set:
   ```
   HINDSIGHT_BASE_URL=https://api.hindsight.ai
   HINDSIGHT_API_KEY=...
   HINDSIGHT_BANK_ID=nexora-org-memory
   ```
6. New accounts receive free credits; no fixed monthly fee.

### Option B — Self-hosted Docker (free, MIT)

```bash
docker run -it --pull always --name hindsight --restart unless-stopped --shm-size=1g \
  -p 8888:8888 -p 9999:9999 \
  -e HINDSIGHT_API_LLM_PROVIDER=groq \
  -e HINDSIGHT_API_LLM_API_KEY=$GROQ_API_KEY \
  -e HINDSIGHT_API_LLM_MODEL=openai/gpt-oss-120b \
  -e HINDSIGHT_API_WORKER_ID=hindsight-local \
  -v hindsight-data:/home/hindsight/.pg0 \
  images.hindsight.ai/hindsight:latest
```

Then:

```
HINDSIGHT_BASE_URL=http://localhost:8888
HINDSIGHT_API_KEY=
```

**Important:** Hindsight `retain` uses large structured-output LLM calls (~64k tokens). Groq free tier (8k TPM) is often insufficient for the Hindsight server’s own LLM. Prefer Hindsight Cloud free credits for retain, or a higher-limit LLM for the Hindsight container. SYNAPSE can still use Groq for agent responses over recalled memories.

## Missing credentials behavior

SYNAPSE does **not** silently replace Hindsight with a mock memory system.

- Local SQLite provenance, auth, vault, analytics, graph, and heuristic evidence linking still work.
- Settings → Integrations reports `hindsight.connected=false` with the real error.
- `retain` / `recall` / `reflect` raise or return explicit errors when unavailable.
