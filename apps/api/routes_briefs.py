"""Tenant-Isolated Persistent Agent Brief History Routes (`apps/api/routes_briefs.py`).

Persists generated Subgraph Co-Pilot briefs per `(org_id, user_id)` tenant inside
`VectraStateStore` (Redis or atomic JSON fallback), allowing instant replay,
auditability, and single-brief deletion without cross-tenant leakage.
"""
from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List

from auth import coerce_tenant_context, resolve_tenant_context
from fastapi import APIRouter, Depends, HTTPException, Query
from state_store import get_state_store
from vectra_db import TenantContext

router = APIRouter()
MAX_BRIEFS_PER_TENANT = 25


def _history_namespace(ctx: TenantContext) -> str:
    return f"brief_history:{ctx.org_id}:{ctx.user_id}"


def save_brief_to_history(
    *,
    ctx: TenantContext,
    question: str,
    variant_lens: str,
    industry_vertical: str,
    node_ids: List[str],
    response_payload: Dict[str, Any],
) -> Dict[str, Any]:
    """Persist a generated Agent Brief under the caller's tenant-isolated namespace."""
    record = {
        "brief_id": f"brief-{uuid.uuid4().hex[:10]}",
        "question": question.strip(),
        "variant_lens": variant_lens,
        "industry_vertical": industry_vertical,
        "node_ids": list(node_ids),
        "created_at": datetime.now(timezone.utc).isoformat(),
        "owner_user_id": ctx.user_id,
        "owner_org_id": ctx.org_id,
        "response": response_payload,
    }
    get_state_store().prepend_list(
        _history_namespace(ctx),
        record,
        max_items=MAX_BRIEFS_PER_TENANT,
    )
    return record


@router.get("/api/copilot/history")
async def list_copilot_brief_history(
    limit: int = Query(default=15, ge=1, le=MAX_BRIEFS_PER_TENANT),
    tenant_user_id: str = "erik",
    tenant_org_id: str = "vectra-advisory",
    tenant: TenantContext = Depends(resolve_tenant_context),
) -> Dict[str, Any]:
    """Return the active tenant's persisted Agent Briefs (newest first)."""
    ctx = coerce_tenant_context(tenant, tenant_user_id, tenant_org_id)
    items = get_state_store().get_list(_history_namespace(ctx))
    scoped = [
        entry
        for entry in items
        if isinstance(entry, dict)
        and entry.get("owner_user_id") == ctx.user_id
        and entry.get("owner_org_id") == ctx.org_id
    ]
    return {
        "tenant": {"user_id": ctx.user_id, "org_id": ctx.org_id},
        "count": len(scoped[:limit]),
        "total": len(scoped),
        "items": scoped[:limit],
    }


@router.delete("/api/copilot/history/{brief_id}")
async def delete_copilot_brief_history_item(
    brief_id: str,
    tenant_user_id: str = "erik",
    tenant_org_id: str = "vectra-advisory",
    tenant: TenantContext = Depends(resolve_tenant_context),
) -> Dict[str, Any]:
    """Delete a specific saved Agent Brief owned by the active tenant."""
    ctx = coerce_tenant_context(tenant, tenant_user_id, tenant_org_id)
    ns = _history_namespace(ctx)
    store = get_state_store()
    existing = store.get_list(ns)
    kept = [
        entry
        for entry in existing
        if not (isinstance(entry, dict) and entry.get("brief_id") == brief_id)
    ]
    if len(kept) == len(existing):
        raise HTTPException(status_code=404, detail=f"Brief {brief_id} not found in tenant history")
    store.set_namespace(ns, kept)
    return {"status": "deleted", "brief_id": brief_id, "remaining": len(kept)}


__all__ = [
    "MAX_BRIEFS_PER_TENANT",
    "delete_copilot_brief_history_item",
    "list_copilot_brief_history",
    "router",
    "save_brief_to_history",
]
