"""Tests for agentic runtime tools, missions API, webhooks, and learning."""

from __future__ import annotations

import hashlib
import hmac
import json
from unittest.mock import MagicMock, patch

from app.services.agent_tools import TOOL_DEFINITIONS, ToolContext, execute_tool


def test_tool_definitions_cover_required_tools():
    names = {t["function"]["name"] for t in TOOL_DEFINITIONS}
    required = {
        "hindsight_retain",
        "hindsight_recall",
        "hindsight_reflect",
        "search_historical_incidents",
        "retrieve_deployment_failures",
        "retrieve_solutions",
        "analyze_proposed_changes",
        "generate_preventive_checklist",
        "request_human_approval",
    }
    assert required.issubset(names)


def test_retain_rejects_unverified(client):
    """Tool refuses unverified retain — uses the test client's DB session override path via app."""
    from app.db import get_db
    from app.main import app
    from app.models import Organization

    gen = app.dependency_overrides[get_db]()
    db = next(gen)
    try:
        org = db.query(Organization).first()
        assert org is not None
        ctx = ToolContext(
            db=db,
            organization_id=org.id,
            user_id=None,
            mission_id=None,
            memory_enabled=True,
        )
        result = execute_tool(
            "hindsight_retain",
            {"content": "unverified guess", "verified": False},
            ctx,
        )
        assert result["ok"] is False
        assert "REFUSED" in result["error"]
    finally:
        try:
            next(gen)
        except StopIteration:
            pass


def test_list_agent_tools(client, auth_headers):
    res = client.get("/api/missions/tools", headers=auth_headers)
    assert res.status_code == 200
    tools = res.json()["tools"]
    assert len(tools) >= 9
    assert any(t["name"] == "hindsight_recall" for t in tools)


def test_create_mission_runs_with_tool_calling(client, auth_headers):
    """Mission runtime should execute real tools chosen via mocked Groq function calls."""

    class FakeFn:
        def __init__(self, name, arguments):
            self.name = name
            self.arguments = arguments

    class FakeTC:
        def __init__(self, id_, name, arguments):
            self.id = id_
            self.function = FakeFn(name, arguments)

    class FakeMsg:
        def __init__(self, content=None, tool_calls=None):
            self.content = content
            self.tool_calls = tool_calls

    call_count = {"n": 0}

    def fake_chat_with_tools(messages, tools, **kwargs):
        call_count["n"] += 1
        if call_count["n"] == 1:
            return FakeMsg(
                content=None,
                tool_calls=[
                    FakeTC(
                        "call_1",
                        "search_historical_incidents",
                        json.dumps({"query": "connection pool", "service": "Payment API"}),
                    ),
                    FakeTC(
                        "call_2",
                        "retrieve_deployment_failures",
                        json.dumps({"service": "Payment API", "query": "concurrency"}),
                    ),
                ],
            )
        if call_count["n"] == 2:
            return FakeMsg(
                content=None,
                tool_calls=[
                    FakeTC(
                        "call_3",
                        "analyze_proposed_changes",
                        json.dumps(
                            {
                                "title": "Concurrency change",
                                "proposal": "Increase concurrency",
                                "service": "Payment API",
                            }
                        ),
                    ),
                    FakeTC(
                        "call_4",
                        "request_human_approval",
                        json.dumps(
                            {
                                "reason": "Production risk",
                                "recommended_action": "Hold deploy pending review",
                                "risk_level": "high",
                            }
                        ),
                    ),
                ],
            )
        return FakeMsg(
            content=json.dumps(
                {
                    "summary": "Evidence suggests connection risk",
                    "risk_level": "high",
                    "risks": [
                        {
                            "title": "Pool exhaustion",
                            "severity": "high",
                            "rationale": "Historical pattern",
                            "claim_type": "hypothesis",
                            "evidence_ids": [],
                        }
                    ],
                    "evidence": [],
                    "recommendations": [
                        {
                            "action": "Hold deploy",
                            "priority": "high",
                            "requires_human_approval": True,
                        }
                    ],
                    "testing_checklist": [],
                    "human_approval_required": True,
                    "execution_blocked": True,
                }
            )
        )

    from app.services.agent_runtime import AgentRuntime
    import app.services.agent_runtime as ar

    groq = MagicMock()
    groq.is_configured.return_value = True
    groq.chat_with_tools.side_effect = fake_chat_with_tools
    ar._runtime_singleton = AgentRuntime(groq=groq)

    res = client.post(
        "/api/missions",
        headers=auth_headers,
        json={
            "title": "Investigate concurrency proposal",
            "mission": (
                "Assess risk of increasing Payment API concurrency without "
                "updating connection management."
            ),
            "service": "Payment API",
            "memory_enabled": True,
            "run_immediately": True,
        },
    )

    assert res.status_code == 200, res.text
    body = res.json()
    assert body["status"] in {"completed", "awaiting_approval"}
    assert body["tool_call_count"] >= 2
    assert len(body["tools_selected"]) >= 2
    assert "search_historical_incidents" in body["tools_selected"]
    assert any(e["event_type"] == "tool_call" for e in body.get("events") or [])
    assert body["human_approval_required"] is True
    assert body["execution_blocked"] is True


def test_webhook_requires_signature(client):
    res = client.post(
        "/api/webhooks/events",
        json={
            "event_type": "deployment_proposal",
            "idempotency_key": "test-key-001234",
            "title": "Deploy X",
            "details": "details here",
            "service": "Payment API",
        },
    )
    assert res.status_code == 401


def test_demo_simulator_creates_mission(client, auth_headers):
    with patch("app.api.routes_webhooks.get_agent_runtime") as mock_rt:
        runtime = MagicMock()

        def run_mission(db, mission, notify_user_id=None):
            mission.status = "completed"
            mission.agent_status = "idle"
            mission.risk_level = "high"
            mission.summary = "Simulated investigation complete"
            mission.tools_selected_json = json.dumps(
                ["hindsight_recall", "analyze_proposed_changes", "request_human_approval"]
            )
            mission.approval_status = "pending_human_approval"
            db.commit()
            db.refresh(mission)
            return mission

        runtime.run_mission.side_effect = run_mission
        mock_rt.return_value = runtime

        res = client.post(
            "/api/webhooks/simulator",
            headers=auth_headers,
            json={"scenario": "deployment_proposal", "service": "Payment API"},
        )

    assert res.status_code == 200, res.text
    body = res.json()
    assert body["label"] == "DEMO EVENT SIMULATOR"
    assert body["mission_id"]
    assert body["execution_blocked"] is True


def test_verified_learning_rejects_unverified(client, auth_headers):
    with patch("app.api.routes_missions.get_agent_runtime") as mock_rt:
        runtime = MagicMock()

        def run_mission(db, mission, notify_user_id=None):
            mission.status = "completed"
            mission.agent_status = "idle"
            mission.risk_level = "medium"
            mission.summary = "done"
            mission.risks_json = json.dumps([{"title": "x", "severity": "medium"}])
            mission.tools_selected_json = "[]"
            db.commit()
            db.refresh(mission)
            return mission

        runtime.run_mission.side_effect = run_mission
        mock_rt.return_value = runtime

        created = client.post(
            "/api/missions",
            headers=auth_headers,
            json={
                "title": "Learning test mission",
                "mission": "Investigate a sample change for learning workflow tests.",
                "run_immediately": True,
            },
        )
        assert created.status_code == 200, created.text
        mid = created.json()["id"]

    bad = client.post(
        f"/api/missions/{mid}/learn",
        headers=auth_headers,
        json={
            "actual_outcome": "Deploy caused outage",
            "predicted_accurate": True,
            "what_was_learned": "Pool limits matter",
            "verified": False,
            "retain_to_hindsight": True,
        },
    )
    assert bad.status_code == 400
    assert "unverified" in bad.json()["detail"].lower()


def test_webhook_idempotency(client):
    from app.core.config import get_settings

    settings = get_settings()
    body = {
        "event_type": "ci_failure",
        "organization_slug": "nexora",
        "idempotency_key": "idem-unique-key-999",
        "title": "CI fail demo",
        "details": "Smoke test failed on connection pool",
        "service": "Payment API",
        "metadata": {},
    }
    raw = json.dumps(body, separators=(",", ":")).encode("utf-8")
    sig = hmac.new(
        settings.synapse_webhook_secret.encode("utf-8"), raw, hashlib.sha256
    ).hexdigest()

    with patch("app.api.routes_webhooks.get_agent_runtime") as mock_rt:
        runtime = MagicMock()

        def run_mission(db, mission, notify_user_id=None):
            mission.status = "completed"
            mission.agent_status = "idle"
            mission.risk_level = "high"
            mission.summary = "ok"
            mission.tools_selected_json = "[]"
            db.commit()
            db.refresh(mission)
            return mission

        runtime.run_mission.side_effect = run_mission
        mock_rt.return_value = runtime

        headers = {
            "Content-Type": "application/json",
            "X-Synapse-Signature": f"sha256={sig}",
        }
        r1 = client.post("/api/webhooks/events", content=raw, headers=headers)
        r2 = client.post("/api/webhooks/events", content=raw, headers=headers)

    assert r1.status_code == 200, r1.text
    assert r2.status_code == 200
    assert r2.json()["status"] == "duplicate"
    assert r1.json()["mission_id"] == r2.json()["mission_id"]
