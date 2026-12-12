"""Public Enterprise Collector Packs, Schedules & Custom Signal Ingestion Routes (`apps/api/routes_collectors.py`)."""
from __future__ import annotations

from typing import Any, Dict

from auth import coerce_tenant_context, resolve_tenant_context
from fastapi import APIRouter, Depends, HTTPException
from schemas import CollectorScheduleUpdateRequest, CustomSignalIngestRequest
from tasks import configure_collector_schedule, get_collector_schedule_status, run_collector_pack
from vectra_db import TenantContext
from worker import (
    IngestItemPayload,
    cluster_and_attach_source_activity,
    collect_public_enterprise_feeds_activity,
)

router = APIRouter()


@router.get("/api/collectors/packs")
async def get_collector_packs_endpoint(
    tenant: TenantContext = Depends(resolve_tenant_context),
) -> Dict[str, Any]:
    """Return curated Public Enterprise Intelligence collector packs and their worker schedules."""
    _ = tenant
    return get_collector_schedule_status()


@router.post("/api/collectors/schedule")
async def update_collector_schedule_endpoint(
    req: CollectorScheduleUpdateRequest,
    tenant_user_id: str = "erik",
    tenant_org_id: str = "vectra-advisory",
    tenant: TenantContext = Depends(resolve_tenant_context),
) -> Dict[str, Any]:
    """Configure collector pack polling interval and optionally trigger an immediate run."""
    ctx = coerce_tenant_context(tenant, tenant_user_id, tenant_org_id)
    try:
        updated_sched = configure_collector_schedule(
            req.pack_id, interval_minutes=req.interval_minutes, enabled=req.enabled
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    run_result = None
    if req.run_immediately:
        run_result = await run_collector_pack(
            pack_id=req.pack_id,
            owner_user_id=ctx.user_id,
            owner_org_id=ctx.org_id,
            allow_live_http=req.allow_live_http,
        )
    return {"schedule": updated_sched, "run_result": run_result}


@router.post("/api/collectors/run")
async def run_public_enterprise_collectors(
    collector_tier: str = "all",
    tenant_user_id: str = "erik",
    tenant_org_id: str = "vectra-advisory",
    tenant: TenantContext = Depends(resolve_tenant_context),
) -> Dict[str, Any]:
    """Trigger Fortune 500 Eng Blogs, SEC EDGAR 10-K/8-K, and NIST/EU AI Act/FDA collectors."""
    ctx = coerce_tenant_context(tenant, tenant_user_id, tenant_org_id)
    return await collect_public_enterprise_feeds_activity(
        collector_tier=collector_tier, owner_user_id=ctx.user_id
    )


@router.post("/api/signals/ingest")
async def ingest_custom_signal(
    req: CustomSignalIngestRequest,
    tenant_user_id: str = "erik",
    tenant_org_id: str = "vectra-advisory",
    tenant: TenantContext = Depends(resolve_tenant_context),
) -> Dict[str, Any]:
    """Ingest a custom interactive field signal and cluster into 14-day Canonical Nodes."""
    ctx = coerce_tenant_context(tenant, tenant_user_id, tenant_org_id)
    payload = IngestItemPayload(
        title=req.title,
        exact_quote=req.exact_quote,
        direct_url=req.direct_url,
        source_type=req.source_type,
        source_name=req.source_name,
        author_handle=req.author_handle,
        authority_tier=req.authority_tier,
        provenance_license=req.provenance_license,
        visibility=req.visibility,
        owner_user_id=ctx.user_id,
        owner_org_id=ctx.org_id,
        industry_verticals=req.industry_verticals,
    )
    res = await cluster_and_attach_source_activity(payload)
    return {"status": "ingested", "cluster_result": res}


__all__ = [
    "get_collector_packs_endpoint",
    "ingest_custom_signal",
    "router",
    "run_public_enterprise_collectors",
    "update_collector_schedule_endpoint",
]
