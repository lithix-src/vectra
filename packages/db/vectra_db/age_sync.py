"""Apache AGE Knowledge Graph Synchronization (`packages/db/vectra_db/age_sync.py`).

Idempotently mirrors relational `canonical_nodes` and `associative_edges` into the
PostgreSQL 17 Apache AGE property graph (`vectra_knowledge_graph`) using `MERGE`,
enabling live 3-tier RLS-scoped openCypher queries while degrading gracefully to
`relational_fallback` on SQLite.
"""
from __future__ import annotations

import json
import re
from typing import Any, Dict, List

from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from .models import AssociativeEdge, CanonicalNode

DEFAULT_AGE_GRAPH = "vectra_knowledge_graph"
_SAFE_GRAPH_RE = re.compile(r"^[a-zA-Z_][a-zA-Z0-9_]*$")


def _dialect_name(session: AsyncSession) -> str:
    bind = session.get_bind()
    return str(getattr(getattr(bind, "dialect", None), "name", "unknown"))


def _cypher_str(value: Any) -> str:
    """Safely encode a Python string as a single-quoted openCypher literal (zero $$ breakout)."""
    raw = str(value or "").replace("$$", "").replace("\\", "\\\\").replace("'", "\\'")
    raw = raw.replace("\r", " ").replace("\n", " ")
    return f"'{raw}'"


def _cypher_str_list(values: List[Any] | None) -> str:
    items = [_cypher_str(v) for v in (values or []) if v is not None]
    return "[" + ", ".join(items) + "]"


def build_age_merge_node_sql(node: CanonicalNode, graph_name: str = DEFAULT_AGE_GRAPH) -> str:
    """Build an idempotent openCypher MERGE statement for a CanonicalNode vertex."""
    if not _SAFE_GRAPH_RE.match(graph_name):
        raise ValueError(f"Invalid Apache AGE graph name: {graph_name}")
    cypher = (
        f"MERGE (n:CanonicalNode {{id: {_cypher_str(node.id)}}}) "
        f"SET n.slug = {_cypher_str(node.slug)}, "
        f"n.title = {_cypher_str(node.title[:220])}, "
        f"n.visibility = {_cypher_str(node.visibility)}, "
        f"n.owner_org_id = {_cypher_str(node.owner_org_id)}, "
        f"n.owner_user_id = {_cypher_str(node.owner_user_id)}, "
        f"n.maturity_stage = {_cypher_str(node.maturity_stage)}, "
        f"n.industry_verticals = {_cypher_str_list(node.industry_verticals)} "
        "RETURN n"
    )
    return f"SELECT * FROM cypher('{graph_name}', $$ {cypher} $$) AS (v agtype);"


def build_age_merge_edge_sql(edge: AssociativeEdge, graph_name: str = DEFAULT_AGE_GRAPH) -> str:
    """Build an idempotent openCypher MERGE statement for an AssociativeEdge relationship."""
    if not _SAFE_GRAPH_RE.match(graph_name):
        raise ValueError(f"Invalid Apache AGE graph name: {graph_name}")
    weight = float(edge.weight if edge.weight is not None else 1.0)
    cypher = (
        f"MATCH (n:CanonicalNode {{id: {_cypher_str(edge.source_node_id)}}}), "
        f"(m:CanonicalNode {{id: {_cypher_str(edge.target_node_id)}}}) "
        f"MERGE (n)-[r:ASSOCIATIVE_EDGE {{id: {_cypher_str(edge.id)}}}]->(m) "
        f"SET r.relation_type = {_cypher_str(edge.relation_type)}, "
        f"r.weight = {weight:.3f}, "
        f"r.visibility = {_cypher_str(edge.visibility)}, "
        f"r.owner_org_id = {_cypher_str(edge.owner_org_id)}, "
        f"r.owner_user_id = {_cypher_str(edge.owner_user_id)} "
        "RETURN r"
    )
    return f"SELECT * FROM cypher('{graph_name}', $$ {cypher} $$) AS (e agtype);"


async def sync_age_knowledge_graph(
    session: AsyncSession,
    graph_name: str = DEFAULT_AGE_GRAPH,
) -> Dict[str, Any]:
    """Mirror `canonical_nodes` and `associative_edges` into Apache AGE on PostgreSQL 17."""
    if not _SAFE_GRAPH_RE.match(graph_name):
        raise ValueError(f"Invalid Apache AGE graph name: {graph_name}")

    dialect = _dialect_name(session)
    if dialect != "postgresql":
        return {
            "synced": False,
            "execution_backend": "relational_fallback",
            "graph_name": graph_name,
            "nodes_synced": 0,
            "edges_synced": 0,
            "reason": f"Apache AGE graph sync requires PostgreSQL dialect (active dialect: {dialect}).",
        }

    nodes = (await session.execute(select(CanonicalNode))).scalars().all()
    edges = (await session.execute(select(AssociativeEdge))).scalars().all()

    try:
        async with session.begin_nested():
            try:
                async with session.begin_nested():
                    await session.execute(text("LOAD 'age'"))
            except Exception:
                pass
            await session.execute(text('SET search_path = ag_catalog, "$user", public'))
            exists = (
                await session.execute(
                    text("SELECT 1 FROM ag_catalog.ag_graph WHERE name = :gname"),
                    {"gname": graph_name},
                )
            ).scalar_one_or_none()
            if not exists:
                await session.execute(text("SELECT create_graph(:gname)"), {"gname": graph_name})

            for node in nodes:
                await session.execute(text(build_age_merge_node_sql(node, graph_name)))
            for edge in edges:
                await session.execute(text(build_age_merge_edge_sql(edge, graph_name)))

            # Grant read access on AGE vertex/edge backing tables to non-superuser `vectra_app`
            try:
                async with session.begin_nested():
                    await session.execute(
                        text(
                            f"DO $$ BEGIN "
                            f"IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'vectra_app') THEN "
                            f"EXECUTE 'GRANT USAGE ON SCHEMA {graph_name} TO vectra_app'; "
                            f"EXECUTE 'GRANT SELECT ON ALL TABLES IN SCHEMA {graph_name} TO vectra_app'; "
                            f"EXECUTE 'GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA {graph_name} TO vectra_app'; "
                            f"END IF; END $$;"
                        )
                    )
            except Exception:
                pass
            await session.execute(text("SET search_path = public, ag_catalog"))

        return {
            "synced": True,
            "execution_backend": "apache_age",
            "graph_name": graph_name,
            "nodes_synced": len(nodes),
            "edges_synced": len(edges),
            "metadata": json.dumps({"nodes": len(nodes), "edges": len(edges)}),
        }
    except Exception as exc:
        return {
            "synced": False,
            "execution_backend": "relational_fallback",
            "graph_name": graph_name,
            "nodes_synced": 0,
            "edges_synced": 0,
            "reason": f"Apache AGE sync skipped: {exc}",
        }


__all__ = [
    "DEFAULT_AGE_GRAPH",
    "build_age_merge_edge_sql",
    "build_age_merge_node_sql",
    "sync_age_knowledge_graph",
]
