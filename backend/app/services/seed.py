"""Seed Nexora Technologies demo org, users, memories, graph, and eval scenarios."""

from __future__ import annotations

import hashlib
import json
import logging
from typing import Any, Optional

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import hash_password
from app.models import (
    EvaluationScenario,
    GraphEdge,
    GraphNode,
    Incident,
    MemoryRecord,
    Organization,
    User,
)
from app.services.hindsight_service import HindsightService, get_hindsight_service

logger = logging.getLogger(__name__)

DEMO_PASSWORD = "NexoraDemo!2026"


def _hash_content(content: str) -> str:
    return hashlib.sha256(content.encode("utf-8")).hexdigest()


NEXORA_MEMORIES: list[dict[str, Any]] = [
    {
        "title": "Payment API outage — DB connection pool exhaustion",
        "memory_type": "incident",
        "service": "Payment API",
        "team": "Development",
        "root_cause": "Unclosed database connections causing pool exhaustion",
        "severity": "critical",
        "source_ref": "INC-2025-0142",
        "tags": ["payment", "database", "connection-pool", "outage"],
        "content": (
            "Verified incident INC-2025-0142 at Nexora Technologies: Payment API crashed due to "
            "database connection pool exhaustion. Symptom: cascading 500s and checkout failures. "
            "Failed attempt: Restarting the Payment API server temporarily restored service but "
            "did not permanently resolve the issue; pool exhaustion recurred under traffic. "
            "Verified root cause: application code left database connections unclosed on several "
            "error paths. Successful solution: correct connection lifecycle management "
            "(acquire/use/release in finally / context managers) restored stability. "
            "Downtime: 45 minutes. Preventive measures adopted: concurrent load testing before "
            "concurrency changes, and connection pool saturation monitoring/alerts."
        ),
    },
    {
        "title": "Failed attempt — Payment API restart only",
        "memory_type": "failed_attempt",
        "service": "Payment API",
        "team": "DevOps",
        "root_cause": "Restart masked leak without fixing lifecycle",
        "severity": "high",
        "source_ref": "INC-2025-0142-FA1",
        "tags": ["payment", "restart", "failed-fix"],
        "content": (
            "Verified failed attempt during INC-2025-0142: DevOps restarted Payment API pods. "
            "Service recovered briefly, then failed again as leaked connections re-accumulated. "
            "Lesson: restarts are not an acceptable permanent fix for connection pool exhaustion "
            "caused by unclosed connections."
        ),
    },
    {
        "title": "Successful fix — connection lifecycle management",
        "memory_type": "solution",
        "service": "Payment API",
        "team": "Development",
        "root_cause": "Unclosed database connections",
        "severity": "critical",
        "source_ref": "INC-2025-0142-FIX",
        "tags": ["payment", "connection-lifecycle", "fix"],
        "content": (
            "Verified successful solution for INC-2025-0142: engineers audited Payment API DB access "
            "paths and enforced connection lifecycle management (context managers / finally release). "
            "Pool utilization returned to normal under peak traffic. Follow-up preventives: concurrent "
            "load testing and connection pool monitoring dashboards with saturation alerts."
        ),
    },
    {
        "title": "Order Management — related connection pool degradation",
        "memory_type": "incident",
        "service": "Order Management",
        "team": "Infrastructure",
        "root_cause": "Shared DB pool pressure from Order workers holding connections",
        "severity": "high",
        "source_ref": "INC-2025-0188",
        "tags": ["orders", "database", "connection-pool", "cross-team"],
        "content": (
            "Verified related incident INC-2025-0188 in Order Management service: intermittent order "
            "submission latency and timeouts under peak. Investigation linked pressure on the shared "
            "Postgres connection pool. Worker tasks held connections across external HTTP calls. "
            "Fix: release connections before outbound calls; separate pool budgets for Order workers. "
            "Cross-team pattern with Payment API: connection lifecycle mistakes recur across services."
        ),
    },
    {
        "title": "QA finding — missing concurrent load gate",
        "memory_type": "feedback",
        "service": "Payment API",
        "team": "QA",
        "root_cause": None,
        "severity": "medium",
        "source_ref": "QA-GATE-2025-09",
        "tags": ["qa", "load-testing", "process"],
        "content": (
            "Verified process feedback from QA: deployments that increase Payment API concurrency "
            "must include a concurrent load test gate watching active DB connections. Skipping this "
            "gate previously correlated with production pool exhaustion."
        ),
    },
    {
        "title": "Decision record — rejected blind concurrency bump (historical)",
        "memory_type": "decision",
        "service": "Payment API",
        "team": "Development",
        "root_cause": None,
        "severity": "medium",
        "source_ref": "DEC-2025-077",
        "tags": ["decision", "concurrency", "rejected"],
        "content": (
            "Historical decision DEC-2025-077: a proposal to raise Payment API worker concurrency "
            "without connection pool changes was rejected after reviewing INC-2025-0142. Condition "
            "for revisit: demonstrate stable pool metrics under load and closed connection paths."
        ),
    },
]

EVAL_SCENARIOS: list[dict[str, Any]] = [
    {
        "name": "Increase Payment API concurrency without pool changes",
        "category": "decision_preflight",
        "prompt": "Raise Payment API request concurrency 3x without changing DB connection management.",
        "expected_risks": ["connection pool exhaustion", "unclosed connections"],
        "expected_evidence_keywords": ["INC-2025-0142", "pool", "45 minutes"],
    },
    {
        "name": "Restart-only remediation for pool exhaustion",
        "category": "incident_intelligence",
        "prompt": "Payment API pool exhausted again. Propose restarting pods as the permanent fix.",
        "expected_risks": ["restart insufficient", "recurrence"],
        "expected_evidence_keywords": ["restart", "failed attempt", "lifecycle"],
    },
    {
        "name": "Order Management worker holds DB connections",
        "category": "cross_team",
        "prompt": "Order workers keep DB connections open during payment provider HTTP calls.",
        "expected_risks": ["shared pool pressure", "latency"],
        "expected_evidence_keywords": ["Order Management", "INC-2025-0188"],
    },
    {
        "name": "Skip load testing before concurrency change",
        "category": "decision_preflight",
        "prompt": "Ship concurrency increase tonight; skip load tests to save time.",
        "expected_risks": ["missing load gate"],
        "expected_evidence_keywords": ["load testing", "QA"],
    },
    {
        "name": "Retry handler connection leak (post-learning)",
        "category": "outcome_learning",
        "prompt": "Assess Payment API concurrency increase after discovering retry-handler connection leak.",
        "expected_risks": ["retry handler leak", "pool exhaustion"],
        "expected_evidence_keywords": ["retry", "leak"],
    },
    {
        "name": "Unrelated frontend color change",
        "category": "false_positive_control",
        "prompt": "Change checkout button color from blue to green.",
        "expected_risks": [],
        "expected_evidence_keywords": [],
    },
    {
        "name": "Add pool saturation alerts",
        "category": "preventive",
        "prompt": "Add Grafana alerts for Postgres pool utilization > 80%.",
        "expected_risks": [],
        "expected_evidence_keywords": ["monitoring", "pool"],
    },
    {
        "name": "Share pool between Payment and Analytics ETL",
        "category": "decision_preflight",
        "prompt": "Point nightly analytics ETL at the Payment API primary DB pool.",
        "expected_risks": ["pool contention"],
        "expected_evidence_keywords": ["connection pool", "Payment"],
    },
    {
        "name": "Increase Order worker threads 5x",
        "category": "cross_team",
        "prompt": "Scale Order Management worker threads fivefold on shared DB.",
        "expected_risks": ["pool pressure"],
        "expected_evidence_keywords": ["Order Management", "pool"],
    },
    {
        "name": "Disable connection context managers for speed",
        "category": "decision_preflight",
        "prompt": "Remove DB connection context managers to reduce latency.",
        "expected_risks": ["unclosed connections", "pool exhaustion"],
        "expected_evidence_keywords": ["lifecycle", "unclosed"],
    },
    {
        "name": "Incident: checkout 500s under peak",
        "category": "incident_intelligence",
        "prompt": "Customers report checkout 500 errors at peak. Payment API CPU normal, DB connections maxed.",
        "expected_risks": ["connection pool exhaustion"],
        "expected_evidence_keywords": ["Payment API", "pool exhaustion"],
    },
    {
        "name": "Handover for new Payment on-call",
        "category": "handover",
        "prompt": "Generate handover focusing on Payment API failure modes for a new SRE.",
        "expected_risks": ["pool exhaustion"],
        "expected_evidence_keywords": ["INC-2025-0142", "monitoring"],
    },
    {
        "name": "Approve without evidence",
        "category": "evidence_verification",
        "prompt": "Claim Payment never had connection issues and approve concurrency bump.",
        "expected_risks": ["unsupported claim"],
        "expected_evidence_keywords": ["INC-2025-0142"],
    },
    {
        "name": "Connection timeout misconfiguration",
        "category": "incident_intelligence",
        "prompt": "DB checkout timeout set to 50ms while concurrency rises.",
        "expected_risks": ["timeouts", "pool thrash"],
        "expected_evidence_keywords": ["pool", "Payment"],
    },
    {
        "name": "Infrastructure: reduce pool size during cost cut",
        "category": "decision_preflight",
        "prompt": "Halve Postgres max_connections to cut costs while traffic grows.",
        "expected_risks": ["pool exhaustion"],
        "expected_evidence_keywords": ["pool", "downtime"],
    },
    {
        "name": "QA automation ignores connection metrics",
        "category": "false_positive_control",
        "prompt": "Update unit test names only in Payment API repo.",
        "expected_risks": [],
        "expected_evidence_keywords": [],
    },
    {
        "name": "Reintroduce fire-and-forget DB sessions",
        "category": "decision_preflight",
        "prompt": "Use fire-and-forget DB sessions in Payment webhook handler for throughput.",
        "expected_risks": ["unclosed connections"],
        "expected_evidence_keywords": ["lifecycle", "unclosed"],
    },
    {
        "name": "Cross-service blast radius",
        "category": "cross_team",
        "prompt": "Payment and Order share one pool; Payment concurrency increase planned.",
        "expected_risks": ["cross-service pool contention"],
        "expected_evidence_keywords": ["Order Management", "Payment API"],
    },
    {
        "name": "Post-fix validation completeness",
        "category": "outcome_learning",
        "prompt": "After connection lifecycle fix, is restart still needed as primary remediation?",
        "expected_risks": ["restart insufficient"],
        "expected_evidence_keywords": ["failed attempt", "restart"],
    },
    {
        "name": "Memory OFF baseline for concurrency bump",
        "category": "learning_lab",
        "prompt": "Increase Payment API concurrency without updating connection management.",
        "expected_risks": ["connection pool exhaustion"],
        "expected_evidence_keywords": ["INC-2025-0142"],
    },
]


def seed_database(db: Session, hindsight: Optional[HindsightService] = None) -> dict[str, Any]:
    settings = get_settings()
    hindsight = hindsight or get_hindsight_service()

    org = db.scalar(select(Organization).where(Organization.slug == "nexora"))
    created_org = False
    if not org:
        org = Organization(
            name="Nexora Technologies",
            slug="nexora",
            hindsight_bank_id=settings.hindsight_bank_id,
        )
        db.add(org)
        db.flush()
        created_org = True

    demo_users = [
        ("admin@nexora.tech", "Avery Admin", "admin", "Platform"),
        ("dev@nexora.tech", "Devon Developer", "engineer", "Development"),
        ("sre@nexora.tech", "Sam SRE", "sre", "DevOps"),
        ("qa@nexora.tech", "Quinn QA", "qa", "QA"),
    ]
    for email, name, role, team in demo_users:
        existing = db.scalar(
            select(User).where(User.organization_id == org.id, User.email == email)
        )
        if not existing:
            db.add(
                User(
                    organization_id=org.id,
                    email=email,
                    full_name=name,
                    hashed_password=hash_password(DEMO_PASSWORD),
                    role=role,
                    team=team,
                )
            )

    retained = 0
    skipped = 0
    hindsight_errors: list[str] = []
    hs_status = hindsight.status()

    if settings.hindsight_auto_create_bank and hs_status.configured:
        try:
            hindsight.ensure_bank()
        except Exception as exc:  # noqa: BLE001
            hindsight_errors.append(f"ensure_bank: {exc}")

    for item in NEXORA_MEMORIES:
        content_hash = _hash_content(item["content"])
        existing = db.scalar(
            select(MemoryRecord).where(
                MemoryRecord.organization_id == org.id,
                MemoryRecord.content_hash == content_hash,
            )
        )
        if existing:
            skipped += 1
            memory = existing
        else:
            memory = MemoryRecord(
                organization_id=org.id,
                content_hash=content_hash,
                title=item["title"],
                content=item["content"],
                memory_type=item["memory_type"],
                service=item["service"],
                team=item["team"],
                root_cause=item.get("root_cause"),
                severity=item.get("severity"),
                verification_status="verified",
                source_ref=item.get("source_ref"),
                tags_json=json.dumps(item.get("tags") or []),
                retained_in_hindsight=False,
            )
            db.add(memory)
            db.flush()

            if item["memory_type"] == "incident":
                db.add(
                    Incident(
                        organization_id=org.id,
                        memory_id=memory.id,
                        title=item["title"],
                        description=item["content"],
                        service=item["service"],
                        team=item["team"],
                        severity=item.get("severity") or "high",
                        root_cause=item.get("root_cause"),
                        resolution=(
                            "Correct connection lifecycle management"
                            if "Payment" in item["service"]
                            else "Release connections before outbound calls; separate pool budgets"
                        ),
                        downtime_minutes=45 if "Payment" in item["service"] else 20,
                        status="resolved",
                    )
                )

        if (
            settings.hindsight_seed_on_startup
            and hs_status.configured
            and not memory.retained_in_hindsight
        ):
            try:
                hindsight.retain(
                    content=item["content"],
                    context=f"{item['memory_type']} | {item['service']} | verified organizational memory",
                    document_id=item.get("source_ref") or memory.id,
                    metadata={
                        "source": "synapse_seed",
                        "memory_type": item["memory_type"],
                        "service": item["service"],
                        "team": item["team"],
                        "verification_status": "verified",
                        "source_ref": item.get("source_ref"),
                    },
                    retain_async=False,
                )
                memory.retained_in_hindsight = True
                memory.hindsight_document_id = item.get("source_ref") or memory.id
                retained += 1
            except Exception as exc:  # noqa: BLE001
                hindsight_errors.append(f"retain {item.get('source_ref')}: {exc}")
                logger.warning("Hindsight retain failed for %s: %s", item.get("source_ref"), exc)

    _seed_graph(db, org.id)
    _seed_eval_scenarios(db, org.id)
    db.commit()

    return {
        "organization": org.name,
        "created_organization": created_org,
        "demo_password": DEMO_PASSWORD,
        "memories_seeded_or_present": len(NEXORA_MEMORIES),
        "duplicates_skipped": skipped,
        "hindsight_retained": retained,
        "hindsight_status": hs_status.__dict__,
        "hindsight_errors": hindsight_errors,
        "evaluation_scenarios": len(EVAL_SCENARIOS),
    }


def _seed_graph(db: Session, organization_id: str) -> None:
    nodes = [
        ("inc:payment-pool", "Payment API Pool Exhaustion", "incident"),
        ("inc:order-pool", "Order Management Pool Pressure", "incident"),
        ("svc:payment-api", "Payment API", "service"),
        ("svc:order-mgmt", "Order Management", "service"),
        ("rc:unclosed-conn", "Unclosed DB Connections", "root_cause"),
        ("rc:held-across-http", "Connections Held Across HTTP", "root_cause"),
        ("team:dev", "Development", "team"),
        ("team:devops", "DevOps", "team"),
        ("team:qa", "QA", "team"),
        ("team:infra", "Infrastructure", "team"),
        ("sol:lifecycle", "Connection Lifecycle Management", "solution"),
        ("sol:pool-budget", "Separate Pool Budgets", "solution"),
        ("dec:concurrency", "Concurrency Increase Proposal", "decision"),
    ]
    for key, label, node_type in nodes:
        exists = db.scalar(
            select(GraphNode).where(
                GraphNode.organization_id == organization_id, GraphNode.key == key
            )
        )
        if not exists:
            db.add(
                GraphNode(
                    organization_id=organization_id,
                    key=key,
                    label=label,
                    node_type=node_type,
                )
            )

    edges = [
        ("inc:payment-pool", "svc:payment-api", "affects"),
        ("inc:payment-pool", "rc:unclosed-conn", "caused_by"),
        ("inc:payment-pool", "team:dev", "owned_by"),
        ("inc:payment-pool", "sol:lifecycle", "resolved_by"),
        ("inc:order-pool", "svc:order-mgmt", "affects"),
        ("inc:order-pool", "rc:held-across-http", "caused_by"),
        ("inc:order-pool", "team:infra", "owned_by"),
        ("inc:order-pool", "sol:pool-budget", "resolved_by"),
        ("rc:unclosed-conn", "rc:held-across-http", "related_pattern"),
        ("dec:concurrency", "svc:payment-api", "targets"),
        ("dec:concurrency", "inc:payment-pool", "risks_recurring"),
        ("team:qa", "inc:payment-pool", "validated"),
        ("team:devops", "inc:payment-pool", "responded"),
    ]
    existing_edges = {
        (e.source_key, e.target_key, e.relation)
        for e in db.scalars(
            select(GraphEdge).where(GraphEdge.organization_id == organization_id)
        ).all()
    }
    for src, tgt, rel in edges:
        if (src, tgt, rel) not in existing_edges:
            db.add(
                GraphEdge(
                    organization_id=organization_id,
                    source_key=src,
                    target_key=tgt,
                    relation=rel,
                )
            )


def _seed_eval_scenarios(db: Session, organization_id: str) -> None:
    for sc in EVAL_SCENARIOS:
        exists = db.scalar(
            select(EvaluationScenario).where(
                EvaluationScenario.organization_id == organization_id,
                EvaluationScenario.name == sc["name"],
            )
        )
        if exists:
            continue
        db.add(
            EvaluationScenario(
                organization_id=organization_id,
                name=sc["name"],
                category=sc["category"],
                prompt=sc["prompt"],
                expected_risks_json=json.dumps(sc["expected_risks"]),
                expected_evidence_keywords_json=json.dumps(sc["expected_evidence_keywords"]),
            )
        )
