import os
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

os.environ["SYNAPSE_DATABASE_URL"] = "sqlite://"
os.environ["SYNAPSE_SECRET_KEY"] = "test-secret"
os.environ["HINDSIGHT_BASE_URL"] = "https://api.hindsight.ai"
os.environ["HINDSIGHT_API_KEY"] = ""
os.environ["HINDSIGHT_SEED_ON_STARTUP"] = "false"
os.environ["HINDSIGHT_AUTO_CREATE_BANK"] = "false"
os.environ["GROQ_API_KEY"] = ""
os.environ["SYNAPSE_WEBHOOK_SECRET"] = "test-webhook-secret"
os.environ["SYNAPSE_WEBHOOK_REQUIRE_AUTH"] = "true"
os.environ["SYNAPSE_AGENT_MAX_ROUNDS"] = "6"
os.environ["SYNAPSE_AGENT_MAX_TOOL_CALLS"] = "12"

from app.core.config import get_settings

get_settings.cache_clear()

from app.db import Base, get_db
from app.main import app
from app.services.seed import seed_database


@pytest.fixture()
def client():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    Base.metadata.create_all(bind=engine)
    db = TestingSessionLocal()
    seed_database(db)
    db.close()

    def _override():
        session = TestingSessionLocal()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = _override
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


@pytest.fixture()
def auth_headers(client):
    res = client.post(
        "/api/auth/login",
        json={"email": "dev@nexora.tech", "password": "NexoraDemo!2026", "organization_slug": "nexora"},
    )
    assert res.status_code == 200, res.text
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}
