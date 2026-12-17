def test_preflight_detects_pool_risk(client, auth_headers):
    res = client.post(
        "/api/preflight",
        headers=auth_headers,
        json={
            "title": "Increase Payment API concurrency",
            "proposal": (
                "Raise Payment API worker concurrency 3x without changing database "
                "connection management or pool settings."
            ),
            "service": "Payment API",
            "memory_enabled": True,
        },
    )
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["human_approval_required"] is True
    assert body["execution_blocked"] is True
    assert body["approval_status"] == "pending_human_approval"
    blob = str(body).lower()
    assert "connection" in blob or "pool" in blob
    assert len(body.get("evidence") or []) >= 1 or len(body.get("risks") or []) >= 1


def test_learning_lab_three_mode_compare(client, auth_headers):
    res = client.post(
        "/api/learning-lab/compare",
        headers=auth_headers,
        json={
            "title": "Increase Payment API concurrency",
            "proposal": "Increase concurrency without updating connection management.",
            "service": "Payment API",
        },
    )
    assert res.status_code == 200, res.text
    body = res.json()
    assert "none" in body and "local" in body and "hindsight" in body
    assert body["none"]["memory_mode"] == "none"
    assert body["local"]["memory_mode"] == "local"
    assert body["hindsight"]["memory_mode"] == "hindsight"
    assert body["none"]["memory_enabled"] is False
    assert body["hindsight"]["memory_enabled"] is True
    # Backward-compatible aliases
    assert "with_memory" in body and "without_memory" in body
    # Local should carry org provenance; none should not rely on retrieved org memories
    assert body["delta"]["memories_local"] >= body["delta"]["memories_none"]
    assert body["delta"]["evidence_with"] >= body["delta"]["evidence_without"]


def test_outcome_retain_local_and_reassess(client, auth_headers):
    outcome = client.post(
        "/api/outcomes",
        headers=auth_headers,
        json={
            "title": "Retry handler connection leak discovered",
            "outcome": (
                "Verified during load testing: an additional connection leak exists in the "
                "Payment API retry handler when retries exhaust without releasing the DB session."
            ),
            "was_recommendation_useful": True,
            "correction_notes": "Add retry-path finally blocks.",
            "verified": True,
            "retain_to_hindsight": True,
            "service": "Payment API",
            "team": "Development",
        },
    )
    assert outcome.status_code == 200, outcome.text
    data = outcome.json()
    assert data["memory_id"]
    # Hindsight may be disconnected; local provenance must still persist
    memories = client.get("/api/memories?q=retry", headers=auth_headers)
    assert memories.status_code == 200
    assert any("retry" in m["content"].lower() for m in memories.json())

    again = client.post(
        "/api/preflight",
        headers=auth_headers,
        json={
            "title": "Reassess concurrency increase",
            "proposal": "Increase Payment API concurrency; check retry handler risks.",
            "service": "Payment API",
            "memory_enabled": True,
        },
    )
    assert again.status_code == 200
    blob = str(again.json()).lower()
    assert "retry" in blob or "connection" in blob


def test_human_approval_required(client, auth_headers):
    created = client.post(
        "/api/preflight",
        headers=auth_headers,
        json={
            "title": "Approval flow",
            "proposal": "Increase Payment API concurrency without pool changes.",
            "service": "Payment API",
            "memory_enabled": True,
        },
    )
    assessment_id = created.json()["assessment_id"]
    approved = client.post(
        f"/api/preflight/{assessment_id}/approval",
        headers=auth_headers,
        json={"status": "approved", "note": "Proceed only after load test gate."},
    )
    assert approved.status_code == 200
    assert approved.json()["approval_status"] == "approved"
    assert "does not execute" in approved.json()["note"].lower()


def test_analytics_from_database(client, auth_headers):
    res = client.get("/api/analytics/overview", headers=auth_headers)
    assert res.status_code == 200
    body = res.json()
    assert body["memory_count"] >= 6
    assert isinstance(body["memories_by_type"], list)
    assert isinstance(body["memory_growth"], list)


def test_graph_nodes(client, auth_headers):
    res = client.get("/api/graph", headers=auth_headers)
    assert res.status_code == 200
    body = res.json()
    assert len(body["nodes"]) >= 5
    assert len(body["edges"]) >= 5


def test_integrations_status_honest(client, auth_headers):
    res = client.get("/api/settings/integrations", headers=auth_headers)
    assert res.status_code == 200
    body = res.json()
    assert "hindsight" in body
    assert body["hindsight"]["connected"] in (True, False)
    assert "groq" in body


def test_eval_scenarios_seeded(client, auth_headers):
    res = client.get("/api/eval/scenarios", headers=auth_headers)
    assert res.status_code == 200
    assert len(res.json()) >= 20
