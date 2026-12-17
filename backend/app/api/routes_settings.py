import re
from typing import Annotated, Any

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_roles
from app.core.config import get_settings
from app.db import get_db
from app.models import User
from app.services.groq_service import get_groq_service
from app.services.hindsight_service import get_hindsight_service
from app.services.memory_sync import sync_organization_memories_to_hindsight
from app.services.seed import seed_database

router = APIRouter(prefix="/settings", tags=["settings"])

_SECRET_RE = re.compile(r"(hsk_|gsk_|sk-|api[_-]?key)[^\s'\"]+", re.IGNORECASE)


def _safe_status(payload: dict[str, Any]) -> dict[str, Any]:
    """Strip any accidental secret material from status payloads."""
    out: dict[str, Any] = {}
    for key, value in payload.items():
        if key in {"api_key", "hindsight_api_key", "groq_api_key"}:
            continue
        if isinstance(value, str):
            out[key] = _SECRET_RE.sub("[REDACTED]", value)
        else:
            out[key] = value
    return out


@router.get("/integrations")
def integrations(user: Annotated[User, Depends(get_current_user)]) -> dict[str, Any]:
    settings = get_settings()
    hs = get_hindsight_service().status()
    groq = get_groq_service().status()
    return {
        "hindsight": _safe_status(hs.__dict__),
        "groq": _safe_status(dict(groq)),
        "bank_id": settings.hindsight_bank_id,
        "env": settings.synapse_env,
        "notes": {
            "api_keys_location": "Backend only — never exposed to the frontend.",
            "band_ai_desktop": "See docs/BAND_AI_DESKTOP.md for mandatory hackathon tool usage.",
            "credentials_guide": "See .env.example and docs/ENVIRONMENT.md",
        },
    }


@router.post("/seed")
def reseed(
    user: Annotated[User, Depends(require_roles("admin"))],
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, Any]:
    return seed_database(db)


@router.post("/sync-hindsight")
def sync_hindsight(
    user: Annotated[User, Depends(require_roles("admin", "sre", "engineer"))],
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, Any]:
    """Push unretailed SQLite memories to Hindsight (skip already retained)."""
    result = sync_organization_memories_to_hindsight(
        db,
        user.organization_id,
        actor_user_id=user.id,
    )
    if isinstance(result.get("hindsight"), dict):
        result["hindsight"] = _safe_status(result["hindsight"])
    if result.get("errors"):
        result["errors"] = [_SECRET_RE.sub("[REDACTED]", str(e)) for e in result["errors"]]
    return result


@router.get("/health")
def health() -> dict[str, Any]:
    hs = get_hindsight_service().status()
    groq = get_groq_service().status()
    return {
        "status": "ok",
        "service": "synapse-api",
        "hindsight_connected": hs.connected,
        "groq_configured": groq["configured"],
    }
