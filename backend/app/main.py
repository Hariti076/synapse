import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import (
    routes_agent,
    routes_analytics,
    routes_auth,
    routes_eval,
    routes_graph,
    routes_handover,
    routes_memories,
    routes_missions,
    routes_settings,
    routes_webhooks,
)
from app.core.config import get_settings
from app.db import Base, SessionLocal, engine
from app.services.seed import seed_database

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("synapse")


@asynccontextmanager
async def lifespan(_: FastAPI):
    settings = get_settings()
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        result = seed_database(db)
        logger.info("Seed complete: %s", result)
    except Exception as exc:  # noqa: BLE001
        logger.exception("Seed failed: %s", exc)
    finally:
        db.close()
    yield


settings = get_settings()
app = FastAPI(
    title="SYNAPSE API",
    description="Organizational Memory & Proactive Failure Prevention Agent",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(routes_auth.router, prefix="/api")
app.include_router(routes_memories.router, prefix="/api")
app.include_router(routes_agent.router, prefix="/api")
app.include_router(routes_missions.router, prefix="/api")
app.include_router(routes_webhooks.router, prefix="/api")
app.include_router(routes_analytics.router, prefix="/api")
app.include_router(routes_graph.router, prefix="/api")
app.include_router(routes_handover.router, prefix="/api")
app.include_router(routes_settings.router, prefix="/api")
app.include_router(routes_eval.router, prefix="/api")


@app.get("/")
def root():
    return {
        "name": "SYNAPSE",
        "tagline": "Never make the same mistake twice.",
        "docs": "/docs",
        "health": "/api/settings/health",
    }
