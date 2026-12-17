def test_login_and_me(client, auth_headers):
    me = client.get("/api/auth/me", headers=auth_headers)
    assert me.status_code == 200
    body = me.json()
    assert body["email"] == "dev@nexora.tech"
    assert body["organization_name"] == "Nexora Technologies"


def test_list_seeded_memories(client, auth_headers):
    res = client.get("/api/memories", headers=auth_headers)
    assert res.status_code == 200
    memories = res.json()
    assert len(memories) >= 6
    titles = " ".join(m["title"] for m in memories)
    assert "Payment API" in titles
    assert "Order Management" in titles


def test_duplicate_memory_rejected(client, auth_headers):
    payload = {
        "title": "Dup test",
        "content": "Unique content for duplicate test XYZ-999",
        "memory_type": "feedback",
        "verification_status": "verified",
        "retain_to_hindsight": False,
    }
    first = client.post("/api/memories", headers=auth_headers, json=payload)
    assert first.status_code == 200
    second = client.post("/api/memories", headers=auth_headers, json=payload)
    assert second.status_code == 409


def test_org_isolation_requires_auth(client):
    res = client.get("/api/memories")
    assert res.status_code == 401
