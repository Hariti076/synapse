"""Agent mission API — assign natural-language missions and observe real execution."""

from __future__ import annotations

import json
from typing import Annotated, Any, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db import get_db
from app.models import AuditEvent, DecisionAssessment, OutcomeFeedback, User
from app.models.entities import (
    AgentMission,
    AgentNotification,
    MissionEvent,
    utcnow,
)
from app.services.agent_runtime import get_agent_runtime
from app.services.agent_tools import TOOL_DEFINITIONS, execute_tool, ToolContext
from app.services.hindsight_service import get_hindsight_service
from app.services.seed import _hash_content
from app.models import MemoryRecord

router = APIRouter(tags=["missions"])


class MissionCreateRequest(BaseModel):
    title: str = Field(min_length=3, max_length=300)
    mission: str = Field(min_length=8)
    service: Optional[str] = "Payment API"
    mission_type: str = "investigation"
    memory_enabled: bool = True
    run_immediately: bool = True


class MissionLearnRequest(BaseModel):
    actual_outcome: str = Field(min_length=8)
    predicted_accurate: bool
    what_was_learned: str = Field(min_length=8)
    retain_to_hindsight: bool = True
    verified: bool = True


class ApprovalMissionRequest(BaseModel):
    status: str  # approved|rejected|needs_more_evidence
    note: Optional[str] = None


def _mission_dict(m: AgentMission, *, include_events: bool = False, events: list[MissionEvent] | None = None) -> dict[str, Any]:
    data: dict[str, Any] = {
        "id": m.id,
        "title": m.title,
        "mission": m.mission,
        "mission_type": m.mission_type,
        "service": m.service,
        "status": m.status,
        "agent_status": m.agent_status,
        "memory_enabled": m.memory_enabled,
        "trigger_source": m.trigger_source,
        "trigger_event_id": m.trigger_event_id,
        "assessment_id": m.assessment_id,
        "risk_level": m.risk_level,
        "summary": m.summary,
        "recommendations": json.loads(m.recommendation_json or "[]"),
        "evidence": json.loads(m.evidence_json or "[]"),
        "risks": json.loads(m.risks_json or "[]"),
        "tools_selected": json.loads(m.tools_selected_json or "[]"),
        "retrieved_memories": json.loads(m.memories_json or "[]"),
        "approval_status": m.approval_status,
        "learning_outcome": json.loads(m.learning_outcome_json) if m.learning_outcome_json else None,
        "error_message": m.error_message,
        "latency_ms": m.latency_ms,
        "tool_call_count": m.tool_call_count,
        "round_count": m.round_count,
        "human_approval_required": True,
        "execution_blocked": True,
        "created_at": m.created_at,
        "updated_at": m.updated_at,
        "completed_at": m.completed_at,
    }
    if include_events and events is not None:
        data["events"] = [
            {
                "id": e.id,
                "sequence": e.sequence,
                "event_type": e.event_type,
                "tool_name": e.tool_name,
                "detail": e.detail,
                "payload": json.loads(e.payload_json or "{}"),
                "success": e.success,
                "created_at": e.created_at,
            }
            for e in events
        ]
    return data


@router.get("/missions/tools")
def list_agent_tools(user: Annotated[User, Depends(get_current_user)]) -> dict[str, Any]:
    _ = user
    return {
        "tools": [
            {
                "name": t["function"]["name"],
                "description": t["function"]["description"],
                "parameters": t["function"]["parameters"],
            }
            for t in TOOL_DEFINITIONS
        ]
    }


@router.post("/missions")
def create_mission(
    payload: MissionCreateRequest,
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, Any]:
    mission = AgentMission(
        organization_id=user.organization_id,
        created_by=user.id,
        title=payload.title,
        mission=payload.mission,
        mission_type=payload.mission_type,
        service=payload.service,
        memory_enabled=payload.memory_enabled,
        trigger_source="manual",
        status="queued",
        agent_status="queued",
    )
    db.add(mission)
    db.add(
        AuditEvent(
            organization_id=user.organization_id,
            actor_user_id=user.id,
            action="mission_created",
            entity_type="agent_mission",
            entity_id=None,
            detail=payload.title,
        )
    )
    db.commit()
    db.refresh(mission)

    if payload.run_immediately:
        runtime = get_agent_runtime()
        mission = runtime.run_mission(db, mission, notify_user_id=user.id)

    events = db.scalars(
        select(MissionEvent)
        .where(MissionEvent.mission_id == mission.id)
        .order_by(MissionEvent.sequence.asc())
    ).all()
    return _mission_dict(mission, include_events=True, events=list(events))


@router.get("/missions")
def list_missions(
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    status: Optional[str] = None,
    limit: int = 40,
) -> list[dict[str, Any]]:
    stmt = select(AgentMission).where(AgentMission.organization_id == user.organization_id)
    if status:
        stmt = stmt.where(AgentMission.status == status)
    rows = db.scalars(stmt.order_by(AgentMission.created_at.desc()).limit(min(limit, 100))).all()
    return [_mission_dict(r) for r in rows]


@router.get("/missions/{mission_id}")
def get_mission(
    mission_id: str,
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, Any]:
    m = db.get(AgentMission, mission_id)
    if not m or m.organization_id != user.organization_id:
        raise HTTPException(status_code=404, detail="Mission not found")
    events = db.scalars(
        select(MissionEvent)
        .where(MissionEvent.mission_id == m.id)
        .order_by(MissionEvent.sequence.asc())
    ).all()
    return _mission_dict(m, include_events=True, events=list(events))


@router.post("/missions/{mission_id}/run")
def rerun_mission(
    mission_id: str,
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, Any]:
    m = db.get(AgentMission, mission_id)
    if not m or m.organization_id != user.organization_id:
        raise HTTPException(status_code=404, detail="Mission not found")
    m.status = "queued"
    m.agent_status = "queued"
    m.error_message = None
    db.commit()
    runtime = get_agent_runtime()
    m = runtime.run_mission(db, m, notify_user_id=user.id)
    events = db.scalars(
        select(MissionEvent)
        .where(MissionEvent.mission_id == m.id)
        .order_by(MissionEvent.sequence.asc())
    ).all()
    return _mission_dict(m, include_events=True, events=list(events))


@router.post("/missions/{mission_id}/approval")
def approve_mission(
    mission_id: str,
    payload: ApprovalMissionRequest,
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, Any]:
    if payload.status not in {"approved", "rejected", "needs_more_evidence"}:
        raise HTTPException(status_code=400, detail="Invalid status")
    m = db.get(AgentMission, mission_id)
    if not m or m.organization_id != user.organization_id:
        raise HTTPException(status_code=404, detail="Mission not found")
    m.approval_status = payload.status
    m.status = "completed" if payload.status == "approved" else m.status
    if m.assessment_id:
        a = db.get(DecisionAssessment, m.assessment_id)
        if a and a.organization_id == user.organization_id:
            a.approval_status = payload.status
    db.add(
        MissionEvent(
            organization_id=user.organization_id,
            mission_id=m.id,
            sequence=(m.tool_call_count or 0) + 1000,
            event_type="approval",
            detail=f"Human decision: {payload.status}. {payload.note or ''}",
            payload_json=json.dumps({"status": payload.status, "note": payload.note}),
            success=True,
        )
    )
    db.add(
        AuditEvent(
            organization_id=user.organization_id,
            actor_user_id=user.id,
            action="mission_human_approval",
            entity_type="agent_mission",
            entity_id=m.id,
            detail=f"{payload.status}: {payload.note or ''}",
        )
    )
    db.commit()
    return {
        "id": m.id,
        "approval_status": m.approval_status,
        "note": "Human verification recorded. SYNAPSE does not execute production changes.",
    }


@router.post("/missions/{mission_id}/learn")
def verified_learning(
    mission_id: str,
    payload: MissionLearnRequest,
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, Any]:
    """Compare predicted risks with actual outcomes; retain only verified findings."""
    m = db.get(AgentMission, mission_id)
    if not m or m.organization_id != user.organization_id:
        raise HTTPException(status_code=404, detail="Mission not found")
    if not payload.verified:
        raise HTTPException(
            status_code=400,
            detail="Refused: never retain unverified assumptions as established facts.",
        )

    predicted_risks = json.loads(m.risks_json or "[]")
    learning = {
        "predicted_risk_level": m.risk_level,
        "predicted_risks": predicted_risks,
        "actual_outcome": payload.actual_outcome,
        "predicted_accurate": payload.predicted_accurate,
        "what_was_learned": payload.what_was_learned,
        "verified": True,
        "retained_in_hindsight": False,
    }

    content = (
        f"VERIFIED LEARNING from mission '{m.title}' (service={m.service}). "
        f"Predicted risk_level={m.risk_level}; accurate={payload.predicted_accurate}. "
        f"Actual outcome: {payload.actual_outcome}. "
        f"Learning: {payload.what_was_learned}. "
        f"Predicted risks: {json.dumps(predicted_risks)[:800]}"
    )
    content_hash = _hash_content(content)
    existing = db.scalar(
        select(MemoryRecord).where(
            MemoryRecord.organization_id == user.organization_id,
            MemoryRecord.content_hash == content_hash,
        )
    )
    memory_id = existing.id if existing else None
    retained = False
    hindsight_error = None

    if not existing:
        mem = MemoryRecord(
            organization_id=user.organization_id,
            content_hash=content_hash,
            title=f"Verified learning: {m.title}"[:300],
            content=content,
            memory_type="outcome",
            service=m.service,
            team=user.team,
            verification_status="verified",
            source_ref=f"mission-learn:{m.id}",
            tags_json=json.dumps(["verified_learning", "mission"]),
            created_by=user.id,
            retained_in_hindsight=False,
        )
        db.add(mem)
        db.flush()
        memory_id = mem.id
    else:
        mem = existing

    if payload.retain_to_hindsight:
        ctx = ToolContext(
            db=db,
            organization_id=user.organization_id,
            user_id=user.id,
            mission_id=m.id,
            memory_enabled=True,
            hindsight=get_hindsight_service(),
        )
        result = execute_tool(
            "hindsight_retain",
            {
                "content": content,
                "context": "Verified outcome learning — predicted vs actual",
                "verified": True,
                "document_id": memory_id,
                "memory_type": "outcome",
            },
            ctx,
        )
        retained = bool(result.get("ok") and result.get("retained"))
        if not retained:
            hindsight_error = result.get("error")
        else:
            mem.retained_in_hindsight = True
            mem.hindsight_document_id = memory_id

    learning["retained_in_hindsight"] = retained
    learning["memory_id"] = memory_id
    m.learning_outcome_json = json.dumps(learning)
    m.updated_at = utcnow()

    outcome = OutcomeFeedback(
        organization_id=user.organization_id,
        assessment_id=m.assessment_id,
        submitted_by=user.id,
        title=f"Mission learning: {m.title}",
        outcome=payload.actual_outcome,
        was_recommendation_useful=payload.predicted_accurate,
        correction_notes=payload.what_was_learned,
        verified=True,
        retained_in_hindsight=retained,
        memory_id=memory_id,
    )
    db.add(outcome)
    db.add(
        MissionEvent(
            organization_id=user.organization_id,
            mission_id=m.id,
            sequence=(m.tool_call_count or 0) + 2000,
            event_type="learning",
            detail=payload.what_was_learned[:1000],
            payload_json=json.dumps(learning),
            success=retained or not payload.retain_to_hindsight,
        )
    )
    db.add(
        AgentNotification(
            organization_id=user.organization_id,
            user_id=user.id,
            mission_id=m.id,
            title="Verified learning recorded",
            body=payload.what_was_learned[:500],
            severity="info",
        )
    )
    db.add(
        AuditEvent(
            organization_id=user.organization_id,
            actor_user_id=user.id,
            action="mission_verified_learning",
            entity_type="agent_mission",
            entity_id=m.id,
            detail=json.dumps({"retained": retained, "memory_id": memory_id}),
        )
    )
    db.commit()
    return {
        "mission_id": m.id,
        "learning": learning,
        "hindsight_error": hindsight_error,
        "message": (
            "Verified finding retained. Future missions can recall this experience."
            if retained
            else "Learning stored locally; Hindsight retain skipped or failed."
        ),
    }


@router.get("/notifications")
def list_notifications(
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    unread_only: bool = False,
) -> list[dict[str, Any]]:
    stmt = select(AgentNotification).where(
        AgentNotification.organization_id == user.organization_id
    )
    if unread_only:
        stmt = stmt.where(AgentNotification.read.is_(False))
    rows = db.scalars(stmt.order_by(AgentNotification.created_at.desc()).limit(50)).all()
    return [
        {
            "id": n.id,
            "mission_id": n.mission_id,
            "title": n.title,
            "body": n.body,
            "severity": n.severity,
            "read": n.read,
            "created_at": n.created_at,
        }
        for n in rows
    ]


@router.post("/notifications/{notification_id}/read")
def mark_notification_read(
    notification_id: str,
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, Any]:
    n = db.get(AgentNotification, notification_id)
    if not n or n.organization_id != user.organization_id:
        raise HTTPException(status_code=404, detail="Notification not found")
    n.read = True
    db.commit()
    return {"id": n.id, "read": True}
