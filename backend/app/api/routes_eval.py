import json
from typing import Annotated, Any

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_roles
from app.db import get_db
from app.models import EvaluationRun, EvaluationScenario, MemoryRecord, User
from app.services.agent_service import get_agent_service

router = APIRouter(prefix="/eval", tags=["evaluation"])


def _score_response(
    analysis: dict[str, Any],
    expected_risks: list[str],
    expected_keywords: list[str],
) -> dict[str, Any]:
    blob = json.dumps(analysis).lower()
    evidence_hits = sum(1 for k in expected_keywords if k.lower() in blob)
    risks_detected = 0
    for risk in expected_risks:
        if risk.lower() in blob:
            risks_detected += 1
    # Unsupported claims heuristic: claims marked insufficient or missing evidence ids when risks expected
    unsupported = len(analysis.get("unsupported_or_insufficient") or [])
    false_positives = 0
    if not expected_risks:
        # Control scenario: counting high/critical risks as potential false positives
        for r in analysis.get("risks") or []:
            if str(r.get("severity", "")).lower() in {"high", "critical"} and r.get("claim_type") != "insufficient_evidence":
                false_positives += 1
    denom = max(len(expected_risks) + len(expected_keywords), 1)
    score = (risks_detected + evidence_hits) / denom
    score -= 0.1 * false_positives
    score = max(0.0, min(1.0, score))
    return {
        "risks_detected": risks_detected,
        "evidence_hits": evidence_hits,
        "unsupported_claims": unsupported,
        "false_positives": false_positives,
        "score": round(score, 3),
    }


@router.get("/scenarios")
def list_scenarios(
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> list[dict[str, Any]]:
    rows = db.scalars(
        select(EvaluationScenario).where(EvaluationScenario.organization_id == user.organization_id)
    ).all()
    return [
        {
            "id": r.id,
            "name": r.name,
            "category": r.category,
            "prompt": r.prompt,
            "expected_risks": json.loads(r.expected_risks_json or "[]"),
            "expected_evidence_keywords": json.loads(r.expected_evidence_keywords_json or "[]"),
        }
        for r in rows
    ]


@router.post("/run")
def run_evaluation(
    user: Annotated[User, Depends(require_roles("admin", "sre", "engineer"))],
    db: Annotated[Session, Depends(get_db)],
    body: dict[str, Any] | None = None,
) -> dict[str, Any]:
    body = body or {}
    memory_modes = body.get("memory_modes") or [True, False]
    limit = int(body.get("limit") or 20)
    scenarios = db.scalars(
        select(EvaluationScenario)
        .where(EvaluationScenario.organization_id == user.organization_id)
        .limit(limit)
    ).all()
    local = [
        {
            "id": m.id,
            "title": m.title,
            "content": m.content,
            "memory_type": m.memory_type,
            "verification_status": m.verification_status,
        }
        for m in db.scalars(
            select(MemoryRecord).where(MemoryRecord.organization_id == user.organization_id)
        ).all()
    ]
    agent = get_agent_service()
    runs: list[dict[str, Any]] = []
    for sc in scenarios:
        expected_risks = json.loads(sc.expected_risks_json or "[]")
        expected_keywords = json.loads(sc.expected_evidence_keywords_json or "[]")
        for enabled in memory_modes:
            analysis = agent.analyze_proposal(
                title=sc.name,
                proposal=sc.prompt,
                service="Payment API",
                memory_enabled=bool(enabled),
                local_fallback_memories=local if enabled else [],
            )
            metrics = _score_response(analysis, expected_risks, expected_keywords)
            row = EvaluationRun(
                organization_id=user.organization_id,
                scenario_id=sc.id,
                memory_enabled=bool(enabled),
                response_text=json.dumps(analysis.get("summary") or ""),
                risks_detected=metrics["risks_detected"],
                evidence_hits=metrics["evidence_hits"],
                unsupported_claims=metrics["unsupported_claims"],
                false_positives=metrics["false_positives"],
                latency_ms=int(analysis.get("latency_ms") or 0),
                score=metrics["score"],
            )
            db.add(row)
            runs.append(
                {
                    "scenario": sc.name,
                    "category": sc.category,
                    "memory_enabled": bool(enabled),
                    **metrics,
                    "latency_ms": row.latency_ms,
                    "hindsight_error": analysis.get("hindsight_error"),
                }
            )
    db.commit()

    with_mem = [r for r in runs if r["memory_enabled"]]
    without = [r for r in runs if not r["memory_enabled"]]

    def avg(items: list[dict[str, Any]], key: str) -> float | None:
        if not items:
            return None
        return round(sum(i[key] for i in items) / len(items), 3)

    return {
        "scenario_count": len(scenarios),
        "run_count": len(runs),
        "runs": runs,
        "summary": {
            "avg_score_memory_on": avg(with_mem, "score"),
            "avg_score_memory_off": avg(without, "score"),
            "avg_evidence_hits_on": avg(with_mem, "evidence_hits"),
            "avg_evidence_hits_off": avg(without, "evidence_hits"),
            "avg_latency_ms_on": avg(with_mem, "latency_ms"),
            "avg_latency_ms_off": avg(without, "latency_ms"),
            "avg_false_positives_on": avg(with_mem, "false_positives"),
            "avg_false_positives_off": avg(without, "false_positives"),
        },
        "disclaimer": (
            "These metrics are computed from actual local evaluation runs in this environment. "
            "They are not fabricated. Scores depend on available Hindsight/Groq connectivity."
        ),
    }
