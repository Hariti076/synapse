from typing import Annotated, Any

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db import get_db
from app.models import GraphEdge, GraphNode, User

router = APIRouter(prefix="/graph", tags=["graph"])


@router.get("")
def knowledge_graph(
    user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, Any]:
    nodes = db.scalars(
        select(GraphNode).where(GraphNode.organization_id == user.organization_id)
    ).all()
    edges = db.scalars(
        select(GraphEdge).where(GraphEdge.organization_id == user.organization_id)
    ).all()
    return {
        "nodes": [
            {
                "id": n.key,
                "data": {"label": n.label, "type": n.node_type},
                "type": n.node_type,
                "position": {"x": 0, "y": 0},
            }
            for n in nodes
        ],
        "edges": [
            {
                "id": e.id,
                "source": e.source_key,
                "target": e.target_key,
                "label": e.relation,
                "data": {"relation": e.relation, "weight": e.weight},
            }
            for e in edges
        ],
    }
