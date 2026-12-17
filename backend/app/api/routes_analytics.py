import json
from collections import Counter
from typing import Annotated, Any

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db import get_db
from app.models import (
    AuditEvent,
    DecisionAssessment,
    MemoryRecord,
    OutcomeFeedback,
    User,
)

router = APIRouter(prefix="/analytics", tags=["analytics"])


@router.get("/overview")
def overview(
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, Any]:
    org = user.organization_id
    memory_count = db.scalar(
        select(func.count()).select_from(MemoryRecord).where(MemoryRecord.organization_id == org)
    ) or 0
    retained = db.scalar(
        select(func.count())
        .select_from(MemoryRecord)
        .where(MemoryRecord.organization_id == org, MemoryRecord.retained_in_hindsight.is_(True))
    ) or 0
    assessments = db.scalar(
        select(func.count())
        .select_from(DecisionAssessment)
        .where(DecisionAssessment.organization_id == org)
    ) or 0
    pending = db.scalar(
        select(func.count())
        .select_from(DecisionAssessment)
        .where(
            DecisionAssessment.organization_id == org,
            DecisionAssessment.approval_status == "pending_human_approval",
        )
    ) or 0
    outcomes = db.scalar(
        select(func.count())
        .select_from(OutcomeFeedback)
        .where(OutcomeFeedback.organization_id == org)
    ) or 0
    useful = db.scalar(
        select(func.count())
        .select_from(OutcomeFeedback)
        .where(
            OutcomeFeedback.organization_id == org,
            OutcomeFeedback.was_recommendation_useful.is_(True),
        )
    ) or 0

    by_type = db.execute(
        select(MemoryRecord.memory_type, func.count())
        .where(MemoryRecord.organization_id == org)
        .group_by(MemoryRecord.memory_type)
    ).all()
    by_team = db.execute(
        select(MemoryRecord.team, func.count())
        .where(MemoryRecord.organization_id == org)
        .group_by(MemoryRecord.team)
    ).all()
    by_service = db.execute(
        select(MemoryRecord.service, func.count())
        .where(MemoryRecord.organization_id == org)
        .group_by(MemoryRecord.service)
    ).all()

    risk_rows = db.scalars(
        select(DecisionAssessment).where(DecisionAssessment.organization_id == org)
    ).all()
    risk_counter = Counter(r.risk_level for r in risk_rows)

    timeline = db.scalars(
        select(MemoryRecord)
        .where(MemoryRecord.organization_id == org)
        .order_by(MemoryRecord.created_at.asc())
    ).all()
    growth = []
    total = 0
    for m in timeline:
        total += 1
        growth.append({"date": m.created_at.isoformat(), "total": total, "title": m.title})

    recent_audit = db.scalars(
        select(AuditEvent)
        .where(AuditEvent.organization_id == org)
        .order_by(AuditEvent.created_at.desc())
        .limit(15)
    ).all()

    recurring = []
    for m in db.scalars(
        select(MemoryRecord).where(
            MemoryRecord.organization_id == org,
            MemoryRecord.memory_type.in_(["incident", "failed_attempt"]),
        )
    ).all():
        recurring.append(
            {
                "title": m.title,
                "service": m.service,
                "team": m.team,
                "root_cause": m.root_cause,
                "severity": m.severity,
            }
        )

    return {
        "memory_count": memory_count,
        "retained_in_hindsight": retained,
        "assessments": assessments,
        "pending_approvals": pending,
        "outcomes": outcomes,
        "recommendation_usefulness_rate": (useful / outcomes) if outcomes else None,
        "memories_by_type": [{"type": t or "unknown", "count": c} for t, c in by_type],
        "memories_by_team": [{"team": t or "unknown", "count": c} for t, c in by_team],
        "memories_by_service": [{"service": s or "unknown", "count": c} for s, c in by_service],
        "risk_levels": [{"level": k, "count": v} for k, v in risk_counter.items()],
        "memory_growth": growth,
        "recurring_failures": recurring,
        "recent_audit": [
            {
                "action": a.action,
                "entity_type": a.entity_type,
                "detail": a.detail,
                "created_at": a.created_at,
            }
            for a in recent_audit
        ],
    }
