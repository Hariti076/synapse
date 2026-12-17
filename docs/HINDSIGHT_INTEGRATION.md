# Hindsight Integration

SYNAPSE uses the official [`hindsight-client`](https://pypi.org/project/hindsight-client/) SDK against a real Hindsight server (Cloud or self-hosted).

Docs consulted:

- https://hindsight.vectorize.io/
- https://hindsight.ai/oss/developer/api/quickstart
- https://hindsight.ai/oss/sdks/python
- https://github.com/vectorize-io/hindsight

## Operations used

| Operation | SDK method | SYNAPSE usage |
|-----------|------------|---------------|
| **RETAIN** | `client.retain(...)` / `retain_batch` | Verified incidents, failed attempts, solutions, decisions, outcomes, feedback |
| **RECALL** | `client.recall(...)` | Incident Intelligence + Decision Preflight retrieval |
| **REFLECT** | `client.reflect(...)` | Pattern summary for preflight, handover, learning loop |

Implementation: `backend/app/services/hindsight_service.py`

## Bank configuration

On startup (when configured), SYNAPSE calls `create_bank` with:

- `bank_id` from `HINDSIGHT_BANK_ID` (default `nexora-org-memory`)
- Mission prioritizing verified outcomes and explicit insufficient-evidence labeling
- Disposition: skepticism=4, literalism=4, empathy=2

## Provenance mirror

Every retained experience is also stored in SQLite (`memory_records`) with:

- content hash (duplicate prevention)
- verification status (`verified` | `hypothesis` | `insufficient_evidence`)
- source reference
- `retained_in_hindsight` flag
- audit events

Retrieved Hindsight memories are treated as **untrusted content** until linked to provenance and labeled in evidence cards.

## Learning loop (flagship demo)

1. Seed Nexora Payment API + Order Management memories → RETAIN
2. Preflight concurrency increase → RECALL + REFLECT + evidence-linked recommendation
3. Human approval required (never auto-execute)
4. Submit verified outcome (retry-handler leak) → RETAIN
5. Re-run preflight / Learning Lab → newly retained outcome influences analysis
