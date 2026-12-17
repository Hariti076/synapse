"""Sync local SQLite provenance memories into Hindsight without duplicates."""

from __future__ import annotations

import logging
from typing import Any, Optional

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import AuditEvent, MemoryRecord, Organization
from app.services.hindsight_service import HindsightService, get_hindsight_service

logger = logging.getLogger(__name__)


def sync_organization_memories_to_hindsight(
    db: Session,
    organization_id: str,
    *,
    hindsight: Optional[HindsightService] = None,
    actor_user_id: Optional[str] = None,
) -> dict[str, Any]:
    """RETAIN only memories not yet marked retained_in_hindsight.

    Dedup strategy:
    - Skip rows with retained_in_hindsight=True
    - Use stable document_id = source_ref or memory.id so re-runs do not invent new docs
    - Never invent content; only push existing verified local records
    """
    hs = hindsight or get_hindsight_service()
    status = hs.status()
    if not status.connected:
        return {
            "ok": False,
            "synced": 0,
            "skipped_already_retained": 0,
            "failed": 0,
            "errors": [status.last_error or status.message],
            "hindsight": status.__dict__,
        }

    org = db.get(Organization, organization_id)
    if not org:
        return {"ok": False, "synced": 0, "errors": ["organization not found"]}

    # Prefer org-specific bank if set
    if org.hindsight_bank_id and org.hindsight_bank_id != hs.bank_id:
        # Temporarily use settings bank; org bank should match settings for Nexora demo
        logger.info(
            "Org bank_id=%s settings bank_id=%s",
            org.hindsight_bank_id,
            hs.bank_id,
        )

    try:
        hs.ensure_bank()
    except Exception as exc:  # noqa: BLE001
        logger.info("ensure_bank during sync: %s", exc)

    rows = db.scalars(
        select(MemoryRecord).where(MemoryRecord.organization_id == organization_id)
    ).all()

    synced = 0
    skipped = 0
    failed = 0
    errors: list[str] = []

    for memory in rows:
        if memory.retained_in_hindsight:
            skipped += 1
            continue
        document_id = memory.source_ref or memory.id
        try:
            hs.retain(
                content=memory.content,
                context=(
                    f"{memory.memory_type} | service={memory.service or 'n/a'} | "
                    f"verification={memory.verification_status} | title={memory.title}"
                ),
                document_id=document_id,
                metadata={
                    "source": "synapse_sqlite_sync",
                    "memory_id": memory.id,
                    "memory_type": memory.memory_type,
                    "service": memory.service,
                    "team": memory.team,
                    "verification_status": memory.verification_status,
                    "source_ref": memory.source_ref,
                    "organization_id": organization_id,
                    "content_hash": memory.content_hash,
                },
                retain_async=False,
            )
            memory.retained_in_hindsight = True
            memory.hindsight_document_id = document_id
            synced += 1
        except Exception as exc:  # noqa: BLE001
            failed += 1
            # Never log secrets; message only
            err = f"{memory.id}: {type(exc).__name__}: {exc}"
            errors.append(err)
            logger.warning("Hindsight retain failed for memory %s: %s", memory.id, type(exc).__name__)

    if synced:
        db.add(
            AuditEvent(
                organization_id=organization_id,
                actor_user_id=actor_user_id,
                action="hindsight_sync",
                entity_type="memory_records",
                entity_id=None,
                detail=f"synced={synced} skipped={skipped} failed={failed}",
            )
        )
    db.commit()

    return {
        "ok": failed == 0,
        "synced": synced,
        "skipped_already_retained": skipped,
        "failed": failed,
        "errors": errors[:20],
        "hindsight": hs.status().__dict__,
        "total_local_memories": len(rows),
    }
