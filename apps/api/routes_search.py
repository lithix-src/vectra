"""RLS-Scoped Hybrid Semantic Knowledge Search & Latest Citation Timeline (`apps/api/routes_search.py`)."""
from __future__ import annotations

import re
from datetime import datetime, timezone
from typing import Any, Dict, List, Tuple

from auth import coerce_tenant_context, resolve_tenant_context
from fastapi import APIRouter, Depends, Query
from llm_runtime import embed_text_local_1536
from sqlalchemy import select
from vectra_db import (
    AssociativeEdge, CanonicalNode, ConsultantNote, NodeSource, TenantContext,
    compute_composite_score, cosine_similarity, deterministic_embedding_1536,
    rls_visibility_filter, tenant_session,
)

router = APIRouter()
_TOKEN_RE = re.compile(r"[a-z0-9]+")


def _normalize_dt(value: datetime | None) -> datetime:
    if value is None:
        return datetime.min.replace(tzinfo=timezone.utc)
    return value if value.tzinfo is not None else value.replace(tzinfo=timezone.utc)


def _trim_excerpt(text: str, query_lower: str, tokens: List[str], max_len: int = 220) -> str:
    clean = " ".join((text or "").split())
    if len(clean) <= max_len:
        return clean
    lower = clean.lower()
    pos = lower.find(query_lower) if query_lower else -1
    if pos < 0:
        pos = next((lower.find(t) for t in tokens if lower.find(t) >= 0), -1)
    if pos < 60:
        return clean[: max_len - 1].rstrip() + "…"
    start = max(0, pos - 48)
    end = min(len(clean), start + max_len - 2)
    return f"{'…' if start > 0 else ''}{clean[start:end].strip()}{'…' if end < len(clean) else ''}"


def _lexical_score_and_excerpt(
    query_lower: str,
    tokens: List[str],
    node: CanonicalNode,
    sources: List[NodeSource],
    note_text: str,
) -> Tuple[float, str]:
    title_lower = (node.title or "").lower()
    candidates: List[str] = [
        node.title or "", node.summary_executive or "", node.summary_technical or "",
        node.summary_contrarian or "", node.claim_production or "", node.claim_builder or "",
        node.claim_vendor or "", *[s.exact_quote or "" for s in sources],
        *[s.source_name or "" for s in sources], note_text or "",
    ]
    corpus_lower = " ".join(candidates).lower()

    score = 0.0
    if query_lower and query_lower in title_lower:
        score += 0.50
    elif query_lower and query_lower in corpus_lower:
        score += 0.30
    if tokens:
        score += 0.25 * (sum(1 for t in tokens if t in title_lower) / len(tokens))
        score += 0.35 * (sum(1 for t in tokens if t in corpus_lower) / len(tokens))

    best_field, best_rank = node.summary_executive or node.title or "", -1
    for field in candidates:
        if not field.strip():
            continue
        fl = field.lower()
        rank = (10 if (query_lower and query_lower in fl) else 0) + sum(1 for t in tokens if t in fl)
        if rank > best_rank:
            best_rank, best_field = rank, field
    return min(1.0, score), _trim_excerpt(best_field, query_lower, tokens)


@router.get("/api/knowledge/search")
async def search_knowledge_base(
    q: str = Query(default="", max_length=500),
    vertical: str = "All Verticals",
    limit: int = Query(default=8, ge=1, le=50),
    tenant_user_id: str = "erik",
    tenant_org_id: str = "vectra-advisory",
    tenant: TenantContext = Depends(resolve_tenant_context),
) -> Dict[str, Any]:
    """Hybrid semantic (1536-d cosine) + lexical RLS-scoped Knowledge Base search."""
    ctx = coerce_tenant_context(tenant, tenant_user_id, tenant_org_id)
    query_text = (q or "").strip()
    if not query_text:
        return {"query": "", "vertical": vertical, "embedding_mode": "none", "total_matches": 0, "results": []}

    embed_res = await embed_text_local_1536(query_text)
    query_vec = list(embed_res.get("embedding") or [])
    embedding_mode = str(embed_res.get("execution_mode", "deterministic_local_fallback"))

    query_lower = query_text.lower()
    raw_tokens = _TOKEN_RE.findall(query_lower)
    tokens = list(dict.fromkeys([t for t in raw_tokens if len(t) >= 2] or raw_tokens))

    async with tenant_session(ctx) as session:
        nodes_orm = (await session.execute(select(CanonicalNode).where(rls_visibility_filter(CanonicalNode, ctx)))).scalars().all()
        edges_orm = (await session.execute(select(AssociativeEdge).where(rls_visibility_filter(AssociativeEdge, ctx)))).scalars().all()
        sources_orm = (await session.execute(select(NodeSource).where(rls_visibility_filter(NodeSource, ctx)))).scalars().all()
        notes_orm = (await session.execute(select(ConsultantNote).where(rls_visibility_filter(ConsultantNote, ctx)))).scalars().all()

    sources_by_node: Dict[str, List[NodeSource]] = {}
    for src in sources_orm:
        sources_by_node.setdefault(src.node_id, []).append(src)
    notes_by_node = {n.node_id: (n.markdown_content or "") for n in notes_orm}
    incident_edges: Dict[str, List[Tuple[str, float]]] = {}
    for edge in edges_orm:
        incident_edges.setdefault(edge.source_node_id, []).append((edge.relation_type, edge.weight))
        incident_edges.setdefault(edge.target_node_id, []).append((edge.relation_type, edge.weight))

    matches: List[Dict[str, Any]] = []
    for node in nodes_orm:
        verticals = list(node.industry_verticals or [])
        if vertical and vertical != "All Verticals" and vertical not in verticals:
            continue
        node_srcs = sources_by_node.get(node.id, [])
        node_emb = node.embedding or deterministic_embedding_1536(f"{node.title} {node.summary_executive}")
        sim_score = max(0.0, min(1.0, float(cosine_similarity(query_vec, node_emb))))
        lex_score, excerpt = _lexical_score_and_excerpt(
            query_lower, tokens, node, node_srcs, notes_by_node.get(node.id, "")
        )
        if lex_score <= 0.0 and sim_score < 0.12:
            continue

        score_info = compute_composite_score(
            sources=[(s.authority_tier, s.published_at) for s in node_srcs],
            incident_edges=incident_edges.get(node.id, []),
            consultant_weight=node.consultant_weight,
            base_signal_score=node.base_signal_score,
        )
        latest_dt = max((_normalize_dt(s.published_at) for s in node_srcs), default=None)
        matches.append(
            {
                "node_id": node.id,
                "slug": node.slug,
                "title": node.title,
                "composite_score": score_info["composite_score"],
                "similarity_score": round(sim_score, 4),
                "hybrid_score": round(min(1.0, 0.45 * sim_score + 0.55 * lex_score), 4),
                "matched_excerpt": excerpt,
                "latest_source_at": latest_dt.isoformat() if latest_dt is not None else None,
                "industry_verticals": verticals,
                "maturity_stage": node.maturity_stage,
            }
        )

    matches.sort(key=lambda r: (r["hybrid_score"], r["similarity_score"], r["composite_score"]), reverse=True)
    return {
        "query": query_text,
        "vertical": vertical,
        "embedding_mode": embedding_mode,
        "total_matches": len(matches),
        "results": matches[:limit],
    }


@router.get("/api/knowledge/timeline")
async def get_knowledge_timeline(
    vertical: str = "All Verticals",
    limit: int = Query(default=20, ge=1, le=100),
    tenant_user_id: str = "erik",
    tenant_org_id: str = "vectra-advisory",
    tenant: TenantContext = Depends(resolve_tenant_context),
) -> Dict[str, Any]:
    """Return chronologically ordered latest knowledge citations (`published_at` DESC) within tenant RLS."""
    ctx = coerce_tenant_context(tenant, tenant_user_id, tenant_org_id)
    async with tenant_session(ctx) as session:
        stmt = (
            select(NodeSource, CanonicalNode)
            .join(CanonicalNode, NodeSource.node_id == CanonicalNode.id)
            .where(rls_visibility_filter(NodeSource, ctx), rls_visibility_filter(CanonicalNode, ctx))
            .order_by(NodeSource.published_at.desc())
        )
        rows = (await session.execute(stmt)).all()

    filtered = [
        (src, node) for src, node in rows
        if not vertical or vertical == "All Verticals" or vertical in (node.industry_verticals or [])
    ]
    filtered.sort(key=lambda pair: _normalize_dt(pair[0].published_at), reverse=True)
    items = [
        {
            "source_id": src.id,
            "node_id": node.id,
            "node_title": node.title,
            "node_slug": node.slug,
            "source_name": src.source_name,
            "source_type": src.source_type,
            "author_handle": src.author_handle,
            "authority_tier": src.authority_tier,
            "provenance_license": src.provenance_license,
            "direct_url": src.direct_url,
            "exact_quote": src.exact_quote,
            "published_at": _normalize_dt(src.published_at).isoformat() if src.published_at else None,
        }
        for src, node in filtered[:limit]
    ]
    return {"vertical": vertical, "count": len(items), "items": items}


__all__ = ["get_knowledge_timeline", "router", "search_knowledge_base"]
