"""PostgreSQL 17 native `pgvector` HNSW search & Apache AGE openCypher helpers (`packages/db/vectra_db/pg_queries.py`).

Provides dialect-aware database queries that execute natively on PostgreSQL 17
(`embedding <=> :vec` HNSW cosine distance and Apache AGE `cypher(...)`) while
falling back cleanly to SQLAlchemy `rls_visibility_filter` + Python cosine
similarity on SQLite (or when extensions are not loaded).
"""
from __future__ import annotations

import json
import math
from datetime import datetime
from typing import Any, Dict, List, Sequence

from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from .models import CanonicalNode
from .scoring import cosine_similarity
from .session import TenantContext, rls_visibility_filter


def _dialect_name(session: AsyncSession) -> str:
    bind = session.get_bind()
    return str(getattr(getattr(bind, "dialect", None), "name", "unknown"))


def _normalize_vertical(vertical: str | None) -> str | None:
    if not vertical or vertical == "All Verticals":
        return None
    return vertical


def _format_pgvector_literal(embedding: Sequence[float]) -> str:
    return "[" + ",".join(f"{float(v):.6f}" for v in embedding) + "]"


def _clamp_similarity(raw: Any) -> float:
    try:
        val = float(raw)
    except (TypeError, ValueError):
        return 0.0
    if math.isnan(val) or math.isinf(val):
        return 0.0
    return max(-1.0, min(1.0, val))


def _decode_agtype(value: Any) -> Any:
    """Convert Apache AGE agtype scalar/JSON text values into native Python primitives."""
    if value is None or isinstance(value, (int, float, bool, list, dict)):
        return value
    if isinstance(value, str):
        stripped = value.strip()
        try:
            return json.loads(stripped)
        except Exception:
            return stripped
    return str(value)


async def _pgvector_find_similar_ids(
    session: AsyncSession,
    tenant: TenantContext,
    query_embedding: Sequence[float],
    *,
    cutoff: datetime | None,
    vertical: str | None,
    limit: int,
) -> List[tuple[str, float]]:
    """Run native PostgreSQL `pgvector` cosine distance (`<=>`) query inside a savepoint."""
    where_clauses = [
        "embedding IS NOT NULL",
        (
            "(visibility = 'global' "
            "OR (visibility = 'org_private' AND owner_org_id = :org_id) "
            "OR (visibility = 'user_private' AND owner_user_id = :user_id))"
        ),
    ]
    params: Dict[str, Any] = {
        "vec": _format_pgvector_literal(query_embedding),
        "org_id": tenant.org_id,
        "user_id": tenant.user_id,
        "limit": int(limit),
    }
    if cutoff is not None:
        where_clauses.append("created_at >= :cutoff")
        params["cutoff"] = cutoff
    if vertical is not None:
        where_clauses.append("CAST(industry_verticals AS jsonb) @> CAST(:vertical_json AS jsonb)")
        params["vertical_json"] = json.dumps([vertical])

    sql = (
        "SELECT id, (1.0 - (embedding <=> CAST(:vec AS vector))) AS similarity "
        "FROM canonical_nodes "
        f"WHERE {' AND '.join(where_clauses)} "
        "ORDER BY embedding <=> CAST(:vec AS vector) ASC "
        "LIMIT :limit"
    )
    async with session.begin_nested():
        result = await session.execute(text(sql), params)
        rows = result.fetchall()
    return [(str(row[0]), _clamp_similarity(row[1])) for row in rows]


async def find_similar_canonical_nodes(
    session: AsyncSession,
    tenant: TenantContext,
    query_embedding: List[float],
    *,
    cutoff: datetime | None = None,
    vertical: str | None = None,
    limit: int = 5,
) -> List[tuple[CanonicalNode, float]]:
    """Return top-`limit` RLS-visible `CanonicalNode` rows ranked by cosine similarity.

    Uses PostgreSQL 17 `pgvector` HNSW cosine distance (`embedding <=> :vec`) when
    bound to `postgresql`, falling back cleanly to SQLAlchemy `rls_visibility_filter`
    + Python `cosine_similarity()` on SQLite or if `pgvector` is unavailable.
    """
    if limit <= 0:
        return []
    norm_vertical = _normalize_vertical(vertical)

    if _dialect_name(session) == "postgresql" and query_embedding:
        try:
            ranked_ids = await _pgvector_find_similar_ids(
                session,
                tenant,
                query_embedding,
                cutoff=cutoff,
                vertical=norm_vertical,
                limit=limit,
            )
            if not ranked_ids:
                return []
            node_ids = [nid for nid, _ in ranked_ids]
            orm_stmt = select(CanonicalNode).where(
                CanonicalNode.id.in_(node_ids),
                rls_visibility_filter(CanonicalNode, tenant),
            )
            orm_by_id = {n.id: n for n in (await session.execute(orm_stmt)).scalars().all()}
            return [(orm_by_id[nid], sim) for nid, sim in ranked_ids if nid in orm_by_id]
        except Exception:
            # Savepoint rolled back cleanly; fall through to dialect-agnostic Python cosine ranking.
            pass

    stmt = select(CanonicalNode).where(rls_visibility_filter(CanonicalNode, tenant))
    if cutoff is not None:
        stmt = stmt.where(CanonicalNode.created_at >= cutoff)
    nodes = (await session.execute(stmt)).scalars().all()
    if norm_vertical is not None:
        nodes = [n for n in nodes if norm_vertical in (n.industry_verticals or [])]

    scored: List[tuple[CanonicalNode, float]] = [
        (node, float(cosine_similarity(query_embedding, node.embedding or [])) if query_embedding else 0.0)
        for node in nodes
    ]
    scored.sort(key=lambda pair: (-pair[1], pair[0].slug))
    return scored[:limit]


async def execute_age_subgraph_query(
    session: AsyncSession,
    open_cypher_sql: str,
    graph_name: str = "vectra_knowledge_graph",
) -> Dict[str, Any]:
    """Execute an Apache AGE openCypher SQL query on PostgreSQL with clean SQLite/fallback handling."""
    dialect = _dialect_name(session)
    if dialect != "postgresql":
        return {
            "execution_backend": "relational_fallback",
            "graph_name": graph_name,
            "row_count": 0,
            "rows": [],
            "reason": f"Apache AGE requires PostgreSQL dialect (active dialect: {dialect}).",
        }
    if not open_cypher_sql or not open_cypher_sql.strip():
        return {
            "execution_backend": "relational_fallback",
            "graph_name": graph_name,
            "row_count": 0,
            "rows": [],
            "reason": "Empty openCypher query.",
        }

    try:
        async with session.begin_nested():
            try:
                async with session.begin_nested():
                    await session.execute(text("LOAD 'age'"))
            except Exception:
                # Non-superuser roles (e.g. `vectra_app`) reuse AGE already loaded in the backend session.
                pass
            await session.execute(text('SET search_path = ag_catalog, "$user", public'))
            result = await session.execute(text(open_cypher_sql))
            rows = [
                {str(k): _decode_agtype(v) for k, v in dict(row._mapping).items()}
                for row in result.fetchall()
            ]
            await session.execute(text("SET search_path = public, ag_catalog"))
        return {
            "execution_backend": "apache_age",
            "graph_name": graph_name,
            "row_count": len(rows),
            "rows": rows,
        }
    except Exception as exc:
        return {
            "execution_backend": "relational_fallback",
            "graph_name": graph_name,
            "row_count": 0,
            "rows": [],
            "reason": f"Apache AGE unavailable or query fallback: {exc}",
        }


__all__ = [
    "execute_age_subgraph_query",
    "find_similar_canonical_nodes",
]
