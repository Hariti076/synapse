import json
from typing import Annotated, Any, Optional

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db import get_db
from app.models import AuditEvent, DecisionAssessment, MemoryRecord, OutcomeFeedback, User
from app.schemas import (
    ApprovalRequest,
    IncidentAnalyzeRequest,
    LearningLabRequest,
    OutcomeRequest,
    PreflightRequest,
)
from app.services.agent_service import get_agent_service
from app.services.hindsight_service import get_hindsight_service
from app.services.seed import _hash_content

router = APIRouter(tags=["agent"])


def _local_memories(db: Session, org_id: str, service: Optional[str] = None) -> list[dict[str, Any]]:
    stmt = select(MemoryRecord).where(MemoryRecord.organization_id == org_id)
    if service:
        stmt = stmt.where(MemoryRecord.service == service)
    rows = db.scalars(stmt.order_by(MemoryRecord.created_at.desc()).limit(20)).all()
    # Also include cross-service connection-related memories
    if service:
        all_org = db.scalars(
            select(MemoryRecord)
            .where(MemoryRecord.organization_id == org_id)
            .limit(100)
        ).all()
        seen = {r.id for r in rows}
        for e in all_org:
            if e.id not in seen and "connection" in (e.content or "").lower():
                rows.append(e)
    return [
        {
            "id": r.id,
            "title": r.title,
            "content": r.content,
            "memory_type": r.memory_type,
            "verification_status": r.verification_status,
            "service": r.service,
        }
        for r in rows
    ]


def _assessment_dict(row: DecisionAssessment) -> dict[str, Any]:
    return {
        "id": row.id,
        "title": row.title,
        "proposal": row.proposal,
        "service": row.service,
        "memory_enabled": row.memory_enabled,
        "risk_level": row.risk_level,
        "summary": row.summary,
        "risks": json.loads(row.risks_json or "[]"),
        "evidence": json.loads(row.evidence_json or "[]"),
        "recommendations": json.loads(row.recommendations_json or "[]"),
        "testing_checklist": json.loads(row.checklist_json or "[]"),
        "approval_status": row.approval_status,
        "hindsight_reflect": row.hindsight_reflect_text,
        "latency_ms": row.latency_ms,
        "created_at": row.created_at,
        "human_approval_required": True,
        "execution_blocked": True,
    }


@router.post("/incidents/analyze")
def analyze_incident(
    payload: IncidentAnalyzeRequest,
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, Any]:
    agent = get_agent_service()
    analysis = agent.analyze_proposal(
        title=payload.title,
        proposal=payload.description,
        service=payload.service,
        memory_enabled=payload.memory_enabled,
        local_fallback_memories=_local_memories(db, user.organization_id, payload.service),
    )
    row = agent.persist_assessment(
        db,
        organization_id=user.organization_id,
        user_id=user.id,
        title=f"Incident analysis: {payload.title}",
        proposal=payload.description,
        service=payload.service,
        memory_enabled=payload.memory_enabled,
        analysis=analysis,
    )
    return {**analysis, "assessment_id": row.id, "approval_status": row.approval_status}


@router.post("/preflight")
def decision_preflight(
    payload: PreflightRequest,
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, Any]:
    agent = get_agent_service()
    analysis = agent.analyze_proposal(
        title=payload.title,
        proposal=payload.proposal,
        service=payload.service,
        memory_enabled=payload.memory_enabled,
        local_fallback_memories=_local_memories(db, user.organization_id, payload.service),
    )
    row = agent.persist_assessment(
        db,
        organization_id=user.organization_id,
        user_id=user.id,
        title=payload.title,
        proposal=payload.proposal,
        service=payload.service,
        memory_enabled=payload.memory_enabled,
        analysis=analysis,
    )
    return {**analysis, "assessment_id": row.id, "approval_status": row.approval_status}


@router.get("/preflight")
def list_assessments(
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> list[dict[str, Any]]:
    rows = db.scalars(
        select(DecisionAssessment)
        .where(DecisionAssessment.organization_id == user.organization_id)
        .order_by(DecisionAssessment.created_at.desc())
        .limit(50)
    ).all()
    return [_assessment_dict(r) for r in rows]


@router.get("/preflight/{assessment_id}")
def get_assessment(
    assessment_id: str,
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, Any]:
    row = db.get(DecisionAssessment, assessment_id)
    if not row or row.organization_id != user.organization_id:
        raise HTTPException(status_code=404, detail="Assessment not found")
    return _assessment_dict(row)


@router.post("/preflight/{assessment_id}/approval")
def approve_assessment(
    assessment_id: str,
    payload: ApprovalRequest,
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, Any]:
    if payload.status not in {"approved", "rejected", "needs_more_evidence"}:
        raise HTTPException(status_code=400, detail="Invalid status")
    if user.role not in {"admin", "sre", "engineer"}:
        raise HTTPException(status_code=403, detail="Role cannot approve")
    row = db.get(DecisionAssessment, assessment_id)
    if not row or row.organization_id != user.organization_id:
        raise HTTPException(status_code=404, detail="Assessment not found")
    row.approval_status = payload.status
    db.add(
        AuditEvent(
            organization_id=user.organization_id,
            actor_user_id=user.id,
            action="human_approval",
            entity_type="decision_assessment",
            entity_id=row.id,
            detail=f"{payload.status}: {payload.note or ''}",
        )
    )
    db.commit()
    return {
        "id": row.id,
        "approval_status": row.approval_status,
        "note": "Human verification recorded. SYNAPSE does not execute production changes.",
    }


@router.post("/outcomes")
def submit_outcome(
    payload: OutcomeRequest,
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, Any]:
    content = (
        f"Verified engineering outcome: {payload.title}. {payload.outcome}. "
        f"Recommendation useful: {payload.was_recommendation_useful}. "
        f"Corrections: {payload.correction_notes or 'none'}."
    )
    content_hash = _hash_content(content)
    existing = db.scalar(
        select(MemoryRecord).where(
            MemoryRecord.organization_id == user.organization_id,
            MemoryRecord.content_hash == content_hash,
        )
    )
    if existing:
        raise HTTPException(status_code=409, detail="Duplicate outcome content")

    memory = MemoryRecord(
        organization_id=user.organization_id,
        content_hash=content_hash,
        title=payload.title,
        content=content,
        memory_type="outcome",
        service=payload.service,
        team=payload.team or user.team,
        verification_status="verified" if payload.verified else "hypothesis",
        source_ref=f"OUTCOME-{payload.assessment_id or 'adhoc'}",
        tags_json=json.dumps(["outcome", "learning"]),
        created_by=user.id,
        retained_in_hindsight=False,
    )
    db.add(memory)
    db.flush()

    retained = False
    hindsight_error = None
    if payload.retain_to_hindsight:
        hs = get_hindsight_service()
        if hs.is_configured():
            try:
                hs.retain(
                    content=content,
                    context="verified outcome feedback for organizational learning",
                    document_id=memory.id,
                    metadata={
                        "source": "synapse_outcome",
                        "memory_type": "outcome",
                        "verification_status": memory.verification_status,
                        "assessment_id": payload.assessment_id,
                    },
                    retain_async=False,
                )
                memory.retained_in_hindsight = True
                memory.hindsight_document_id = memory.id
                retained = True
            except Exception as exc:  # noqa: BLE001
                hindsight_error = str(exc)
        else:
            hindsight_error = "Hindsight not configured"

    outcome = OutcomeFeedback(
        organization_id=user.organization_id,
        assessment_id=payload.assessment_id,
        submitted_by=user.id,
        title=payload.title,
        outcome=payload.outcome,
        was_recommendation_useful=payload.was_recommendation_useful,
        correction_notes=payload.correction_notes,
        verified=payload.verified,
        retained_in_hindsight=retained,
        memory_id=memory.id,
    )
    db.add(outcome)
    db.add(
        AuditEvent(
            organization_id=user.organization_id,
            actor_user_id=user.id,
            action="outcome_retained" if retained else "outcome_stored_local",
            entity_type="outcome_feedback",
            entity_id=None,
            detail=payload.title,
        )
    )
    db.commit()
    db.refresh(outcome)
    return {
        "outcome_id": outcome.id,
        "memory_id": memory.id,
        "retained_in_hindsight": retained,
        "hindsight_error": hindsight_error,
        "message": "Outcome stored. Future preflights can recall this learning when Hindsight is connected.",
    }


@router.post("/learning-lab/compare")
def learning_lab_compare(
    payload: LearningLabRequest,
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, Any]:
    """Fair three-mode comparison: same proposal + same Groq model config.

    Modes: none (no historical memory), local (SQLite only), hindsight (Hindsight + sparse local).
    """
    agent = get_agent_service()
    local = _local_memories(db, user.organization_id, payload.service)
    none_mode = agent.analyze_proposal(
        title=payload.title,
        proposal=payload.proposal,
        service=payload.service,
        memory_mode="none",
        local_fallback_memories=[],
    )
    local_mode = agent.analyze_proposal(
        title=payload.title,
        proposal=payload.proposal,
        service=payload.service,
        memory_mode="local",
        local_fallback_memories=local,
    )
    hindsight_mode = agent.analyze_proposal(
        title=payload.title,
        proposal=payload.proposal,
        service=payload.service,
        memory_mode="hindsight",
        local_fallback_memories=local,
    )
    # Backward-compatible aliases
    with_memory = hindsight_mode
    without_memory = none_mode
    return {
        "proposal": payload.model_dump(),
        "model": {
            "provider": "groq",
            "same_proposal": True,
            "same_model_config": True,
            "modes": ["none", "local", "hindsight"],
        },
        "none": none_mode,
        "local": local_mode,
        "hindsight": hindsight_mode,
        "with_memory": with_memory,
        "without_memory": without_memory,
        "delta": {
            "risks_none": len(none_mode.get("risks") or []),
            "risks_local": len(local_mode.get("risks") or []),
            "risks_hindsight": len(hindsight_mode.get("risks") or []),
            "evidence_none": len(none_mode.get("evidence") or []),
            "evidence_local": len(local_mode.get("evidence") or []),
            "evidence_hindsight": len(hindsight_mode.get("evidence") or []),
            "memories_none": len(none_mode.get("retrieved_memories") or []),
            "memories_local": len(local_mode.get("retrieved_memories") or []),
            "memories_hindsight": len(hindsight_mode.get("retrieved_memories") or []),
            "latency_ms_none": none_mode.get("latency_ms"),
            "latency_ms_local": local_mode.get("latency_ms"),
            "latency_ms_hindsight": hindsight_mode.get("latency_ms"),
            # legacy keys
            "risks_with": len(with_memory.get("risks") or []),
            "risks_without": len(without_memory.get("risks") or []),
            "evidence_with": len(with_memory.get("evidence") or []),
            "evidence_without": len(without_memory.get("evidence") or []),
            "latency_ms_with": with_memory.get("latency_ms"),
            "latency_ms_without": without_memory.get("latency_ms"),
        },
        "note": (
            "Fair comparison: identical proposal and Groq configuration across "
            "no historical memory, local SQLite memory only, and Hindsight-powered memory."
        ),
    }
