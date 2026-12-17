"""Strict structured validation for agent assessment payloads.

Never fabricates a risk level. Invalid or unsupported model output falls back to
`unknown` with explicit insufficient-evidence labeling after bounded retries
(handled by callers).
"""

from __future__ import annotations

import json
import re
from typing import Any, Optional

VALID_RISK_LEVELS = frozenset({"critical", "high", "medium", "low", "unknown"})
VALID_CLAIM_TYPES = frozenset({"fact", "hypothesis", "insufficient_evidence"})


def parse_json_object(text: str) -> dict[str, Any]:
    text = (text or "").strip()
    if not text:
        return {}
    try:
        data = json.loads(text)
        return data if isinstance(data, dict) else {}
    except json.JSONDecodeError:
        match = re.search(r"\{[\s\S]*\}", text)
        if not match:
            return {}
        try:
            data = json.loads(match.group(0))
            return data if isinstance(data, dict) else {}
        except json.JSONDecodeError:
            return {}


def _norm_risk(value: Any) -> Optional[str]:
    if value is None:
        return None
    s = str(value).strip().lower()
    if s in VALID_RISK_LEVELS:
        return s
    # Common near-misses only when explicitly named — still not fabrication
    aliases = {
        "crit": "critical",
        "severe": "critical",
        "med": "medium",
        "moderate": "medium",
        "warn": "medium",
        "info": "low",
        "none": "unknown",
        "n/a": "unknown",
        "na": "unknown",
    }
    return aliases.get(s)


def _risk_from_findings(risks: list[dict[str, Any]]) -> Optional[str]:
    """Derive risk_level only from validated finding severities — never invent."""
    order = {"critical": 4, "high": 3, "medium": 2, "low": 1, "unknown": 0}
    best = None
    best_score = -1
    for r in risks:
        if not isinstance(r, dict):
            continue
        sev = _norm_risk(r.get("severity"))
        claim = str(r.get("claim_type") or "").lower()
        # Do not escalate from insufficient_evidence-only findings
        if claim == "insufficient_evidence" and not r.get("evidence_ids"):
            continue
        if sev and sev != "unknown" and order[sev] > best_score:
            best = sev
            best_score = order[sev]
    return best


def insufficient_evidence_fallback(
    *,
    summary: str = "Insufficient structured evidence to assign a risk level.",
    detail: Optional[str] = None,
) -> dict[str, Any]:
    note = detail or summary
    return {
        "summary": note,
        "risk_level": "unknown",
        "risks": [
            {
                "title": "Insufficient evidence for risk classification",
                "severity": "unknown",
                "rationale": note,
                "claim_type": "insufficient_evidence",
                "evidence_ids": [],
            }
        ],
        "evidence": [],
        "recommendations": [
            {
                "action": "Gather additional organizational evidence before production changes",
                "priority": "must",
                "requires_human_approval": True,
                "evidence_ids": [],
            }
        ],
        "testing_checklist": [],
        "unsupported_or_insufficient": [note],
        "human_approval_required": True,
        "execution_blocked": True,
        "validation": {
            "status": "insufficient_evidence_fallback",
            "fabricated_risk": False,
        },
    }


def validate_assessment_payload(
    payload: dict[str, Any] | None,
    *,
    allow_derive_from_risks: bool = True,
) -> tuple[dict[str, Any], list[str]]:
    """Validate and normalize an assessment dict.

    Returns (normalized_payload, errors). On hard failure, caller should retry
    or apply insufficient_evidence_fallback — this function never invents
    critical/high/medium/low without a valid source field or finding.
    """
    errors: list[str] = []
    if not isinstance(payload, dict) or not payload:
        return insufficient_evidence_fallback(detail="Empty or non-object model response"), [
            "empty_payload"
        ]

    data = dict(payload)

    # Unwrap nested JSON accidentally placed in summary
    summary = data.get("summary")
    if isinstance(summary, str) and summary.strip().startswith("{") and "risk_level" in summary:
        nested = parse_json_object(summary)
        if nested:
            data = {**data, **nested}

    # Normalize risks list
    risks_raw = data.get("risks") or []
    if not isinstance(risks_raw, list):
        risks_raw = []
        errors.append("risks_not_list")
    risks: list[dict[str, Any]] = []
    for item in risks_raw:
        if not isinstance(item, dict):
            continue
        sev = _norm_risk(item.get("severity")) or "unknown"
        claim = str(item.get("claim_type") or "hypothesis").lower()
        if claim not in VALID_CLAIM_TYPES:
            claim = "hypothesis"
        risks.append(
            {
                "title": str(item.get("title") or "Risk finding")[:300],
                "severity": sev,
                "rationale": str(item.get("rationale") or "")[:2000],
                "claim_type": claim,
                "evidence_ids": item.get("evidence_ids")
                if isinstance(item.get("evidence_ids"), list)
                else [],
            }
        )

    risk_level = _norm_risk(data.get("risk_level"))
    if risk_level is None:
        errors.append("invalid_or_missing_risk_level")
        if allow_derive_from_risks:
            derived = _risk_from_findings(risks)
            if derived:
                risk_level = derived
            else:
                risk_level = "unknown"
        else:
            risk_level = "unknown"

    # If model claimed a concrete level but provided no findings/evidence, demote
    evidence = data.get("evidence") if isinstance(data.get("evidence"), list) else []
    memories = data.get("retrieved_memories") if isinstance(data.get("retrieved_memories"), list) else []
    has_support = bool(risks) or bool(evidence) or bool(memories)
    if risk_level in {"critical", "high", "medium", "low"} and not has_support:
        errors.append("risk_level_without_support")
        risk_level = "unknown"
        if not risks:
            risks = [
                {
                    "title": "Insufficient evidence for stated risk level",
                    "severity": "unknown",
                    "rationale": "Model proposed a risk level without supporting findings or evidence.",
                    "claim_type": "insufficient_evidence",
                    "evidence_ids": [],
                }
            ]

    recommendations = data.get("recommendations") if isinstance(data.get("recommendations"), list) else []
    checklist = (
        data.get("testing_checklist")
        if isinstance(data.get("testing_checklist"), list)
        else data.get("checklist")
        if isinstance(data.get("checklist"), list)
        else []
    )

    summary_text = data.get("summary")
    if not isinstance(summary_text, str) or not summary_text.strip():
        summary_text = (
            "Assessment completed with limited structure."
            if has_support
            else "Insufficient evidence to produce a confident assessment."
        )
        errors.append("missing_summary")

    out = {
        **data,
        "summary": summary_text[:4000],
        "risk_level": risk_level,
        "risks": risks,
        "evidence": evidence,
        "recommendations": recommendations,
        "testing_checklist": checklist,
        "unsupported_or_insufficient": data.get("unsupported_or_insufficient")
        if isinstance(data.get("unsupported_or_insufficient"), list)
        else ([] if has_support else ["Insufficient organizational evidence"]),
        "human_approval_required": True,
        "execution_blocked": True,
        "validation": {
            "status": "ok" if not errors else "normalized",
            "errors": errors,
            "fabricated_risk": False,
        },
    }
    return out, errors


def needs_retry(errors: list[str]) -> bool:
    retryable = {
        "empty_payload",
        "invalid_or_missing_risk_level",
        "risks_not_list",
        "missing_summary",
    }
    return any(e in retryable for e in errors)
