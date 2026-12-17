"""Goal-driven agentic runtime with Groq function calling.

Bounded loops, tool validation, error handling, and observable mission events.
Does not fabricate tool calls — every tool invocation is real and logged.
"""

from __future__ import annotations

import json
import logging
import time
from typing import Any, Optional

from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models import AuditEvent, DecisionAssessment
from app.models.entities import (
    AgentMission,
    AgentNotification,
    MissionEvent,
    utcnow,
)
from app.services.agent_tools import TOOL_DEFINITIONS, ToolContext, execute_tool
from app.services.groq_service import GroqService, GroqUnavailableError, get_groq_service
from app.services.hindsight_service import get_hindsight_service
from app.services.response_validation import (
    insufficient_evidence_fallback,
    needs_retry,
    parse_json_object,
    validate_assessment_payload,
)

logger = logging.getLogger(__name__)

AGENT_SYSTEM = """You are SYNAPSE — a memory-first organizational investigation agent.
Tagline: Never make the same mistake twice.

You investigate missions by selecting tools independently. Do NOT follow a fixed sequence.
Prefer Hindsight RECALL/REFLECT and historical search when evidence is thin.
If evidence is insufficient, call additional retrieval tools before concluding.
Never invent incidents or metrics. Cite tool results only.
Never retain unverified assumptions — hindsight_retain requires verified=true.
Never execute or recommend automatic production changes — always request_human_approval
before any production-impacting recommendation.
When investigation is complete, respond with ONLY a JSON object (no tool calls) matching:
{
  "summary": "string",
  "risk_level": "critical|high|medium|low|unknown",
  "risks": [{"title":"","severity":"","rationale":"","claim_type":"fact|hypothesis|insufficient_evidence","evidence_ids":[]}],
  "evidence": [{"evidence_id":"","claim":"","claim_type":"","source_memory_id":null,"quote":""}],
  "recommendations": [{"action":"","priority":"","requires_human_approval":true,"evidence_ids":[]}],
  "testing_checklist": [{"item":"","why":"","evidence_ids":[]}],
  "unsupported_or_insufficient": ["string"],
  "human_approval_required": true,
  "execution_blocked": true
}
"""


def _parse_json_loose(text: str) -> dict[str, Any]:
    parsed = parse_json_object(text)
    if parsed:
        return parsed
    text = (text or "").strip()
    return {"summary": text[:2000], "raw_text": True} if text else {}


class AgentRuntime:
    def __init__(
        self,
        groq: Optional[GroqService] = None,
    ) -> None:
        self.groq = groq or get_groq_service()
        self.settings = get_settings()

    def _emit(
        self,
        db: Session,
        mission: AgentMission,
        *,
        event_type: str,
        detail: str = "",
        tool_name: Optional[str] = None,
        payload: Optional[dict[str, Any]] = None,
        success: bool = True,
        sequence: int = 0,
    ) -> MissionEvent:
        ev = MissionEvent(
            organization_id=mission.organization_id,
            mission_id=mission.id,
            sequence=sequence,
            event_type=event_type,
            tool_name=tool_name,
            detail=detail[:4000] if detail else "",
            payload_json=json.dumps(payload or {}),
            success=success,
        )
        db.add(ev)
        db.flush()
        return ev

    def run_mission(
        self,
        db: Session,
        mission: AgentMission,
        *,
        notify_user_id: Optional[str] = None,
    ) -> AgentMission:
        started = time.perf_counter()
        max_rounds = max(1, int(self.settings.synapse_agent_max_rounds))
        max_tools = max(1, int(self.settings.synapse_agent_max_tool_calls))
        seq = 0

        mission.status = "investigating"
        mission.agent_status = "planning"
        mission.updated_at = utcnow()
        seq += 1
        self._emit(
            db,
            mission,
            event_type="status",
            detail="Mission accepted. Beginning goal-driven investigation.",
            payload={"status": "investigating"},
            sequence=seq,
        )
        db.commit()

        ctx = ToolContext(
            db=db,
            organization_id=mission.organization_id,
            user_id=mission.created_by,
            mission_id=mission.id,
            memory_enabled=bool(mission.memory_enabled),
            hindsight=get_hindsight_service() if mission.memory_enabled else None,
        )

        user_prompt = (
            f"MISSION TITLE: {mission.title}\n"
            f"MISSION TYPE: {mission.mission_type}\n"
            f"SERVICE: {mission.service or 'unspecified'}\n"
            f"MEMORY_ENABLED: {mission.memory_enabled}\n"
            f"TRIGGER: {mission.trigger_source}\n\n"
            f"GOAL:\n{mission.mission}\n\n"
            "Investigate using tools as needed. When done, return the final JSON assessment."
        )

        messages: list[dict[str, Any]] = [
            {"role": "system", "content": AGENT_SYSTEM},
            {"role": "user", "content": user_prompt},
        ]

        tools_selected: list[str] = []
        tool_calls_total = 0
        rounds = 0
        final_payload: dict[str, Any] = {}
        last_error: Optional[str] = None

        try:
            if not self.groq.is_configured():
                raise GroqUnavailableError("GROQ_API_KEY not configured")

            while rounds < max_rounds and tool_calls_total < max_tools:
                rounds += 1
                mission.agent_status = f"round_{rounds}"
                mission.round_count = rounds
                seq += 1
                self._emit(
                    db,
                    mission,
                    event_type="status",
                    detail=f"Agent round {rounds}/{max_rounds} (tools used {tool_calls_total}/{max_tools})",
                    payload={"round": rounds, "tool_calls": tool_calls_total},
                    sequence=seq,
                )
                db.commit()

                try:
                    assistant_msg = self.groq.chat_with_tools(
                        messages,
                        TOOL_DEFINITIONS,
                        temperature=0.2,
                        max_tokens=2048,
                        tool_choice="auto",
                    )
                except Exception as exc:  # noqa: BLE001
                    last_error = str(exc)
                    seq += 1
                    self._emit(
                        db,
                        mission,
                        event_type="error",
                        detail=f"Groq call failed: {exc}",
                        success=False,
                        sequence=seq,
                    )
                    db.commit()
                    break

                tool_calls = getattr(assistant_msg, "tool_calls", None) or []
                content = getattr(assistant_msg, "content", None) or ""

                # Append assistant message in OpenAI format
                assistant_dict: dict[str, Any] = {"role": "assistant", "content": content or None}
                if tool_calls:
                    assistant_dict["tool_calls"] = [
                        {
                            "id": tc.id,
                            "type": "function",
                            "function": {
                                "name": tc.function.name,
                                "arguments": tc.function.arguments or "{}",
                            },
                        }
                        for tc in tool_calls
                    ]
                messages.append(assistant_dict)

                if not tool_calls:
                    final_payload = self._validate_final_assessment(
                        db,
                        mission,
                        messages=messages,
                        raw_content=content,
                        sequence_start=seq,
                    )
                    seq = int(final_payload.pop("_seq", seq))
                    db.commit()
                    break

                mission.agent_status = "tool_execution"
                for tc in tool_calls:
                    if tool_calls_total >= max_tools:
                        seq += 1
                        self._emit(
                            db,
                            mission,
                            event_type="status",
                            detail="Tool call budget exhausted; forcing wrap-up.",
                            success=False,
                            sequence=seq,
                        )
                        break

                    name = tc.function.name
                    raw_args = tc.function.arguments or "{}"
                    try:
                        args = json.loads(raw_args) if isinstance(raw_args, str) else dict(raw_args)
                    except json.JSONDecodeError:
                        args = {}
                        result = {"ok": False, "error": f"Invalid tool arguments JSON: {raw_args[:200]}"}
                    else:
                        tools_selected.append(name)
                        tool_calls_total += 1
                        mission.tool_call_count = tool_calls_total
                        seq += 1
                        self._emit(
                            db,
                            mission,
                            event_type="tool_call",
                            tool_name=name,
                            detail=f"Invoking {name}",
                            payload={"arguments": args},
                            sequence=seq,
                        )
                        db.commit()
                        result = execute_tool(name, args, ctx)

                    seq += 1
                    self._emit(
                        db,
                        mission,
                        event_type="tool_result",
                        tool_name=name,
                        detail=f"{name} → ok={result.get('ok')}",
                        payload={"result_preview": json.dumps(result)[:2500]},
                        success=bool(result.get("ok", True)),
                        sequence=seq,
                    )

                    # Log memory hits distinctly when present
                    for mem in result.get("memories") or []:
                        seq += 1
                        self._emit(
                            db,
                            mission,
                            event_type="memory_hit",
                            tool_name=name,
                            detail=(mem.get("text") or "")[:500],
                            payload={"memory_id": mem.get("id") or mem.get("memory_id")},
                            sequence=seq,
                        )
                    for risk in result.get("risks") or []:
                        seq += 1
                        self._emit(
                            db,
                            mission,
                            event_type="risk",
                            tool_name=name,
                            detail=risk.get("title") or "",
                            payload=risk,
                            sequence=seq,
                        )
                    if name == "request_human_approval":
                        seq += 1
                        self._emit(
                            db,
                            mission,
                            event_type="approval",
                            tool_name=name,
                            detail="Human approval requested; production execution blocked.",
                            payload=result,
                            sequence=seq,
                        )
                        mission.approval_status = "pending_human_approval"
                        mission.status = "awaiting_approval"

                    messages.append(
                        {
                            "role": "tool",
                            "tool_call_id": tc.id,
                            "content": json.dumps(result)[:6000],
                        }
                    )
                    db.commit()

                # If budget exhausted mid-tools, ask for final answer next loop or break
                if tool_calls_total >= max_tools:
                    messages.append(
                        {
                            "role": "user",
                            "content": (
                                "Tool budget reached. Using ONLY evidence gathered so far, "
                                "return the final JSON assessment now. Do not call more tools."
                            ),
                        }
                    )
                    try:
                        wrap = self.groq.chat(
                            messages
                            + [
                                {
                                    "role": "system",
                                    "content": "Return ONLY the final JSON object. No tool calls.",
                                }
                            ],
                            temperature=0.1,
                            max_tokens=2048,
                            json_mode=True,
                        )
                        final_payload = self._validate_final_assessment(
                            db,
                            mission,
                            messages=messages,
                            raw_content=wrap,
                            sequence_start=seq,
                        )
                        seq = int(final_payload.pop("_seq", seq))
                    except Exception as exc:  # noqa: BLE001
                        last_error = str(exc)
                    break

            else:
                # Loop ended without break — force synthesis
                if not final_payload:
                    messages.append(
                        {
                            "role": "user",
                            "content": "Round limit reached. Return the final JSON assessment now.",
                        }
                    )
                    try:
                        wrap = self.groq.chat(
                            messages,
                            temperature=0.1,
                            max_tokens=2048,
                            json_mode=True,
                        )
                        final_payload = self._validate_final_assessment(
                            db,
                            mission,
                            messages=messages,
                            raw_content=wrap,
                            sequence_start=seq,
                        )
                        seq = int(final_payload.pop("_seq", seq))
                    except Exception as exc:  # noqa: BLE001
                        last_error = str(exc)

        except GroqUnavailableError as exc:
            last_error = str(exc)
            # Deterministic fallback using tools directly (still real tool execution)
            seq += 1
            self._emit(
                db,
                mission,
                event_type="status",
                detail=f"Groq unavailable ({exc}); running bounded deterministic tool path.",
                success=False,
                sequence=seq,
            )
            final_payload = self._deterministic_fallback(ctx, mission, tools_selected)
            tool_calls_total = len(tools_selected)

        except Exception as exc:  # noqa: BLE001
            last_error = str(exc)
            logger.exception("Mission %s failed", mission.id)
            seq += 1
            self._emit(
                db,
                mission,
                event_type="error",
                detail=str(exc),
                success=False,
                sequence=seq,
            )

        latency_ms = int((time.perf_counter() - started) * 1000)
        return self._finalize(
            db,
            mission,
            ctx=ctx,
            final_payload=final_payload,
            tools_selected=tools_selected,
            tool_calls_total=tool_calls_total,
            rounds=rounds,
            latency_ms=latency_ms,
            last_error=last_error,
            notify_user_id=notify_user_id,
            seq=seq,
        )

    def _validate_final_assessment(
        self,
        db: Session,
        mission: AgentMission,
        *,
        messages: list[dict[str, Any]],
        raw_content: str,
        sequence_start: int,
        max_retries: int = 2,
    ) -> dict[str, Any]:
        """Strict JSON validation with bounded retries; never fabricate risk_level."""
        seq = sequence_start
        candidate = _parse_json_loose(raw_content)
        normalized, errors = validate_assessment_payload(candidate)
        attempt = 0
        while needs_retry(errors) and attempt < max_retries and self.groq.is_configured():
            attempt += 1
            seq += 1
            self._emit(
                db,
                mission,
                event_type="status",
                detail=f"Assessment validation retry {attempt}/{max_retries}: {errors}",
                payload={"errors": errors},
                success=False,
                sequence=seq,
            )
            db.commit()
            repair_messages = messages + [
                {"role": "assistant", "content": raw_content or json.dumps(candidate)},
                {
                    "role": "user",
                    "content": (
                        "Your previous JSON failed validation: "
                        f"{errors}. Return ONLY a valid assessment JSON. "
                        "risk_level MUST be one of critical|high|medium|low|unknown. "
                        "If evidence is insufficient, set risk_level to unknown and "
                        "claim_type insufficient_evidence. Do NOT invent incidents or risk levels."
                    ),
                },
            ]
            try:
                raw_content = self.groq.chat(
                    repair_messages,
                    temperature=0.0,
                    max_tokens=2048,
                    json_mode=True,
                )
                candidate = _parse_json_loose(raw_content)
                normalized, errors = validate_assessment_payload(candidate)
            except Exception as exc:  # noqa: BLE001
                errors = [f"retry_failed:{exc}"]
                break

        if needs_retry(errors) and not normalized.get("risk_level"):
            normalized = insufficient_evidence_fallback(
                detail=f"Structured assessment validation failed after retries: {errors}"
            )
        elif "empty_payload" in errors:
            normalized = insufficient_evidence_fallback(
                detail="Model returned no structured assessment; risk_level left unknown."
            )

        # Final hard normalize — guarantees valid enum, never fabricates severity
        normalized, final_errors = validate_assessment_payload(normalized)
        seq += 1
        self._emit(
            db,
            mission,
            event_type="recommendation",
            detail=(
                f"Validated assessment risk_level={normalized.get('risk_level')} "
                f"(errors={final_errors or errors or []})"
            ),
            payload={
                "risk_level": normalized.get("risk_level"),
                "validation": normalized.get("validation"),
                "preview": (normalized.get("summary") or "")[:1200],
            },
            sequence=seq,
        )
        normalized["_seq"] = seq
        return normalized

    def _deterministic_fallback(
        self,
        ctx: ToolContext,
        mission: AgentMission,
        tools_selected: list[str],
    ) -> dict[str, Any]:
        """When Groq is down, still run real retrieval tools (not fake analytics)."""
        query = f"{mission.service or ''} {mission.title} {mission.mission}"
        r1: dict[str, Any] = {"ok": True}
        if mission.memory_enabled:
            r1 = execute_tool("hindsight_recall", {"query": query, "budget": "mid"}, ctx)
            tools_selected.append("hindsight_recall")
            execute_tool(
                "hindsight_reflect",
                {"query": query, "context": "fallback investigation", "budget": "low"},
                ctx,
            )
            tools_selected.append("hindsight_reflect")
        execute_tool(
            "search_historical_incidents",
            {"query": mission.mission[:200], "service": mission.service},
            ctx,
        )
        tools_selected.append("search_historical_incidents")
        execute_tool(
            "retrieve_deployment_failures",
            {"service": mission.service or "Payment API", "query": query},
            ctx,
        )
        tools_selected.append("retrieve_deployment_failures")
        analysis = execute_tool(
            "analyze_proposed_changes",
            {
                "title": mission.title,
                "proposal": mission.mission,
                "service": mission.service or "unknown",
            },
            ctx,
        )
        tools_selected.append("analyze_proposed_changes")
        checklist = execute_tool(
            "generate_preventive_checklist",
            {"service": mission.service or "unknown", "proposal": mission.mission},
            ctx,
        )
        tools_selected.append("generate_preventive_checklist")
        approval = execute_tool(
            "request_human_approval",
            {
                "reason": "Production impact requires human verification",
                "recommended_action": "Review agent findings before any deploy",
                "risk_level": (analysis.get("risks") or [{}])[0].get("severity", "unknown"),
            },
            ctx,
        )
        tools_selected.append("request_human_approval")
        return {
            "summary": analysis.get("note") or "Deterministic tool investigation complete (Groq unavailable).",
            "risk_level": (analysis.get("risks") or [{}])[0].get("severity", "unknown"),
            "risks": analysis.get("risks") or ctx.risks,
            "evidence": [
                {
                    "evidence_id": m.get("id"),
                    "claim": (m.get("text") or m.get("content") or "")[:300],
                    "claim_type": "fact" if m.get("verification_status") == "verified" else "hypothesis",
                    "source_memory_id": m.get("id"),
                    "quote": (m.get("text") or "")[:200],
                }
                for m in ctx.recalled_memories[:8]
            ],
            "recommendations": [
                {
                    "action": approval.get("recommended_action") or "Await human approval",
                    "priority": "high",
                    "requires_human_approval": True,
                    "evidence_ids": [m.get("id") for m in ctx.recalled_memories[:3] if m.get("id")],
                }
            ],
            "testing_checklist": checklist.get("testing_checklist") or ctx.checklist,
            "unsupported_or_insufficient": (
                ["Insufficient Hindsight evidence"] if not ctx.recalled_memories else []
            ),
            "human_approval_required": True,
            "execution_blocked": True,
            "analysis_mode": "deterministic_tools_fallback",
            "groq_used": False,
            "hindsight_error": None if r1.get("ok") else r1.get("error"),
        }

    def _finalize(
        self,
        db: Session,
        mission: AgentMission,
        *,
        ctx: ToolContext,
        final_payload: dict[str, Any],
        tools_selected: list[str],
        tool_calls_total: int,
        rounds: int,
        latency_ms: int,
        last_error: Optional[str],
        notify_user_id: Optional[str],
        seq: int,
    ) -> AgentMission:
        if not final_payload:
            final_payload = insufficient_evidence_fallback(
                detail=last_error or "Investigation incomplete"
            )

        # Merge tool-accumulated state if model omitted fields
        if not final_payload.get("risks") and ctx.risks:
            final_payload["risks"] = ctx.risks
        if not final_payload.get("testing_checklist") and ctx.checklist:
            final_payload["testing_checklist"] = ctx.checklist
        if not final_payload.get("evidence") and ctx.recalled_memories:
            final_payload["evidence"] = [
                {
                    "evidence_id": m.get("id"),
                    "claim": (m.get("text") or m.get("content") or "")[:300],
                    "claim_type": "hypothesis",
                    "source_memory_id": m.get("id"),
                }
                for m in ctx.recalled_memories[:10]
            ]
        if ctx.recalled_memories and not final_payload.get("retrieved_memories"):
            final_payload["retrieved_memories"] = ctx.recalled_memories[:30]

        final_payload, _val_errors = validate_assessment_payload(final_payload)
        final_payload.setdefault("human_approval_required", True)
        final_payload.setdefault("execution_blocked", True)
        final_payload["tools_selected"] = list(dict.fromkeys(tools_selected))
        final_payload["tool_call_count"] = tool_calls_total
        final_payload["round_count"] = rounds
        final_payload["retrieved_memories"] = ctx.recalled_memories[:30]
        final_payload["latency_ms"] = latency_ms
        final_payload["memory_enabled"] = mission.memory_enabled
        final_payload["memory_used"] = bool(ctx.recalled_memories) and mission.memory_enabled
        if "groq_used" not in final_payload:
            final_payload["groq_used"] = last_error is None or "Groq" not in (last_error or "")

        # Persist assessment for compatibility with existing preflight/approval flows
        assessment = DecisionAssessment(
            organization_id=mission.organization_id,
            proposed_by=mission.created_by or "agent",
            title=mission.title,
            proposal=mission.mission,
            service=mission.service or "unknown",
            memory_enabled=mission.memory_enabled,
            risk_level=str(final_payload.get("risk_level") or "unknown"),
            summary=str(final_payload.get("summary") or ""),
            risks_json=json.dumps(final_payload.get("risks") or []),
            evidence_json=json.dumps(final_payload.get("evidence") or []),
            recommendations_json=json.dumps(final_payload.get("recommendations") or []),
            checklist_json=json.dumps(final_payload.get("testing_checklist") or []),
            approval_status="pending_human_approval",
            latency_ms=latency_ms,
        )
        db.add(assessment)
        db.flush()

        mission.assessment_id = assessment.id
        mission.risk_level = assessment.risk_level
        mission.summary = assessment.summary
        mission.recommendation_json = json.dumps(final_payload.get("recommendations") or [])
        mission.evidence_json = json.dumps(final_payload.get("evidence") or [])
        mission.risks_json = json.dumps(final_payload.get("risks") or [])
        mission.tools_selected_json = json.dumps(list(dict.fromkeys(tools_selected)))
        mission.memories_json = json.dumps(ctx.recalled_memories[:30])
        mission.approval_status = "pending_human_approval"
        mission.tool_call_count = tool_calls_total
        mission.round_count = rounds
        mission.latency_ms = latency_ms
        mission.error_message = last_error
        mission.updated_at = utcnow()
        mission.completed_at = utcnow()
        if mission.status != "awaiting_approval":
            mission.status = "failed" if last_error and not final_payload.get("risks") else "completed"
        if ctx.approval_requested:
            mission.status = "awaiting_approval"
        mission.agent_status = "idle"

        seq += 1
        self._emit(
            db,
            mission,
            event_type="status",
            detail=f"Mission {mission.status}. tools={tool_calls_total} rounds={rounds} latency_ms={latency_ms}",
            payload={
                "status": mission.status,
                "risk_level": mission.risk_level,
                "assessment_id": assessment.id,
            },
            sequence=seq,
            success=mission.status != "failed",
        )

        uid = notify_user_id or mission.created_by
        db.add(
            AgentNotification(
                organization_id=mission.organization_id,
                user_id=uid,
                mission_id=mission.id,
                title=f"Mission {mission.status}: {mission.title}",
                body=mission.summary[:1000] or "Investigation finished.",
                severity=mission.risk_level or "info",
            )
        )
        db.add(
            AuditEvent(
                organization_id=mission.organization_id,
                actor_user_id=mission.created_by,
                action="agent_mission_completed",
                entity_type="agent_mission",
                entity_id=mission.id,
                detail=json.dumps(
                    {
                        "status": mission.status,
                        "tools": list(dict.fromkeys(tools_selected)),
                        "assessment_id": assessment.id,
                    }
                ),
            )
        )
        db.commit()
        db.refresh(mission)
        return mission


_runtime_singleton: Optional[AgentRuntime] = None


def get_agent_runtime() -> AgentRuntime:
    global _runtime_singleton
    if _runtime_singleton is None:
        _runtime_singleton = AgentRuntime()
    return _runtime_singleton
