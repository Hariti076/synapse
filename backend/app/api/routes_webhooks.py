"""Secure event-driven webhooks for deployment proposals and CI failures.

Authenticated via shared secret header. Idempotent by organization + idempotency key.
Includes a clearly labeled demo event simulator for hackathon demos.
"""

from __future__ import annotations

import hashlib
import hmac
import json
from typing import Annotated, Any, Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import get_settings
from app.db import get_db
from app.models import AuditEvent, Organization, User
from app.models.entities import AgentMission, WebhookDelivery
from app.services.agent_runtime import get_agent_runtime

router = APIRouter(tags=["webhooks"])


class WebhookEventPayload(BaseModel):
    event_type: str = Field(description="deployment_proposal | ci_failure")
    organization_slug: str = "nexora"
    idempotency_key: str = Field(min_length=8, max_length=200)
    title: str
    details: str
    service: str = "Payment API"
    metadata: dict[str, Any] = Field(default_factory=dict)


class SimulatorRequest(BaseModel):
    """DEMO ONLY — Event Simulator for hackathon when live CI/CD is unavailable."""

    scenario: str = Field(
        description="deployment_proposal | ci_failure | concurrency_risk",
        default="deployment_proposal",
    )
    service: str = "Payment API"
    title: Optional[str] = None
    details: Optional[str] = None
    idempotency_key: Optional[str] = None


def _verify_webhook_signature(
    *,
    secret: str,
    body: bytes,
    signature_header: Optional[str],
) -> bool:
    if not signature_header:
        return False
    # Accept sha256=<hex> or raw hex
    provided = signature_header.strip()
    if provided.startswith("sha256="):
        provided = provided[7:]
    digest = hmac.new(secret.encode("utf-8"), body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(digest, provided)


def _build_mission_text(event_type: str, title: str, details: str, service: str, meta: dict) -> str:
    return (
        f"Automated investigation from {event_type} event.\n"
        f"Service: {service}\n"
        f"Title: {title}\n"
        f"Details: {details}\n"
        f"Metadata: {json.dumps(meta)[:800]}\n\n"
        "Recall relevant organizational experiences, analyze risks, investigate further "
        "if evidence is insufficient, and produce an evidence-backed recommendation. "
        "Request human approval before any production-impacting action."
    )


@router.post("/webhooks/events")
async def ingest_webhook(
    request: Request,
    db: Annotated[Session, Depends(get_db)],
    x_synapse_signature: Annotated[Optional[str], Header()] = None,
    x_synapse_org: Annotated[Optional[str], Header()] = None,
) -> dict[str, Any]:
    settings = get_settings()
    raw = await request.body()
    try:
        data = json.loads(raw.decode("utf-8") or "{}")
    except json.JSONDecodeError as exc:
        raise HTTPException(status_code=400, detail="Invalid JSON body") from exc

    try:
        payload = WebhookEventPayload(**data)
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    if payload.event_type not in {"deployment_proposal", "ci_failure"}:
        raise HTTPException(status_code=400, detail="Unsupported event_type")

    if settings.synapse_webhook_require_auth:
        ok = _verify_webhook_signature(
            secret=settings.synapse_webhook_secret,
            body=raw,
            signature_header=x_synapse_signature,
        )
        if not ok:
            raise HTTPException(status_code=401, detail="Invalid webhook signature")

    slug = (x_synapse_org or payload.organization_slug or "nexora").strip()
    org = db.scalar(select(Organization).where(Organization.slug == slug))
    if not org:
        raise HTTPException(status_code=404, detail="Organization not found")

    existing = db.scalar(
        select(WebhookDelivery).where(
            WebhookDelivery.organization_id == org.id,
            WebhookDelivery.idempotency_key == payload.idempotency_key,
        )
    )
    if existing:
        return {
            "status": "duplicate",
            "delivery_id": existing.id,
            "mission_id": existing.mission_id,
            "message": "Idempotent replay — original mission retained.",
        }

    delivery = WebhookDelivery(
        organization_id=org.id,
        idempotency_key=payload.idempotency_key,
        event_type=payload.event_type,
        payload_json=json.dumps(payload.model_dump()),
        signature_valid=True,
        status="processing",
    )
    db.add(delivery)
    db.flush()

    mission = AgentMission(
        organization_id=org.id,
        created_by=None,
        title=payload.title,
        mission=_build_mission_text(
            payload.event_type, payload.title, payload.details, payload.service, payload.metadata
        ),
        mission_type=payload.event_type,
        service=payload.service,
        memory_enabled=True,
        trigger_source="webhook",
        trigger_event_id=delivery.id,
        status="queued",
        agent_status="queued",
    )
    db.add(mission)
    db.flush()
    delivery.mission_id = mission.id
    db.add(
        AuditEvent(
            organization_id=org.id,
            actor_user_id=None,
            action="webhook_event_received",
            entity_type="webhook_delivery",
            entity_id=delivery.id,
            detail=f"{payload.event_type}:{payload.idempotency_key}",
        )
    )
    db.commit()
    db.refresh(mission)

    # Notify first admin/sre in org if present
    notify_user = db.scalar(
        select(User)
        .where(User.organization_id == org.id, User.role.in_(["admin", "sre"]))
        .limit(1)
    )
    runtime = get_agent_runtime()
    mission = runtime.run_mission(
        db, mission, notify_user_id=notify_user.id if notify_user else None
    )
    delivery.status = "completed"
    db.commit()

    return {
        "status": "accepted",
        "delivery_id": delivery.id,
        "mission_id": mission.id,
        "mission_status": mission.status,
        "risk_level": mission.risk_level,
        "approval_status": mission.approval_status,
        "human_approval_required": True,
        "execution_blocked": True,
    }


@router.post("/webhooks/simulator")
def demo_event_simulator(
    payload: SimulatorRequest,
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, Any]:
    """DEMO EVENT SIMULATOR — labeled for hackathon demos without live CI/CD.

    Creates a real webhook delivery + agent mission using the authenticated user's org.
    """
    scenarios = {
        "deployment_proposal": {
            "event_type": "deployment_proposal",
            "title": payload.title
            or "Deploy: increase Payment API concurrency (demo)",
            "details": payload.details
            or (
                "Proposed production deploy: raise worker concurrency without updating "
                "connection pool limits. Demo simulator event — not a live deploy."
            ),
        },
        "ci_failure": {
            "event_type": "ci_failure",
            "title": payload.title or "CI failure: connection pool smoke test (demo)",
            "details": payload.details
            or (
                "CI pipeline failed on connection-pool load smoke test after concurrency "
                "config change. Demo simulator event — investigate with org memory."
            ),
        },
        "concurrency_risk": {
            "event_type": "deployment_proposal",
            "title": payload.title or "Risk review: Black Friday concurrency surge (demo)",
            "details": payload.details
            or (
                "Traffic surge plan proposes higher concurrency on Payment API. "
                "Use historical incidents and solutions. Demo simulator event."
            ),
        },
    }
    if payload.scenario not in scenarios:
        raise HTTPException(status_code=400, detail="Unknown simulator scenario")

    sc = scenarios[payload.scenario]
    import uuid

    idem = payload.idempotency_key or f"demo-sim-{uuid.uuid4()}"
    settings = get_settings()
    org = db.get(Organization, user.organization_id)
    org_slug = org.slug if org else "nexora"

    # Build signed body identical to external webhook path
    body_obj = {
        "event_type": sc["event_type"],
        "organization_slug": org_slug,
        "idempotency_key": idem,
        "title": sc["title"],
        "details": sc["details"],
        "service": payload.service,
        "metadata": {
            "demo_simulator": True,
            "label": "DEMO EVENT SIMULATOR",
            "triggered_by": user.email,
            "scenario": payload.scenario,
        },
    }
    raw = json.dumps(body_obj, separators=(",", ":")).encode("utf-8")
    sig = hmac.new(
        settings.synapse_webhook_secret.encode("utf-8"), raw, hashlib.sha256
    ).hexdigest()

    # Inline intake (same org isolation + idempotency)
    existing = db.scalar(
        select(WebhookDelivery).where(
            WebhookDelivery.organization_id == user.organization_id,
            WebhookDelivery.idempotency_key == idem,
        )
    )
    if existing:
        return {
            "label": "DEMO EVENT SIMULATOR",
            "status": "duplicate",
            "delivery_id": existing.id,
            "mission_id": existing.mission_id,
            "signature": f"sha256={sig}",
        }

    delivery = WebhookDelivery(
        organization_id=user.organization_id,
        idempotency_key=idem,
        event_type=sc["event_type"],
        payload_json=json.dumps(body_obj),
        signature_valid=True,
        status="processing",
    )
    db.add(delivery)
    db.flush()

    mission = AgentMission(
        organization_id=user.organization_id,
        created_by=user.id,
        title=sc["title"],
        mission=_build_mission_text(
            sc["event_type"], sc["title"], sc["details"], payload.service, body_obj["metadata"]
        ),
        mission_type=sc["event_type"],
        service=payload.service,
        memory_enabled=True,
        trigger_source="simulator",
        trigger_event_id=delivery.id,
        status="queued",
        agent_status="queued",
    )
    db.add(mission)
    db.flush()
    delivery.mission_id = mission.id
    db.add(
        AuditEvent(
            organization_id=user.organization_id,
            actor_user_id=user.id,
            action="demo_event_simulator",
            entity_type="webhook_delivery",
            entity_id=delivery.id,
            detail=payload.scenario,
        )
    )
    db.commit()
    db.refresh(mission)

    runtime = get_agent_runtime()
    mission = runtime.run_mission(db, mission, notify_user_id=user.id)
    delivery.status = "completed"
    db.commit()

    return {
        "label": "DEMO EVENT SIMULATOR",
        "status": "accepted",
        "scenario": payload.scenario,
        "delivery_id": delivery.id,
        "mission_id": mission.id,
        "mission_status": mission.status,
        "risk_level": mission.risk_level,
        "tools_selected": json.loads(mission.tools_selected_json or "[]"),
        "approval_status": mission.approval_status,
        "human_approval_required": True,
        "execution_blocked": True,
        "note": "Simulated external event. Agent ran a real investigation mission.",
    }
