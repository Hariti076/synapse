from typing import Any, Optional

from pydantic import BaseModel, EmailStr, Field


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserOut(BaseModel):
    model_config = {"from_attributes": True}

    id: str
    email: EmailStr
    full_name: str
    role: str
    team: str
    organization_id: str
    organization_name: str


class SignupRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8)
    full_name: str
    organization_name: str
    team: str = "Development"
    role: str = "engineer"


class LoginRequest(BaseModel):
    email: EmailStr
    password: str
    organization_slug: Optional[str] = "nexora"


class MemoryCreate(BaseModel):
    title: str
    content: str
    memory_type: str
    service: Optional[str] = None
    team: Optional[str] = None
    root_cause: Optional[str] = None
    severity: Optional[str] = "medium"
    verification_status: str = "verified"
    source_ref: Optional[str] = None
    tags: list[str] = []
    retain_to_hindsight: bool = True


class MemoryOut(BaseModel):
    id: str
    title: str
    content: str
    memory_type: str
    service: Optional[str]
    team: Optional[str]
    root_cause: Optional[str]
    severity: Optional[str]
    verification_status: str
    source_ref: Optional[str]
    retained_in_hindsight: bool
    hindsight_document_id: Optional[str]
    tags: list[str] = []
    created_at: Any


class IncidentAnalyzeRequest(BaseModel):
    title: str
    description: str
    service: str
    memory_enabled: bool = True


class PreflightRequest(BaseModel):
    title: str
    proposal: str
    service: str
    memory_enabled: bool = True


class ApprovalRequest(BaseModel):
    status: str  # approved|rejected|needs_more_evidence
    note: Optional[str] = None


class OutcomeRequest(BaseModel):
    assessment_id: Optional[str] = None
    title: str
    outcome: str
    was_recommendation_useful: bool = True
    correction_notes: Optional[str] = None
    verified: bool = True
    retain_to_hindsight: bool = True
    service: Optional[str] = "Payment API"
    team: Optional[str] = "Development"


class HandoverRequest(BaseModel):
    role: str
    team: str
    focus_services: list[str] = []


class LearningLabRequest(BaseModel):
    title: str
    proposal: str
    service: str = "Payment API"


class IntegrationStatus(BaseModel):
    hindsight: dict[str, Any]
    groq: dict[str, Any]
