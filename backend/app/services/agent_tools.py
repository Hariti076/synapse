"""Typed tools exposed to the SYNAPSE agentic runtime via Groq function calling.

The model selects which tools to invoke. Tools never mutate production infrastructure.
Verified RETAIN only accepts verified=true content; unverified assumptions are rejected.
"""

from __future__ import annotations

import json
import logging
from dataclasses import dataclass, field
from typing import Any, Callable, Optional

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.models import (
    AgentNotification,
    AuditEvent,
    Incident,
    MemoryRecord,
)
from app.models.entities import utcnow
from app.services.hindsight_service import (
    HindsightService,
    HindsightUnavailableError,
    get_hindsight_service,
)
from app.services.seed import _hash_content

logger = logging.getLogger(__name__)

# OpenAI/Groq-compatible tool schemas
TOOL_DEFINITIONS: list[dict[str, Any]] = [
    {
        "type": "function",
        "function": {
            "name": "hindsight_retain",
            "description": (
                "Retain a VERIFIED organizational experience into Hindsight. "
                "Refuse unverified assumptions. Use only after human-confirmed outcomes."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "content": {"type": "string", "description": "Verified finding to retain"},
                    "context": {"type": "string", "description": "Why this matters"},
                    "verified": {
                        "type": "boolean",
                        "description": "Must be true. Unverified content is rejected.",
                    },
                    "document_id": {"type": "string"},
                    "memory_type": {
                        "type": "string",
                        "enum": ["incident", "outcome", "solution", "failure", "checklist"],
                    },
                },
                "required": ["content", "verified"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "hindsight_recall",
            "description": "Recall relevant organizational memories from Hindsight for a query.",
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {"type": "string"},
                    "budget": {"type": "string", "enum": ["low", "mid", "high"], "default": "mid"},
                    "max_tokens": {"type": "integer", "default": 4096},
                },
                "required": ["query"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "hindsight_reflect",
            "description": "Ask Hindsight to reflect on organizational experience for a question.",
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {"type": "string"},
                    "context": {"type": "string"},
                    "budget": {"type": "string", "enum": ["low", "mid", "high"], "default": "low"},
                },
                "required": ["query"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "search_historical_incidents",
            "description": "Search local org-scoped historical incidents by service/keywords.",
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {"type": "string"},
                    "service": {"type": "string"},
                    "limit": {"type": "integer", "default": 10},
                },
                "required": ["query"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "retrieve_deployment_failures",
            "description": "Retrieve previous deployment failures and related memories for a service.",
            "parameters": {
                "type": "object",
                "properties": {
                    "service": {"type": "string"},
                    "query": {"type": "string"},
                    "limit": {"type": "integer", "default": 10},
                },
                "required": ["service"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "retrieve_solutions",
            "description": "Retrieve successful and unsuccessful solutions from org memory.",
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {"type": "string"},
                    "outcome": {
                        "type": "string",
                        "enum": ["successful", "unsuccessful", "both"],
                        "default": "both",
                    },
                    "limit": {"type": "integer", "default": 10},
                },
                "required": ["query"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "analyze_proposed_changes",
            "description": (
                "Analyze a proposed change against retrieved evidence so far. "
                "Does not execute production changes."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "title": {"type": "string"},
                    "proposal": {"type": "string"},
                    "service": {"type": "string"},
                    "evidence_notes": {"type": "string"},
                },
                "required": ["title", "proposal", "service"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "generate_preventive_checklist",
            "description": "Generate a preventive testing checklist grounded in retrieved evidence.",
            "parameters": {
                "type": "object",
                "properties": {
                    "service": {"type": "string"},
                    "proposal": {"type": "string"},
                    "evidence_notes": {"type": "string"},
                },
                "required": ["service", "proposal"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "request_human_approval",
            "description": (
                "Request mandatory human approval before any production-impacting action. "
                "SYNAPSE never modifies production infrastructure."
            ),
            "parameters": {
                "type": "object",
                "properties": {
                    "reason": {"type": "string"},
                    "recommended_action": {"type": "string"},
                    "risk_level": {
                        "type": "string",
                        "enum": ["critical", "high", "medium", "low", "unknown"],
                    },
                },
                "required": ["reason", "recommended_action", "risk_level"],
            },
        },
    },
]


ALLOWED_TOOLS = {t["function"]["name"] for t in TOOL_DEFINITIONS}


@dataclass
class ToolContext:
    db: Session
    organization_id: str
    user_id: Optional[str]
    mission_id: Optional[str]
    memory_enabled: bool = True
    hindsight: Optional[HindsightService] = None
    # Accumulated state the agent can use across tools
    recalled_memories: list[dict[str, Any]] = field(default_factory=list)
    evidence: list[dict[str, Any]] = field(default_factory=list)
    risks: list[dict[str, Any]] = field(default_factory=list)
    checklist: list[dict[str, Any]] = field(default_factory=list)
    approval_requested: bool = False
    approval_payload: Optional[dict[str, Any]] = None
    analysis_notes: list[str] = field(default_factory=list)

    def hs(self) -> HindsightService:
        if self.hindsight is None:
            self.hindsight = get_hindsight_service()
        return self.hindsight


def _truncate(text: str, n: int = 600) -> str:
    text = (text or "").strip()
    return text if len(text) <= n else text[: n - 1] + "…"


def tool_hindsight_retain(ctx: ToolContext, args: dict[str, Any]) -> dict[str, Any]:
    if not args.get("verified") is True:
        return {
            "ok": False,
            "error": "REFUSED: Never retain unverified assumptions as established facts. Set verified=true only for human-confirmed outcomes.",
        }
    if not ctx.memory_enabled:
        return {"ok": False, "error": "Memory disabled for this mission; retain skipped."}
    content = (args.get("content") or "").strip()
    if not content:
        return {"ok": False, "error": "content is required"}
    try:
        result = ctx.hs().retain(
            content=content,
            context=args.get("context") or "SYNAPSE verified organizational learning",
            document_id=args.get("document_id"),
            metadata={
                "source": "synapse_agent_tool",
                "memory_type": args.get("memory_type") or "outcome",
                "verification_status": "verified",
                "mission_id": ctx.mission_id,
                "organization_id": ctx.organization_id,
            },
            retain_async=False,
        )
        # Mirror locally for provenance
        content_hash = _hash_content(content)
        existing = ctx.db.scalar(
            select(MemoryRecord).where(
                MemoryRecord.organization_id == ctx.organization_id,
                MemoryRecord.content_hash == content_hash,
            )
        )
        if not existing:
            mem = MemoryRecord(
                organization_id=ctx.organization_id,
                content_hash=content_hash,
                title=_truncate(content, 120),
                content=content,
                memory_type=args.get("memory_type") or "outcome",
                verification_status="verified",
                source_ref=f"mission:{ctx.mission_id}",
                retained_in_hindsight=True,
                hindsight_document_id=args.get("document_id"),
                tags_json=json.dumps(["agent_retain", "verified"]),
                created_by=ctx.user_id,
            )
            ctx.db.add(mem)
            ctx.db.flush()
        ctx.db.add(
            AuditEvent(
                organization_id=ctx.organization_id,
                actor_user_id=ctx.user_id,
                action="agent_hindsight_retain",
                entity_type="agent_mission",
                entity_id=ctx.mission_id,
                detail=_truncate(content, 200),
            )
        )
        return {
            "ok": True,
            "retained": True,
            "document_id": args.get("document_id"),
            "result_type": type(result).__name__,
        }
    except HindsightUnavailableError as exc:
        return {"ok": False, "error": f"Hindsight unavailable: {exc}"}
    except Exception as exc:  # noqa: BLE001
        return {"ok": False, "error": f"retain_failed: {exc}"}


def tool_hindsight_recall(ctx: ToolContext, args: dict[str, Any]) -> dict[str, Any]:
    if not ctx.memory_enabled:
        return {"ok": True, "memories": [], "note": "memory_enabled=false; recall skipped"}
    query = (args.get("query") or "").strip()
    if not query:
        return {"ok": False, "error": "query is required"}
    try:
        recall = ctx.hs().recall(
            query,
            budget=args.get("budget") or "mid",
            max_tokens=int(args.get("max_tokens") or 4096),
            include_chunks=True,
        )
        memories = []
        for hit in recall.results:
            item = {
                "id": hit.memory_id or hit.chunk_id,
                "memory_id": hit.memory_id,
                "chunk_id": hit.chunk_id,
                "memory_type": hit.memory_type,
                "text": hit.text,
                "verification_status": "retrieved_from_hindsight",
                "source": "hindsight_recall",
            }
            memories.append(item)
            ctx.recalled_memories.append(item)
        return {"ok": True, "count": len(memories), "memories": memories[:20]}
    except HindsightUnavailableError as exc:
        return {"ok": False, "error": f"Hindsight unavailable: {exc}", "memories": []}
    except Exception as exc:  # noqa: BLE001
        return {"ok": False, "error": f"recall_failed: {exc}", "memories": []}


def tool_hindsight_reflect(ctx: ToolContext, args: dict[str, Any]) -> dict[str, Any]:
    if not ctx.memory_enabled:
        return {"ok": True, "text": None, "note": "memory_enabled=false; reflect skipped"}
    query = (args.get("query") or "").strip()
    if not query:
        return {"ok": False, "error": "query is required"}
    try:
        reflected = ctx.hs().reflect(
            query=query,
            context=args.get("context") or "SYNAPSE agent investigation",
            budget=args.get("budget") or "low",
        )
        return {"ok": True, "text": reflected.text}
    except HindsightUnavailableError as exc:
        return {"ok": False, "error": f"Hindsight unavailable: {exc}"}
    except Exception as exc:  # noqa: BLE001
        return {"ok": False, "error": f"reflect_failed: {exc}"}


def tool_search_historical_incidents(ctx: ToolContext, args: dict[str, Any]) -> dict[str, Any]:
    query = (args.get("query") or "").lower()
    service = args.get("service")
    limit = min(int(args.get("limit") or 10), 25)
    stmt = select(Incident).where(Incident.organization_id == ctx.organization_id)
    if service:
        stmt = stmt.where(Incident.service == service)
    rows = ctx.db.scalars(stmt.order_by(Incident.created_at.desc()).limit(100)).all()
    hits = []
    for r in rows:
        blob = f"{r.title} {r.description} {r.root_cause or ''} {r.resolution or ''}".lower()
        if query and query not in blob and not any(tok in blob for tok in query.split() if len(tok) > 3):
            continue
        hits.append(
            {
                "id": r.id,
                "title": r.title,
                "service": r.service,
                "severity": r.severity,
                "root_cause": r.root_cause,
                "resolution": r.resolution,
                "downtime_minutes": r.downtime_minutes,
                "status": r.status,
            }
        )
        if len(hits) >= limit:
            break
    return {"ok": True, "count": len(hits), "incidents": hits}


def tool_retrieve_deployment_failures(ctx: ToolContext, args: dict[str, Any]) -> dict[str, Any]:
    service = args.get("service") or ""
    query = (args.get("query") or "deployment failure connection pool").lower()
    limit = min(int(args.get("limit") or 10), 25)
    stmt = select(MemoryRecord).where(
        MemoryRecord.organization_id == ctx.organization_id,
        or_(
            MemoryRecord.memory_type.in_(["incident", "failure", "outcome"]),
            MemoryRecord.severity.in_(["critical", "high"]),
        ),
    )
    if service:
        stmt = stmt.where(
            or_(MemoryRecord.service == service, MemoryRecord.service.is_(None))
        )
    rows = ctx.db.scalars(stmt.order_by(MemoryRecord.created_at.desc()).limit(80)).all()
    hits = []
    keywords = [t for t in query.split() if len(t) > 3] or ["fail", "deploy", "error"]
    for r in rows:
        blob = f"{r.title} {r.content} {r.root_cause or ''}".lower()
        if service and r.service and r.service != service and "connection" not in blob:
            continue
        if not any(k in blob for k in keywords) and "fail" not in blob and "outage" not in blob:
            continue
        item = {
            "id": r.id,
            "title": r.title,
            "content": _truncate(r.content, 400),
            "memory_type": r.memory_type,
            "service": r.service,
            "verification_status": r.verification_status,
            "retained_in_hindsight": r.retained_in_hindsight,
        }
        hits.append(item)
        ctx.recalled_memories.append(
            {
                **item,
                "text": f"{r.title}: {r.content}",
                "source": "local_deployment_failures",
            }
        )
        if len(hits) >= limit:
            break
    return {"ok": True, "count": len(hits), "failures": hits}


def tool_retrieve_solutions(ctx: ToolContext, args: dict[str, Any]) -> dict[str, Any]:
    query = (args.get("query") or "").lower()
    outcome = args.get("outcome") or "both"
    limit = min(int(args.get("limit") or 10), 25)
    stmt = select(MemoryRecord).where(MemoryRecord.organization_id == ctx.organization_id)
    rows = ctx.db.scalars(stmt.order_by(MemoryRecord.created_at.desc()).limit(120)).all()
    successful, unsuccessful = [], []
    for r in rows:
        blob = f"{r.title} {r.content}".lower()
        if query and not any(tok in blob for tok in query.split() if len(tok) > 3) and query not in blob:
            continue
        item = {
            "id": r.id,
            "title": r.title,
            "content": _truncate(r.content, 400),
            "memory_type": r.memory_type,
            "verification_status": r.verification_status,
            "service": r.service,
        }
        success_signals = any(
            s in blob for s in ("fixed", "resolved", "success", "mitigated", "working", "solved")
        )
        fail_signals = any(s in blob for s in ("failed", "outage", "regression", "broke", "incident"))
        if success_signals and not (fail_signals and "failed attempt" in blob):
            successful.append(item)
        elif fail_signals or r.memory_type in {"incident", "failure"}:
            unsuccessful.append(item)
        else:
            # ambiguous — include under both when requested
            if outcome == "both":
                successful.append(item)
    if outcome == "successful":
        return {"ok": True, "successful": successful[:limit], "unsuccessful": []}
    if outcome == "unsuccessful":
        return {"ok": True, "successful": [], "unsuccessful": unsuccessful[:limit]}
    return {
        "ok": True,
        "successful": successful[:limit],
        "unsuccessful": unsuccessful[:limit],
    }


def tool_analyze_proposed_changes(ctx: ToolContext, args: dict[str, Any]) -> dict[str, Any]:
    title = args.get("title") or ""
    proposal = args.get("proposal") or ""
    service = args.get("service") or ""
    evidence_notes = args.get("evidence_notes") or ""
    mem_count = len(ctx.recalled_memories)
    insufficient = mem_count < 1 and not evidence_notes
    risks = []
    proposal_l = proposal.lower()
    # Evidence-grounded heuristics — not fabricated analytics
    if any(k in proposal_l for k in ("concurrency", "connection", "pool", "worker")):
        related = [
            m
            for m in ctx.recalled_memories
            if any(
                k in (m.get("text") or m.get("content") or "").lower()
                for k in ("connection", "pool", "timeout", "concurrency")
            )
        ]
        if related:
            risks.append(
                {
                    "title": "Connection / concurrency risk pattern matches historical evidence",
                    "severity": "high",
                    "rationale": _truncate(related[0].get("text") or related[0].get("content") or "", 280),
                    "claim_type": "fact",
                    "evidence_ids": [related[0].get("id") or related[0].get("memory_id")],
                }
            )
        elif insufficient:
            risks.append(
                {
                    "title": "Insufficient organizational evidence for concurrency change",
                    "severity": "medium",
                    "rationale": "No recalled memories yet; investigate further before recommending.",
                    "claim_type": "insufficient_evidence",
                    "evidence_ids": [],
                }
            )
    if not risks:
        risks.append(
            {
                "title": "Evidence review incomplete" if insufficient else "Proposal reviewed against available evidence",
                "severity": "unknown" if insufficient else "medium",
                "rationale": evidence_notes
                or (
                    "Call additional recall/search tools if evidence is thin."
                    if insufficient
                    else f"Analyzed against {mem_count} retrieved memories."
                ),
                "claim_type": "insufficient_evidence" if insufficient else "hypothesis",
                "evidence_ids": [m.get("id") for m in ctx.recalled_memories[:3] if m.get("id")],
            }
        )
    ctx.risks.extend(risks)
    note = f"Analyzed '{title}' for {service}: {len(risks)} risk finding(s); memories={mem_count}."
    ctx.analysis_notes.append(note)
    return {
        "ok": True,
        "title": title,
        "service": service,
        "risks": risks,
        "memory_count": mem_count,
        "needs_more_evidence": insufficient,
        "execution_blocked": True,
        "human_approval_required": True,
        "note": note,
    }


def tool_generate_preventive_checklist(ctx: ToolContext, args: dict[str, Any]) -> dict[str, Any]:
    service = args.get("service") or ""
    proposal = args.get("proposal") or ""
    evidence_notes = args.get("evidence_notes") or ""
    items = [
        {
            "item": f"Load-test {service} at proposed concurrency with connection pool metrics",
            "why": "Historical connection exhaustion patterns require pool headroom validation",
            "evidence_ids": [m.get("id") for m in ctx.recalled_memories[:2] if m.get("id")],
        },
        {
            "item": "Verify retry/backoff does not amplify connection storms",
            "why": "Retry amplification is a common failure mode under pool pressure",
            "evidence_ids": [],
        },
        {
            "item": "Require human approval before production rollout",
            "why": "SYNAPSE never autonomously modifies production infrastructure",
            "evidence_ids": [],
        },
    ]
    if evidence_notes:
        items.insert(
            0,
            {
                "item": "Validate checklist items against the specific evidence notes provided",
                "why": _truncate(evidence_notes, 200),
                "evidence_ids": [],
            },
        )
    if "connection" in proposal.lower() or "concurrency" in proposal.lower():
        items.append(
            {
                "item": "Confirm max connections ≥ workers × connections_per_worker + margin",
                "why": "Prevents pool exhaustion under peak load",
                "evidence_ids": [m.get("id") for m in ctx.recalled_memories[:1] if m.get("id")],
            }
        )
    ctx.checklist.extend(items)
    return {"ok": True, "testing_checklist": items, "proposal_excerpt": _truncate(proposal, 160)}


def tool_request_human_approval(ctx: ToolContext, args: dict[str, Any]) -> dict[str, Any]:
    ctx.approval_requested = True
    ctx.approval_payload = {
        "reason": args.get("reason"),
        "recommended_action": args.get("recommended_action"),
        "risk_level": args.get("risk_level") or "unknown",
        "requested_at": utcnow().isoformat(),
        "execution_blocked": True,
    }
    notif = AgentNotification(
        organization_id=ctx.organization_id,
        user_id=ctx.user_id,
        mission_id=ctx.mission_id,
        title="Human approval required",
        body=(
            f"Risk={ctx.approval_payload['risk_level']}. "
            f"{ctx.approval_payload['reason']} → {ctx.approval_payload['recommended_action']}"
        ),
        severity=ctx.approval_payload["risk_level"],
    )
    ctx.db.add(notif)
    ctx.db.add(
        AuditEvent(
            organization_id=ctx.organization_id,
            actor_user_id=ctx.user_id,
            action="agent_request_human_approval",
            entity_type="agent_mission",
            entity_id=ctx.mission_id,
            detail=json.dumps(ctx.approval_payload),
        )
    )
    return {
        "ok": True,
        "approval_status": "pending_human_approval",
        "execution_blocked": True,
        "message": "Production changes blocked pending human approval.",
        **ctx.approval_payload,
    }


TOOL_HANDLERS: dict[str, Callable[[ToolContext, dict[str, Any]], dict[str, Any]]] = {
    "hindsight_retain": tool_hindsight_retain,
    "hindsight_recall": tool_hindsight_recall,
    "hindsight_reflect": tool_hindsight_reflect,
    "search_historical_incidents": tool_search_historical_incidents,
    "retrieve_deployment_failures": tool_retrieve_deployment_failures,
    "retrieve_solutions": tool_retrieve_solutions,
    "analyze_proposed_changes": tool_analyze_proposed_changes,
    "generate_preventive_checklist": tool_generate_preventive_checklist,
    "request_human_approval": tool_request_human_approval,
}


def execute_tool(name: str, args: dict[str, Any], ctx: ToolContext) -> dict[str, Any]:
    if name not in ALLOWED_TOOLS:
        return {"ok": False, "error": f"Unknown or disallowed tool: {name}"}
    handler = TOOL_HANDLERS[name]
    try:
        return handler(ctx, args or {})
    except Exception as exc:  # noqa: BLE001
        logger.exception("Tool %s failed", name)
        return {"ok": False, "error": f"tool_exception: {exc}"}
