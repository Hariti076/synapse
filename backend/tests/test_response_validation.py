from app.services.response_validation import (
    insufficient_evidence_fallback,
    needs_retry,
    validate_assessment_payload,
)


def test_valid_risk_level_preserved():
    payload, errors = validate_assessment_payload(
        {
            "summary": "Pool exhaustion risk",
            "risk_level": "high",
            "risks": [
                {
                    "title": "Pool exhaustion",
                    "severity": "high",
                    "rationale": "Prior incident",
                    "claim_type": "fact",
                    "evidence_ids": ["E1"],
                }
            ],
            "evidence": [{"evidence_id": "E1", "claim": "prior outage", "claim_type": "fact"}],
        }
    )
    assert payload["risk_level"] == "high"
    assert payload["validation"]["fabricated_risk"] is False
    assert "invalid_or_missing_risk_level" not in errors


def test_invalid_risk_level_becomes_unknown_not_fabricated():
    payload, errors = validate_assessment_payload(
        {"summary": "unclear", "risk_level": "catastrophic", "risks": [], "evidence": []}
    )
    assert payload["risk_level"] == "unknown"
    assert "invalid_or_missing_risk_level" in errors
    assert payload["validation"]["fabricated_risk"] is False


def test_concrete_risk_without_support_demoted():
    payload, errors = validate_assessment_payload(
        {"summary": "guess", "risk_level": "critical", "risks": [], "evidence": []}
    )
    assert payload["risk_level"] == "unknown"
    assert "risk_level_without_support" in errors
    assert payload["risks"][0]["claim_type"] == "insufficient_evidence"


def test_derive_from_findings_when_level_missing():
    payload, errors = validate_assessment_payload(
        {
            "summary": "derived",
            "risks": [
                {
                    "title": "x",
                    "severity": "medium",
                    "rationale": "y",
                    "claim_type": "fact",
                    "evidence_ids": ["a"],
                }
            ],
            "evidence": [{"evidence_id": "a", "claim": "c", "claim_type": "fact"}],
        }
    )
    assert payload["risk_level"] == "medium"
    assert "invalid_or_missing_risk_level" in errors


def test_fallback_never_fabricates():
    fb = insufficient_evidence_fallback(detail="no data")
    assert fb["risk_level"] == "unknown"
    assert fb["validation"]["fabricated_risk"] is False
    assert needs_retry(["empty_payload"]) is True
