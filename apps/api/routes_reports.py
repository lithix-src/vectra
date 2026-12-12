"""Tenant-Isolated Saveable Prompted Reports API (`apps/api/routes_reports.py`).

Enables users to save, review, edit, regenerate, and delete reusable complex
reporting entries (`SavedReport`) whose output and deliverables (Slides, Memo,
Boardroom) dynamically reflect each report's exact prompt, scheme, and scope.
"""
from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List

from auth import coerce_tenant_context, resolve_tenant_context
from fastapi import APIRouter, Depends, HTTPException, Query
from model_ecosystem import get_model_ecosystem, resolve_model_context_profiles
from report_synthesis import detect_report_scheme
from routes_copilot_deliverables import run_copilot_synthesis_for_tenant
from schemas import CopilotQueryRequest, SaveReportRequest, UpdateReportRequest
from state_store import get_state_store
from vectra_db import TenantContext

router = APIRouter()
MAX_REPORTS_PER_TENANT = 40


def _reports_namespace(ctx: TenantContext) -> str:
    return f"saved_reports:{ctx.org_id}:{ctx.user_id}"


def _derive_default_title(prompt: str) -> str:
    clean = " ".join((prompt or "").split()).strip()
    if not clean:
        return "Custom Intelligence Report"
    return clean[:68].rstrip(" .,;:") + ("…" if len(clean) > 68 else "")


@router.get("/api/reports")
async def list_saved_reports(
    limit: int = Query(default=30, ge=1, le=MAX_REPORTS_PER_TENANT),
    tenant_user_id: str = "erik",
    tenant_org_id: str = "vectra-advisory",
    tenant: TenantContext = Depends(resolve_tenant_context),
) -> Dict[str, Any]:
    """List all saved prompted reports for the active tenant (most recently updated first)."""
    ctx = coerce_tenant_context(tenant, tenant_user_id, tenant_org_id)
    items = get_state_store().get_list(_reports_namespace(ctx))
    scoped = [
        r for r in items
        if isinstance(r, dict)
        and r.get("owner_user_id") == ctx.user_id
        and r.get("owner_org_id") == ctx.org_id
    ]
    return {
        "tenant": {"user_id": ctx.user_id, "org_id": ctx.org_id},
        "count": len(scoped[:limit]),
        "total": len(scoped),
        "items": scoped[:limit],
    }


@router.post("/api/reports")
async def create_saved_report(
    req: SaveReportRequest,
    tenant_user_id: str = "erik",
    tenant_org_id: str = "vectra-advisory",
    tenant: TenantContext = Depends(resolve_tenant_context),
) -> Dict[str, Any]:
    """Save a prompted report entry (reusing provided synthesis or generating fresh synthesis)."""
    ctx = coerce_tenant_context(tenant, tenant_user_id, tenant_org_id)
    prompt = req.prompt.strip()
    if not prompt:
        raise HTTPException(status_code=400, detail="Report prompt cannot be empty.")

    scheme = detect_report_scheme(prompt, req.report_scheme)
    _, normalized_models, _ = resolve_model_context_profiles(req.model_context, get_model_ecosystem(ctx))
    if req.synthesis is not None:
        synthesis_payload = req.synthesis.model_dump()
    else:
        generated = await run_copilot_synthesis_for_tenant(
            req=CopilotQueryRequest(
                node_ids=req.node_ids,
                question=prompt,
                variant_lens=req.variant_lens,
                industry_vertical=req.industry_vertical,
                model_context=normalized_models,
            ),
            ctx=ctx,
            explicit_scheme=scheme,
            record_history=True,
        )
        synthesis_payload = generated.model_dump()

    now_iso = datetime.now(timezone.utc).isoformat()
    record: Dict[str, Any] = {
        "report_id": f"report-{uuid.uuid4().hex[:10]}",
        "title": (req.title or "").strip() or _derive_default_title(prompt),
        "prompt": prompt,
        "report_scheme": scheme,
        "variant_lens": req.variant_lens,
        "industry_vertical": req.industry_vertical,
        "node_ids": list(req.node_ids),
        "model_context": normalized_models,
        "created_at": now_iso,
        "updated_at": now_iso,
        "owner_user_id": ctx.user_id,
        "owner_org_id": ctx.org_id,
        "synthesis": synthesis_payload,
    }
    get_state_store().prepend_list(
        _reports_namespace(ctx),
        record,
        max_items=MAX_REPORTS_PER_TENANT,
    )
    return record


@router.patch("/api/reports/{report_id}")
async def update_saved_report(
    report_id: str,
    req: UpdateReportRequest,
    tenant_user_id: str = "erik",
    tenant_org_id: str = "vectra-advisory",
    tenant: TenantContext = Depends(resolve_tenant_context),
) -> Dict[str, Any]:
    """Update a saved report's metadata/prompt and optionally regenerate its full synthesis."""
    ctx = coerce_tenant_context(tenant, tenant_user_id, tenant_org_id)
    ns = _reports_namespace(ctx)
    store = get_state_store()
    items = store.get_list(ns)

    target_idx = next(
        (
            idx for idx, entry in enumerate(items)
            if isinstance(entry, dict)
            and entry.get("report_id") == report_id
            and entry.get("owner_user_id") == ctx.user_id
            and entry.get("owner_org_id") == ctx.org_id
        ),
        None,
    )
    if target_idx is None:
        raise HTTPException(status_code=404, detail=f"Saved report {report_id} not found")

    updated = dict(items[target_idx])
    if req.title is not None and req.title.strip():
        updated["title"] = req.title.strip()
    if req.prompt is not None and req.prompt.strip():
        updated["prompt"] = req.prompt.strip()
    if req.variant_lens is not None:
        updated["variant_lens"] = req.variant_lens
    if req.industry_vertical is not None:
        updated["industry_vertical"] = req.industry_vertical
    if req.node_ids is not None:
        updated["node_ids"] = list(req.node_ids)
    if req.model_context is not None:
        _, norm_models, _ = resolve_model_context_profiles(req.model_context, get_model_ecosystem(ctx))
        updated["model_context"] = norm_models
    prompt_updated = bool(req.prompt is not None and req.prompt.strip())
    if req.report_scheme is not None:
        updated["report_scheme"] = detect_report_scheme(
            str(updated.get("prompt", "")),
            req.report_scheme,
        )
    elif prompt_updated:
        updated["report_scheme"] = detect_report_scheme(
            str(updated.get("prompt", "")),
            None,
        )
    else:
        updated["report_scheme"] = detect_report_scheme(
            str(updated.get("prompt", "")),
            str(updated.get("report_scheme", "custom")),
        )

    if req.regenerate:
        generated = await run_copilot_synthesis_for_tenant(
            req=CopilotQueryRequest(
                node_ids=list(updated.get("node_ids") or []),
                question=str(updated["prompt"]),
                variant_lens=updated["variant_lens"],
                industry_vertical=str(updated.get("industry_vertical", "All Verticals")),
                model_context=list(updated.get("model_context") or []),
            ),
            ctx=ctx,
            explicit_scheme=updated["report_scheme"],
            record_history=True,
        )
        updated["synthesis"] = generated.model_dump()

    updated["updated_at"] = datetime.now(timezone.utc).isoformat()
    remaining = [entry for idx, entry in enumerate(items) if idx != target_idx]
    store.set_namespace(ns, [updated, *remaining][:MAX_REPORTS_PER_TENANT])
    return updated


@router.delete("/api/reports/{report_id}")
async def delete_saved_report(
    report_id: str,
    tenant_user_id: str = "erik",
    tenant_org_id: str = "vectra-advisory",
    tenant: TenantContext = Depends(resolve_tenant_context),
) -> Dict[str, Any]:
    """Delete a saved report owned by the active tenant."""
    ctx = coerce_tenant_context(tenant, tenant_user_id, tenant_org_id)
    ns = _reports_namespace(ctx)
    store = get_state_store()
    existing = store.get_list(ns)
    kept = [
        entry for entry in existing
        if not (
            isinstance(entry, dict)
            and entry.get("report_id") == report_id
            and entry.get("owner_user_id") == ctx.user_id
            and entry.get("owner_org_id") == ctx.org_id
        )
    ]
    if len(kept) == len(existing):
        raise HTTPException(status_code=404, detail=f"Saved report {report_id} not found")
    store.set_namespace(ns, kept)
    return {"status": "deleted", "report_id": report_id, "remaining": len(kept)}


__all__ = [
    "MAX_REPORTS_PER_TENANT",
    "create_saved_report",
    "delete_saved_report",
    "list_saved_reports",
    "router",
    "update_saved_report",
]
