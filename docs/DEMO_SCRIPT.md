# Three-Minute Demo Script — SYNAPSE

**Tagline:** Never make the same mistake twice.

## 0:00–0:20 — Hook
“Meet Nexora Technologies. Their Payment API once went down for 45 minutes because of database connection pool exhaustion. Restarts failed. The real fix was connection lifecycle management. SYNAPSE makes sure that lesson is never forgotten.”

## 0:20–0:50 — Memory Vault
Open **Memory Vault**. Show verified incidents for Payment API and Order Management. Point to verification status and source refs (`INC-2025-0142`, `INC-2025-0188`).

## 0:50–1:40 — Decision Preflight (flagship)
Open **Decision Preflight**. Proposal: *Increase Payment API concurrency without updating connection management.*

Show:
1. Retrieved historical memories (Hindsight RECALL)
2. Risk: pool exhaustion recurrence
3. Evidence cards with claim types
4. Preventive checklist + human approval required
5. Explicit: SYNAPSE never executes production changes

## 1:40–2:20 — Outcome Learning
Submit verified outcome: load testing found an **additional connection leak in the retry handler**. Confirm RETAIN to Hindsight (or show honest status if credentials pending).

## 2:20–2:50 — Learning Lab
Run the same proposal with **Memory ON vs OFF**. Then re-run preflight and show the retry-handler risk now appears when relevant.

## 2:50–3:00 — Close
“SYNAPSE is organizational memory that learns — retain, recall, reflect — so teams stop repeating expensive failures.”
