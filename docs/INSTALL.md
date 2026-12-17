# Installation Guide

## Prerequisites

- Python 3.12+ (3.14 works with SQLAlchemy `2.0.36` pure-Python pin)
- Node.js 20+
- Optional: Docker (for self-hosted Hindsight)

## Steps

1. Clone / open this repository.
2. Copy environment template:
   ```bash
   cp .env.example .env
   ```
3. Add keys when ready (see [ENVIRONMENT.md](ENVIRONMENT.md)):
   - `GROQ_API_KEY`
   - `HINDSIGHT_API_KEY` (+ Cloud base URL) **or** local Hindsight at `http://localhost:8888`
4. Backend:
   ```bash
   python -m venv .venv
   .\.venv\Scripts\python -m pip install -r backend\requirements.txt
   $env:PYTHONPATH="backend"
   .\.venv\Scripts\python -m uvicorn app.main:app --reload --app-dir backend --port 8000
   ```
5. Frontend:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
6. Open http://localhost:5173 and sign in with demo credentials from the README.

## Without credentials

You can still run the full UI, auth, Memory Vault, analytics, graph, preflight heuristics over SQLite provenance, and Learning Lab comparisons. Settings will show Hindsight/Groq as not connected. SYNAPSE will **not** pretend Hindsight succeeded.
