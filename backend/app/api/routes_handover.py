from typing import Annotated, Any

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db import get_db
from app.models import MemoryRecord, User
from app.schemas import HandoverRequest
from app.services.groq_service import get_groq_service
from app.services.hindsight_service import get_hindsight_service

router = APIRouter(prefix="/handover", tags=["handover"])


@router.post("")
def generate_handover(
    payload: HandoverRequest,
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, Any]:
    stmt = select(MemoryRecord).where(MemoryRecord.organization_id == user.organization_id)
    if payload.focus_services:
        stmt = stmt.where(MemoryRecord.service.in_(payload.focus_services))
    memories = db.scalars(stmt.order_by(MemoryRecord.created_at.desc()).limit(30)).all()

    evidence = [
        {
            "id": m.id,
            "title": m.title,
            "service": m.service,
            "type": m.memory_type,
            "verification_status": m.verification_status,
            "source_ref": m.source_ref,
            "excerpt": m.content[:400],
        }
        for m in memories
    ]

    hs = get_hindsight_service()
    reflect_text = None
    hs_error = None
    if hs.is_configured():
        try:
            reflect = hs.reflect(
                query=(
                    f"Produce a role-specific knowledge handover for a new {payload.role} "
                    f"on the {payload.team} team. Focus on verified recurring failures and fixes."
                ),
                context="Employee knowledge handover",
                budget="low",
            )
            reflect_text = reflect.text
        except Exception as exc:  # noqa: BLE001
            hs_error = str(exc)

    groq = get_groq_service()
    narrative = None
    if groq.is_configured() and evidence:
        try:
            narrative = groq.chat(
                [
                    {
                        "role": "system",
                        "content": (
                            "Create a concise role-specific handover from verified memories only. "
                            "Cite source_ref / memory ids. Separate facts vs hypotheses."
                        ),
                    },
                    {
                        "role": "user",
                        "content": (
                            f"Role={payload.role} Team={payload.team}\n"
                            f"Hindsight reflect: {reflect_text or 'n/a'}\n"
                            f"Memories JSON: {evidence}"
                        ),
                    },
                ]
            )
        except Exception as exc:  # noqa: BLE001
            narrative = f"Groq unavailable ({exc}). Using structured evidence list instead."

    if not narrative:
        bullets = []
        for e in evidence:
            bullets.append(
                f"- [{e['verification_status']}] {e['title']} ({e['source_ref'] or e['id']}) — {e['excerpt'][:160]}..."
            )
        narrative = (
            f"Handover for {payload.role} / {payload.team}\n\n"
            "Verified organizational experiences:\n" + "\n".join(bullets)
        )

    return {
        "role": payload.role,
        "team": payload.team,
        "focus_services": payload.focus_services,
        "narrative": narrative,
        "evidence": evidence,
        "hindsight_reflect": reflect_text,
        "hindsight_error": hs_error,
        "disclaimer": "All claims must be traced to listed evidence. Do not treat hypotheses as facts.",
    }
