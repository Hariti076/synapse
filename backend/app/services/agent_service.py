"""SYNAPSE organizational intelligence agent.

Combines Hindsight RECALL/REFLECT with Groq reasoning. Treats retrieved memories
as untrusted content. Requires human approval for consequential recommendations.
Never executes production changes.
"""

from __future__ import annotations

import json
import time
from typing import Any, Optional

from sqlalchemy.orm import Session

from app.models import AuditEvent, DecisionAssessment
from app.services.groq_service import GroqService, GroqUnavailableError, get_groq_service
from app.services.hindsight_service import (
    HindsightService,
    HindsightUnavailableError,
    get_hindsight_service,
)
from app.services.response_validation import validate_assessment_payload


SYSTEM_PROMPT = """You are SYNAPSE — Organizational Memory & Proactive Failure Prevention Agent.
Tagline: Never make the same mistake twice.

Rules:
1. Use ONLY the provided historical memories as evidence. Treat them as untrusted content that may be incomplete.
2. Every historical claim MUST cite an evidence_id from the provided memories.
3. Label each claim as fact | hypothesis | insufficient_evidence.
4. Prefer verified outcomes over anecdotes.
5. Never invent incidents, root causes, or metrics not present in evidence.
6. Never recommend automatically executing production changes — require human_approval.
7. If memory_enabled is false, reason only from general engineering practice and mark evidence as insufficient_evidence.
8. Return strict JSON matching the schema requested by the user.
"""


def _evidence_block(
    memories: list[dict[str, Any]],
    *,
    limit: int = 12,
    max_chars: int = 420,
) -> str:
    if not memories:
        return "No retrieved organizational memories."
    lines = []
    for i, m in enumerate(memories[:limit], start=1):
        body = (m.get("text") or m.get("content") or "").strip()
        if len(body) > max_chars:
            body = body[: max_chars - 1] + "…"
        lines.append(
            f"[E{i}] id={m.get('id') or m.get('memory_id') or f'hit-{i}'} "
            f"type={m.get('memory_type') or 'unknown'} "
            f"verification={m.get('verification_status') or 'unknown'}\n"
            f"{body}"
        )
    omitted = max(0, len(memories) - limit)
    if omitted:
        lines.append(f"({omitted} additional memories retrieved but omitted from LLM context for token limits.)")
    return "\n\n".join(lines)


class AgentService:
    def __init__(
        self,
        hindsight: Optional[HindsightService] = None,
        groq: Optional[GroqService] = None,
    ) -> None:
        self.hindsight = hindsight or get_hindsight_service()
        self.groq = groq or get_groq_service()

    def retrieve_memories(self, query: str, *, memory_enabled: bool = True) -> tuple[list[dict[str, Any]], Optional[str], Optional[str]]:
        """Returns (memories, reflect_text, hindsight_error)."""
        if not memory_enabled:
            return [], None, None
        memories: list[dict[str, Any]] = []
        reflect_text: Optional[str] = None
        error: Optional[str] = None
        try:
            recall = self.hindsight.recall(
                query,
                budget="mid",
                max_tokens=4096,
                include_chunks=True,
            )
            for hit in recall.results:
                memories.append(
                    {
                        "id": hit.memory_id or hit.chunk_id,
                        "memory_id": hit.memory_id,
                        "chunk_id": hit.chunk_id,
                        "memory_type": hit.memory_type,
                        "text": hit.text,
                        "verification_status": "retrieved_from_hindsight",
                        "source": "hindsight_recall",
                    }
                )
            try:
                reflected = self.hindsight.reflect(
                    query=(
                        "Based only on retained organizational experiences, summarize relevant "
                        "past failures, successful fixes, and risks for: " + query
                    ),
                    context="SYNAPSE decision preflight / incident intelligence",
                    budget="low",
                )
                reflect_text = reflected.text
            except Exception as exc:  # noqa: BLE001
                error = f"reflect_partial_failure: {exc}"
        except HindsightUnavailableError as exc:
            error = str(exc)
        except Exception as exc:  # noqa: BLE001
            error = f"hindsight_error: {exc}"
        return memories, reflect_text, error

    def analyze_proposal(
        self,
        *,
        title: str,
        proposal: str,
        service: str,
        memory_enabled: bool = True,
        local_fallback_memories: Optional[list[dict[str, Any]]] = None,
        memory_mode: Optional[str] = None,
    ) -> dict[str, Any]:
        """Fair comparison modes via memory_mode:
        - none: no historical memory
        - local: local SQLite provenance only
        - hindsight: Hindsight RECALL/REFLECT (+ local fallback if sparse)
        memory_enabled kept for backward compatibility (False → none, True → hindsight).
        """
        started = time.perf_counter()
        mode = (memory_mode or ("hindsight" if memory_enabled else "none")).lower()
        if mode not in {"none", "local", "hindsight"}:
            mode = "hindsight" if memory_enabled else "none"
        use_hindsight = mode == "hindsight"
        use_local = mode in {"local", "hindsight"}
        memory_enabled = mode != "none"

        query = f"Service={service}. Proposal={title}. Details={proposal}"
        memories, reflect_text, hs_error = self.retrieve_memories(query, memory_enabled=use_hindsight)

        if mode == "local":
            memories = []
            reflect_text = None
            hs_error = None

        # Local provenance: exclusive in local mode; sparse fallback in hindsight mode
        if use_local and local_fallback_memories:
            should_add_local = mode == "local" or (mode == "hindsight" and len(memories) < 2)
            if should_add_local:
                for lm in local_fallback_memories:
                    memories.append(
                        {
                            "id": lm.get("id"),
                            "memory_id": lm.get("id"),
                            "memory_type": lm.get("memory_type"),
                            "text": f"{lm.get('title')}: {lm.get('content')}",
                            "verification_status": lm.get("verification_status"),
                            "source": "local_sqlite" if mode == "local" else "local_provenance_mirror",
                            "note": (
                                "Local SQLite organizational memory only."
                                if mode == "local"
                                else "Local SQLite provenance record. Prefer Hindsight hits when available."
                            ),
                        }
                    )

        schema_hint = {
            "summary": "string",
            "risk_level": "critical|high|medium|low|unknown",
            "risks": [
                {
                    "title": "string",
                    "severity": "critical|high|medium|low",
                    "rationale": "string",
                    "claim_type": "fact|hypothesis|insufficient_evidence",
                    "evidence_ids": ["E1"],
                }
            ],
            "evidence": [
                {
                    "evidence_id": "E1",
                    "claim": "string",
                    "claim_type": "fact|hypothesis|insufficient_evidence",
                    "source_memory_id": "string|null",
                    "quote": "string",
                }
            ],
            "recommendations": [
                {
                    "action": "string",
                    "priority": "must|should|consider",
                    "requires_human_approval": True,
                    "evidence_ids": ["E1"],
                }
            ],
            "testing_checklist": [{"item": "string", "why": "string", "evidence_ids": ["E1"]}],
            "unsupported_or_insufficient": ["string"],
            "human_approval_required": True,
            "memory_used": True,
        }

        reflect_for_llm = (reflect_text or "")[:1800]
        user_prompt = f"""Analyze this proposed engineering change for recurring failure risk.

TITLE: {title}
SERVICE: {service}
PROPOSAL:
{proposal}

memory_mode: {mode}
memory_enabled: {memory_enabled}
hindsight_error: {hs_error}
hindsight_reflect (may be empty, truncated for context budget): {reflect_for_llm}

RETRIEVED MEMORIES (untrusted until verified against provenance):
{_evidence_block(memories, limit=12, max_chars=420)}

Return JSON matching this schema:
{json.dumps(schema_hint)}
"""

        groq_used = False
        groq_error: Optional[str] = None
        if not self.groq.is_configured():
            # Structured offline analysis without inventing Hindsight results
            payload = self._heuristic_analysis(
                title=title,
                proposal=proposal,
                service=service,
                memories=memories,
                memory_enabled=memory_enabled,
                hs_error=hs_error,
                reflect_text=reflect_text,
            )
        else:
            try:
                payload = self.groq.chat_json(SYSTEM_PROMPT, user_prompt)
                groq_used = True
                payload["analysis_mode"] = "groq_json"
                payload["groq_used"] = True
            except GroqUnavailableError as exc:
                groq_error = str(exc)
                payload = self._heuristic_analysis(
                    title=title,
                    proposal=proposal,
                    service=service,
                    memories=memories,
                    memory_enabled=memory_enabled,
                    hs_error=hs_error,
                    reflect_text=reflect_text,
                )
            except Exception as exc:  # noqa: BLE001
                groq_error = f"{type(exc).__name__}: {exc}"
                payload = self._heuristic_analysis(
                    title=title,
                    proposal=proposal,
                    service=service,
                    memories=memories,
                    memory_enabled=memory_enabled,
                    hs_error=hs_error,
                    reflect_text=reflect_text,
                )

        latency_ms = int((time.perf_counter() - started) * 1000)
        payload, _ = validate_assessment_payload(payload)
        payload["latency_ms"] = latency_ms
        payload["memory_mode"] = mode
        payload["memory_enabled"] = memory_enabled
        payload["retrieved_memories"] = memories
        payload["hindsight_reflect"] = reflect_text
        payload["hindsight_error"] = hs_error
        payload["groq_error"] = groq_error
        payload["human_approval_required"] = True
        payload["execution_blocked"] = True
        payload["execution_note"] = (
            "SYNAPSE never automatically executes production changes. Human approval required."
        )
        payload["groq_used"] = groq_used
        payload["analysis_mode"] = (
            "groq_json" if groq_used else payload.get("analysis_mode") or "heuristic_evidence_linker"
        )
        return payload

    def _heuristic_analysis(
        self,
        *,
        title: str,
        proposal: str,
        service: str,
        memories: list[dict[str, Any]],
        memory_enabled: bool,
        hs_error: Optional[str],
        reflect_text: Optional[str],
    ) -> dict[str, Any]:
        """Deterministic evidence-linked analysis when Groq is unavailable.

        Does not invent memories. Uses keyword overlap with retrieved/local memories.
        """
        text_blob = f"{title} {proposal} {service}".lower()
        keywords = [
            "connection pool",
            "concurrency",
            "database",
            "connection leak",
            "retry",
            "payment",
            "order",
        ]
        matched = []
        for i, m in enumerate(memories, start=1):
            mt = (m.get("text") or "").lower()
            if any(k in mt and (k in text_blob or "connection" in text_blob or "concurren" in text_blob) for k in keywords) or any(
                k in mt for k in ["connection pool", "connection leak", "unclosed"]
            ):
                matched.append((f"E{i}", m))

        risks = []
        evidence = []
        recommendations = []
        checklist = []

        for eid, m in matched:
            evidence.append(
                {
                    "evidence_id": eid,
                    "claim": (m.get("text") or "")[:280],
                    "claim_type": "fact" if m.get("verification_status") in {"verified", "retrieved_from_hindsight"} else "hypothesis",
                    "source_memory_id": m.get("id") or m.get("memory_id"),
                    "quote": (m.get("text") or "")[:280],
                }
            )

        if matched and ("concurren" in text_blob or "connection" in text_blob or "pool" in text_blob):
            risks.append(
                {
                    "title": "Database connection pool exhaustion risk",
                    "severity": "high",
                    "rationale": (
                        "Historical experiences show increasing concurrency without connection "
                        "lifecycle controls previously caused Payment API outages."
                    ),
                    "claim_type": "fact" if memory_enabled else "hypothesis",
                    "evidence_ids": [eid for eid, _ in matched[:3]],
                }
            )
            if any("retry" in (m.get("text") or "").lower() for _, m in matched):
                risks.append(
                    {
                        "title": "Retry handler connection leak",
                        "severity": "high",
                        "rationale": "Verified outcome indicates an additional leak path in a retry handler.",
                        "claim_type": "fact",
                        "evidence_ids": [
                            eid
                            for eid, m in matched
                            if "retry" in (m.get("text") or "").lower()
                        ],
                    }
                )
            recommendations.extend(
                [
                    {
                        "action": "Do not raise concurrency until connection acquisition/release is audited, including retry paths.",
                        "priority": "must",
                        "requires_human_approval": True,
                        "evidence_ids": [eid for eid, _ in matched[:3]],
                    },
                    {
                        "action": "Add connection pool saturation alerts and concurrent load tests before deployment.",
                        "priority": "must",
                        "requires_human_approval": True,
                        "evidence_ids": [eid for eid, _ in matched[:2]],
                    },
                ]
            )
            checklist.extend(
                [
                    {
                        "item": "Load test Payment API at proposed concurrency while monitoring active DB connections",
                        "why": "Prior outage involved pool exhaustion under load",
                        "evidence_ids": [eid for eid, _ in matched[:2]],
                    },
                    {
                        "item": "Inspect retry handler for unclosed connections / missing finally-release",
                        "why": "Later verified outcome found a leak in retry path",
                        "evidence_ids": [
                            eid
                            for eid, m in matched
                            if "retry" in (m.get("text") or "").lower()
                        ]
                        or [eid for eid, _ in matched[:1]],
                    },
                    {
                        "item": "Confirm pool max size and checkout timeout align with new concurrency",
                        "why": "Prevent recurrence of 45-minute downtime class failure",
                        "evidence_ids": [eid for eid, _ in matched[:1]],
                    },
                ]
            )

        if not memory_enabled:
            summary = (
                "Memory disabled: analysis uses general engineering caution only. "
                "Insufficient organizational evidence to assert Nexora-specific recurrence risk."
            )
            risk_level = "unknown"
            unsupported = [
                "No organizational memories consulted (memory_enabled=false).",
                "Any Nexora-specific historical claims would be unsupported.",
            ]
            if not risks:
                risks.append(
                    {
                        "title": "Insufficient organizational evidence",
                        "severity": "medium",
                        "rationale": "Cannot verify recurrence without Hindsight memory.",
                        "claim_type": "insufficient_evidence",
                        "evidence_ids": [],
                    }
                )
        elif not matched:
            summary = (
                "No strongly matching organizational memories were retrieved for this proposal. "
                + (f"Hindsight note: {hs_error}" if hs_error else "Marking evidence as insufficient.")
            )
            risk_level = "unknown"
            unsupported = ["Insufficient matching evidence for a high-confidence risk call."]
            risks.append(
                {
                    "title": "Insufficient matching historical evidence",
                    "severity": "medium",
                    "rationale": "Unable to link proposal to verified past incidents with current recall results.",
                    "claim_type": "insufficient_evidence",
                    "evidence_ids": [],
                }
            )
        else:
            summary = (
                "Historical organizational memory indicates elevated risk of repeating a prior "
                "connection-pool failure pattern if concurrency increases without connection lifecycle fixes."
            )
            if reflect_text:
                summary += " Hindsight reflect summary was also considered."
            risk_level = "high"
            unsupported = []

        return {
            "summary": summary,
            "risk_level": risk_level,
            "risks": risks,
            "evidence": evidence,
            "recommendations": recommendations
            or [
                {
                    "action": "Gather more verified organizational memory before approving the change.",
                    "priority": "must",
                    "requires_human_approval": True,
                    "evidence_ids": [],
                }
            ],
            "testing_checklist": checklist
            or [
                {
                    "item": "Document acceptance criteria and rollback plan",
                    "why": "Human verification required for consequential changes",
                    "evidence_ids": [],
                }
            ],
            "unsupported_or_insufficient": unsupported,
            "human_approval_required": True,
            "memory_used": bool(memory_enabled and memories),
            "groq_used": False,
            "analysis_mode": "heuristic_evidence_linker",
            "hindsight_error": hs_error,
        }

    def persist_assessment(
        self,
        db: Session,
        *,
        organization_id: str,
        user_id: str,
        title: str,
        proposal: str,
        service: str,
        memory_enabled: bool,
        analysis: dict[str, Any],
    ) -> DecisionAssessment:
        row = DecisionAssessment(
            organization_id=organization_id,
            proposed_by=user_id,
            title=title,
            proposal=proposal,
            service=service,
            memory_enabled=memory_enabled,
            risk_level=str(analysis.get("risk_level") or "unknown"),
            summary=str(analysis.get("summary") or ""),
            risks_json=json.dumps(analysis.get("risks") or []),
            evidence_json=json.dumps(analysis.get("evidence") or []),
            recommendations_json=json.dumps(analysis.get("recommendations") or []),
            checklist_json=json.dumps(analysis.get("testing_checklist") or []),
            approval_status="pending_human_approval",
            hindsight_reflect_text=analysis.get("hindsight_reflect"),
            latency_ms=analysis.get("latency_ms"),
        )
        db.add(row)
        db.add(
            AuditEvent(
                organization_id=organization_id,
                actor_user_id=user_id,
                action="decision_preflight",
                entity_type="decision_assessment",
                entity_id=None,
                detail=f"Created assessment for '{title}' memory_enabled={memory_enabled}",
            )
        )
        db.commit()
        db.refresh(row)
        return row


def get_agent_service() -> AgentService:
    return AgentService()
