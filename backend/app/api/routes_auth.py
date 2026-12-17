from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import get_settings
from app.core.security import create_access_token, hash_password, verify_password
from app.db import get_db
from app.models import Organization, User
from app.schemas import LoginRequest, SignupRequest, TokenResponse, UserOut

router = APIRouter(prefix="/auth", tags=["auth"])


def _slugify(name: str) -> str:
    return "".join(ch.lower() if ch.isalnum() else "-" for ch in name).strip("-")[:80]


@router.post("/signup", response_model=TokenResponse)
def signup(payload: SignupRequest, db: Annotated[Session, Depends(get_db)]) -> TokenResponse:
    settings = get_settings()
    slug = _slugify(payload.organization_name)
    existing_org = db.scalar(select(Organization).where(Organization.slug == slug))
    if existing_org:
        raise HTTPException(status_code=400, detail="Organization already exists")

    org = Organization(
        name=payload.organization_name,
        slug=slug,
        hindsight_bank_id=f"{slug}-org-memory",
    )
    db.add(org)
    db.flush()
    user = User(
        organization_id=org.id,
        email=payload.email.lower(),
        full_name=payload.full_name,
        hashed_password=hash_password(payload.password),
        role=payload.role if payload.role in {"admin", "engineer", "sre", "qa", "viewer"} else "engineer",
        team=payload.team,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    token = create_access_token(user.id, {"org": org.id, "role": user.role})
    return TokenResponse(access_token=token)


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Annotated[Session, Depends(get_db)]) -> TokenResponse:
    stmt = select(User).where(User.email == payload.email.lower())
    if payload.organization_slug:
        org = db.scalar(select(Organization).where(Organization.slug == payload.organization_slug))
        if not org:
            raise HTTPException(status_code=401, detail="Invalid credentials")
        stmt = stmt.where(User.organization_id == org.id)
    user = db.scalar(stmt)
    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")
    token = create_access_token(user.id, {"org": user.organization_id, "role": user.role})
    return TokenResponse(access_token=token)


@router.get("/me", response_model=UserOut)
def me(user: Annotated[User, Depends(get_current_user)], db: Annotated[Session, Depends(get_db)]) -> UserOut:
    org = db.get(Organization, user.organization_id)
    return UserOut(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        role=user.role,
        team=user.team,
        organization_id=user.organization_id,
        organization_name=org.name if org else "",
    )
