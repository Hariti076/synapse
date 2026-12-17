from datetime import datetime, timezone
from typing import Optional
from uuid import uuid4

from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from app.db import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def new_id() -> str:
    return str(uuid4())


class Organization(Base):
    __tablename__ = "organizations"

    id = Column(String(36), primary_key=True, default=new_id)
    name = Column(String(200), unique=True, index=True, nullable=False)
    slug = Column(String(100), unique=True, index=True, nullable=False)
    hindsight_bank_id = Column(String(200), index=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow)

    users = relationship("User", back_populates="organization")
    memories = relationship("MemoryRecord", back_populates="organization")


class User(Base):
    __tablename__ = "users"
    __table_args__ = (UniqueConstraint("organization_id", "email", name="uq_org_email"),)

    id = Column(String(36), primary_key=True, default=new_id)
    organization_id = Column(ForeignKey("organizations.id"), index=True, nullable=False)
    email = Column(String(255), index=True, nullable=False)
    full_name = Column(String(200), nullable=False)
    hashed_password = Column(String(255), nullable=False)
    role = Column(String(50), default="engineer")
    team = Column(String(100), default="Development")
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), default=utcnow)

    organization = relationship("Organization", back_populates="users")


class MemoryRecord(Base):
    __tablename__ = "memory_records"
    __table_args__ = (
        UniqueConstraint("organization_id", "content_hash", name="uq_org_content_hash"),
    )

    id = Column(String(36), primary_key=True, default=new_id)
    organization_id = Column(ForeignKey("organizations.id"), index=True, nullable=False)
    content_hash = Column(String(64), index=True, nullable=False)
    title = Column(String(300), nullable=False)
    content = Column(Text, nullable=False)
    memory_type = Column(String(50), index=True, nullable=False)
    service = Column(String(150), nullable=True, index=True)
    team = Column(String(100), nullable=True, index=True)
    root_cause = Column(String(300), nullable=True)
    severity = Column(String(50), nullable=True)
    verification_status = Column(String(50), default="verified")
    source_ref = Column(String(200), nullable=True)
    hindsight_document_id = Column(String(200), nullable=True)
    retained_in_hindsight = Column(Boolean, default=False)
    tags_json = Column(Text, default="[]")
    created_by = Column(String(36), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow)

    organization = relationship("Organization", back_populates="memories")


class Incident(Base):
    __tablename__ = "incidents"

    id = Column(String(36), primary_key=True, default=new_id)
    organization_id = Column(ForeignKey("organizations.id"), index=True, nullable=False)
    memory_id = Column(ForeignKey("memory_records.id"), nullable=True)
    title = Column(String(300), nullable=False)
    description = Column(Text, nullable=False)
    service = Column(String(150), index=True, nullable=False)
    team = Column(String(100), index=True, nullable=False)
    severity = Column(String(50), default="high")
    root_cause = Column(Text, nullable=True)
    resolution = Column(Text, nullable=True)
    downtime_minutes = Column(Integer, nullable=True)
    status = Column(String(50), default="resolved")
    created_at = Column(DateTime(timezone=True), default=utcnow)


class DecisionAssessment(Base):
    __tablename__ = "decision_assessments"

    id = Column(String(36), primary_key=True, default=new_id)
    organization_id = Column(ForeignKey("organizations.id"), index=True, nullable=False)
    proposed_by = Column(String(36), nullable=False)
    title = Column(String(300), nullable=False)
    proposal = Column(Text, nullable=False)
    service = Column(String(150), index=True, nullable=False)
    memory_enabled = Column(Boolean, default=True)
    risk_level = Column(String(50), default="unknown")
    summary = Column(Text, default="")
    risks_json = Column(Text, default="[]")
    evidence_json = Column(Text, default="[]")
    recommendations_json = Column(Text, default="[]")
    checklist_json = Column(Text, default="[]")
    approval_status = Column(String(50), default="pending_human_approval")
    hindsight_reflect_text = Column(Text, nullable=True)
    latency_ms = Column(Integer, nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow)


class OutcomeFeedback(Base):
    __tablename__ = "outcome_feedback"

    id = Column(String(36), primary_key=True, default=new_id)
    organization_id = Column(ForeignKey("organizations.id"), index=True, nullable=False)
    assessment_id = Column(ForeignKey("decision_assessments.id"), nullable=True)
    submitted_by = Column(String(36), nullable=False)
    title = Column(String(300), nullable=False)
    outcome = Column(Text, nullable=False)
    was_recommendation_useful = Column(Boolean, default=True)
    correction_notes = Column(Text, nullable=True)
    verified = Column(Boolean, default=True)
    retained_in_hindsight = Column(Boolean, default=False)
    memory_id = Column(ForeignKey("memory_records.id"), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utcnow)


class GraphNode(Base):
    __tablename__ = "graph_nodes"
    __table_args__ = (UniqueConstraint("organization_id", "key", name="uq_org_node_key"),)

    id = Column(String(36), primary_key=True, default=new_id)
    organization_id = Column(ForeignKey("organizations.id"), index=True, nullable=False)
    key = Column(String(200), index=True, nullable=False)
    label = Column(String(300), nullable=False)
    node_type = Column(String(50), index=True, nullable=False)
    meta_json = Column(Text, default="{}")


class GraphEdge(Base):
    __tablename__ = "graph_edges"

    id = Column(String(36), primary_key=True, default=new_id)
    organization_id = Column(ForeignKey("organizations.id"), index=True, nullable=False)
    source_key = Column(String(200), index=True, nullable=False)
    target_key = Column(String(200), index=True, nullable=False)
    relation = Column(String(100), nullable=False)
    weight = Column(Float, default=1.0)


class AuditEvent(Base):
    __tablename__ = "audit_events"

    id = Column(String(36), primary_key=True, default=new_id)
    organization_id = Column(ForeignKey("organizations.id"), index=True, nullable=False)
    actor_user_id = Column(String(36), nullable=True)
    action = Column(String(100), index=True, nullable=False)
    entity_type = Column(String(100), nullable=False)
    entity_id = Column(String(36), nullable=True)
    detail = Column(Text, default="")
    created_at = Column(DateTime(timezone=True), default=utcnow)


class EvaluationScenario(Base):
    __tablename__ = "evaluation_scenarios"

    id = Column(String(36), primary_key=True, default=new_id)
    organization_id = Column(ForeignKey("organizations.id"), index=True, nullable=False)
    name = Column(String(200), nullable=False)
    category = Column(String(100), nullable=False)
    prompt = Column(Text, nullable=False)
    expected_risks_json = Column(Text, default="[]")
    expected_evidence_keywords_json = Column(Text, default="[]")
    created_at = Column(DateTime(timezone=True), default=utcnow)


class EvaluationRun(Base):
    __tablename__ = "evaluation_runs"

    id = Column(String(36), primary_key=True, default=new_id)
    organization_id = Column(ForeignKey("organizations.id"), index=True, nullable=False)
    scenario_id = Column(ForeignKey("evaluation_scenarios.id"), index=True, nullable=False)
    memory_enabled = Column(Boolean, default=True)
    response_text = Column(Text, default="")
    risks_detected = Column(Integer, default=0)
    evidence_hits = Column(Integer, default=0)
    unsupported_claims = Column(Integer, default=0)
    false_positives = Column(Integer, default=0)
    latency_ms = Column(Integer, default=0)
    score = Column(Float, default=0.0)
    created_at = Column(DateTime(timezone=True), default=utcnow)


class AgentMission(Base):
    """Goal-driven investigation mission for the agentic runtime."""

    __tablename__ = "agent_missions"

    id = Column(String(36), primary_key=True, default=new_id)
    organization_id = Column(ForeignKey("organizations.id"), index=True, nullable=False)
    created_by = Column(String(36), nullable=True)
    title = Column(String(300), nullable=False)
    mission = Column(Text, nullable=False)
    mission_type = Column(String(50), default="investigation")  # investigation|deployment|ci_failure|learning
    service = Column(String(150), nullable=True, index=True)
    status = Column(String(50), default="queued", index=True)
    # queued|planning|investigating|awaiting_approval|completed|failed|cancelled
    agent_status = Column(String(80), default="idle")
    memory_enabled = Column(Boolean, default=True)
    trigger_source = Column(String(50), default="manual")  # manual|webhook|simulator|learning
    trigger_event_id = Column(String(36), nullable=True)
    assessment_id = Column(ForeignKey("decision_assessments.id"), nullable=True)
    risk_level = Column(String(50), default="unknown")
    summary = Column(Text, default="")
    recommendation_json = Column(Text, default="{}")
    evidence_json = Column(Text, default="[]")
    risks_json = Column(Text, default="[]")
    tools_selected_json = Column(Text, default="[]")
    memories_json = Column(Text, default="[]")
    approval_status = Column(String(50), default="pending_human_approval")
    learning_outcome_json = Column(Text, nullable=True)
    error_message = Column(Text, nullable=True)
    latency_ms = Column(Integer, nullable=True)
    tool_call_count = Column(Integer, default=0)
    round_count = Column(Integer, default=0)
    created_at = Column(DateTime(timezone=True), default=utcnow)
    updated_at = Column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)
    completed_at = Column(DateTime(timezone=True), nullable=True)


class MissionEvent(Base):
    """Observable execution events for a mission (tool calls, status, evidence)."""

    __tablename__ = "mission_events"

    id = Column(String(36), primary_key=True, default=new_id)
    organization_id = Column(ForeignKey("organizations.id"), index=True, nullable=False)
    mission_id = Column(ForeignKey("agent_missions.id"), index=True, nullable=False)
    sequence = Column(Integer, default=0)
    event_type = Column(String(80), index=True, nullable=False)
    # status|tool_call|tool_result|memory_hit|evidence|risk|approval|learning|error|recommendation
    tool_name = Column(String(100), nullable=True)
    detail = Column(Text, default="")
    payload_json = Column(Text, default="{}")
    success = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), default=utcnow)


class AgentNotification(Base):
    __tablename__ = "agent_notifications"

    id = Column(String(36), primary_key=True, default=new_id)
    organization_id = Column(ForeignKey("organizations.id"), index=True, nullable=False)
    user_id = Column(String(36), nullable=True, index=True)
    mission_id = Column(ForeignKey("agent_missions.id"), nullable=True, index=True)
    title = Column(String(300), nullable=False)
    body = Column(Text, default="")
    severity = Column(String(50), default="info")
    read = Column(Boolean, default=False)
    created_at = Column(DateTime(timezone=True), default=utcnow)


class WebhookDelivery(Base):
    """Idempotent webhook intake for deployment / CI events."""

    __tablename__ = "webhook_deliveries"
    __table_args__ = (
        UniqueConstraint("organization_id", "idempotency_key", name="uq_org_webhook_idempotency"),
    )

    id = Column(String(36), primary_key=True, default=new_id)
    organization_id = Column(ForeignKey("organizations.id"), index=True, nullable=False)
    idempotency_key = Column(String(200), nullable=False, index=True)
    event_type = Column(String(80), nullable=False)  # deployment_proposal|ci_failure
    payload_json = Column(Text, default="{}")
    signature_valid = Column(Boolean, default=False)
    mission_id = Column(ForeignKey("agent_missions.id"), nullable=True)
    status = Column(String(50), default="received")
    created_at = Column(DateTime(timezone=True), default=utcnow)
