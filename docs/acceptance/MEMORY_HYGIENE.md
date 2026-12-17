# Acceptance artifact & memory hygiene

## Secrets

Acceptance JSON/logs/screenshots must **never** contain:

- `GROQ_API_KEY`, `HINDSIGHT_API_KEY`, `SYNAPSE_SECRET_KEY`, `SYNAPSE_WEBHOOK_SECRET`
- JWT bearer tokens
- Raw `.env` contents

Live keys remain only in ignored local `.env` files. Tracked docs use placeholders from `.env.example`.

## Organizational memory contamination

Hackathon acceptance runs retained **explicitly marked** verified learnings into the demo bank `nexora-org-memory` so Learning Lab / RECALL could prove influence. Markers include:

- `ACCEPTANCE-LEARN-*`
- `ACCEPTANCE-RETRY-*`
- `ACCEPTANCE-FINAL-*`
- `ACCEPTANCE-PROBE-001` (direct retain probe)

These are **demo/audit artifacts**, not production incidents. They are labeled `VERIFIED` / `ACCEPTANCE` in content.

### Recommended cleanup before production cutover

1. Prefer a dedicated bank id for demos (`HINDSIGHT_BANK_ID=nexora-org-memory-demo`).
2. Or delete/archive acceptance documents in Hindsight UI after judging.
3. Local SQLite rows with `source_ref` / content containing `ACCEPTANCE-` can be filtered in ops reviews.

## Screenshots

`docs/acceptance/screenshots/` capture UI chrome and mission titles only — no API keys.
