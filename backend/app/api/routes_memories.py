import hashlib
import json
from typing import Annotated, Any, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db import get_db
from app.models import AuditEvent, MemoryRecord, User
from app.schemas import MemoryCreate, MemoryOut
from app.services.hindsight_service import get_hindsight_service

router = APIRouter(prefix="/memories", tags=["memories"])


def _to_out(m: MemoryRecord) -> MemoryOut:
    try:
        tags = json.loads(m.tags_json or "[]")
    except json.JSONDecodeError:
        tags = []
    return MemoryOut(
        id=m.id,
        title=m.title,
        content=m.content,
        memory_type=m.memory_type,
        service=m.service,
        team=m.team,
        root_cause=m.root_cause,
        severity=m.severity,
        verification_status=m.verification_status,
        source_ref=m.source_ref,
        retained_in_hindsight=m.retained_in_hindsight,
        hindsight_document_id=m.hindsight_document_id,
        tags=tags,
        created_at=m.created_at,
    )


@router.get("", response_model=list[MemoryOut])
def list_memories(
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    q: Optional[str] = None,
    memory_type: Optional[str] = None,
    service: Optional[str] = None,
    team: Optional[str] = None,
    limit: int = Query(100, le=500),
) -> list[MemoryOut]:
    stmt = select(MemoryRecord).where(MemoryRecord.organization_id == user.organization_id)
    if memory_type:
        stmt = stmt.where(MemoryRecord.memory_type == memory_type)
    if service:
        stmt = stmt.where(MemoryRecord.service == service)
    if team:
        stmt = stmt.where(MemoryRecord.team == team)
    rows = db.scalars(stmt.order_by(MemoryRecord.created_at.desc()).limit(limit)).all()
    if q:
        ql = q.lower()
        rows = [r for r in rows if ql in r.title.lower() or ql in r.content.lower()]
    return [_to_out(r) for r in rows]


@router.get("/{memory_id}", response_model=MemoryOut)
def get_memory(
    memory_id: str,
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> MemoryOut:
    m = db.get(MemoryRecord, memory_id)
    if not m or m.organization_id != user.organization_id:
        raise HTTPException(status_code=404, detail="Memory not found")
    return _to_out(m)


@router.post("", response_model=MemoryOut)
def create_memory(
    payload: MemoryCreate,
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> MemoryOut:
    if payload.verification_status not in {"verified", "hypothesis", "insufficient_evidence"}:
        raise HTTPException(status_code=400, detail="Invalid verification_status")
    content_hash = hashlib.sha256(payload.content.encode("utf-8")).hexdigest()
    existing = db.scalar(
        select(MemoryRecord).where(
            MemoryRecord.organization_id == user.organization_id,
            MemoryRecord.content_hash == content_hash,
        )
    )
    if existing:
        raise HTTPException(status_code=409, detail="Duplicate memory content for this organization")

    memory = MemoryRecord(
        organization_id=user.organization_id,
        content_hash=content_hash,
        title=payload.title,
        content=payload.content,
        memory_type=payload.memory_type,
        service=payload.service,
        team=payload.team,
        root_cause=payload.root_cause,
        severity=payload.severity,
        verification_status=payload.verification_status,
        source_ref=payload.source_ref,
        tags_json=json.dumps(payload.tags),
        created_by=user.id,
        retained_in_hindsight=False,
    )
    db.add(memory)
    db.flush()

    if payload.retain_to_hindsight:
        hs = get_hindsight_service()
        if not hs.is_configured():
            db.add(
                AuditEvent(
                    organization_id=user.organization_id,
                    actor_user_id=user.id,
                    action="retain_skipped_unconfigured",
                    entity_type="memory_record",
                    entity_id=memory.id,
                    detail="Hindsight not configured; local provenance stored only.",
                )
            )
        else:
            try:
                hs.retain(
                    content=payload.content,
                    context=f"{payload.memory_type} | verified={payload.verification_status}",
                    document_id=payload.source_ref or memory.id,
                    metadata={
                        "source": "synapse_api",
                        "memory_type": payload.memory_type,
                        "service": payload.service,
                        "team": payload.team,
                        "verification_status": payload.verification_status,
                    },
                    retain_async=False,
                )
                memory.retained_in_hindsight = True
                memory.hindsight_document_id = payload.source_ref or memory.id
            except Exception as exc:  # noqa: BLE001
                db.add(
                    AuditEvent(
                        organization_id=user.organization_id,
                        actor_user_id=user.id,
                        action="retain_failed",
                        entity_type="memory_record",
                        entity_id=memory.id,
                        detail=str(exc),
                    )
                )

    db.add(
        AuditEvent(
            organization_id=user.organization_id,
            actor_user_id=user.id,
            action="memory_created",
            entity_type="memory_record",
            entity_id=memory.id,
            detail=payload.title,
        )
    )
    db.commit()
    db.refresh(memory)
    return _to_out(memory)


@router.post("/recall")
def recall_memories(
    user: Annotated[User, Depends(get_current_user)],
    body: dict[str, Any],
) -> dict[str, Any]:
    query = body.get("query") or ""
    if not query:
        raise HTTPException(status_code=400, detail="query required")
    hs = get_hindsight_service()
    status = hs.status()
    if not status.connected:
        return {
            "query": query,
            "results": [],
            "hindsight": status.__dict__,
            "error": status.last_error or status.message,
        }
    result = hs.recall(query)
    return {
        "query": query,
        "results": [
            {
                "text": h.text,
                "type": h.memory_type,
                "id": h.memory_id,
                "chunk_id": h.chunk_id,
            }
            for h in result.results
        ],
        "hindsight": status.__dict__,
    }
