"""Model Ecosystem Context API Routes (`apps/api/routes_models.py`).

Exposes curated, tenant-configurable, keyless-refreshable Popular Business Models
and Top 3 OSS Models for contextualizing Knowledge Library, Co-Pilot Briefs,
Saved Reports, `.pptx`/`.md` exports, and Boardroom Mode.
"""
from __future__ import annotations

from typing import Any, Dict

from auth import coerce_tenant_context, resolve_tenant_context
from fastapi import APIRouter, Depends
from model_ecosystem import (
    MODEL_CONTEXT_PRESETS,
    ModelEcosystemRefreshRequest,
    ModelEcosystemUpdateRequest,
    get_model_ecosystem,
    refresh_model_ecosystem_feeds,
    save_model_ecosystem,
)
from vectra_db import TenantContext

router = APIRouter()


def _serialize_ecosystem_payload(ctx: TenantContext, models: list) -> Dict[str, Any]:
    business = [m.model_dump() for m in models if m.category == "business"]
    oss_top3 = [m.model_dump() for m in models if m.category == "oss_top3"][:3]
    return {
        "tenant": {"user_id": ctx.user_id, "org_id": ctx.org_id},
        "presets": MODEL_CONTEXT_PRESETS,
        "business_models": business,
        "oss_top3_models": oss_top3,
        "all_models": [m.model_dump() for m in models],
        "sovereign_runtime_note": (
            "Business models are tracked strictly as advisory contextualization targets; "
            "VECTRA inference remains 100% sovereign local OSS (VECTRA_BLOCK_COMMERCIAL_LLMS=true)."
        ),
    }


@router.get("/api/models/ecosystem")
async def get_model_ecosystem_endpoint(
    tenant_user_id: str = "erik",
    tenant_org_id: str = "vectra-advisory",
    tenant: TenantContext = Depends(resolve_tenant_context),
) -> Dict[str, Any]:
    """Return Popular Business Models and Top 3 OSS Models for contextualization (no API keys required)."""
    ctx = coerce_tenant_context(tenant, tenant_user_id, tenant_org_id)
    models = get_model_ecosystem(ctx)
    return _serialize_ecosystem_payload(ctx, models)


@router.put("/api/models/ecosystem")
async def update_model_ecosystem_endpoint(
    req: ModelEcosystemUpdateRequest,
    tenant_user_id: str = "erik",
    tenant_org_id: str = "vectra-advisory",
    tenant: TenantContext = Depends(resolve_tenant_context),
) -> Dict[str, Any]:
    """Persist tenant-customized Business and Top 3 OSS model context profiles."""
    ctx = coerce_tenant_context(tenant, tenant_user_id, tenant_org_id)
    saved = save_model_ecosystem(ctx, req.models)
    return _serialize_ecosystem_payload(ctx, saved)


@router.post("/api/models/ecosystem/refresh")
async def refresh_model_ecosystem_endpoint(
    req: ModelEcosystemRefreshRequest | None = None,
    tenant_user_id: str = "erik",
    tenant_org_id: str = "vectra-advisory",
    tenant: TenantContext = Depends(resolve_tenant_context),
) -> Dict[str, Any]:
    """Refresh model release signals from keyless public RSS/Atom feeds with curated fallback."""
    ctx = coerce_tenant_context(tenant, tenant_user_id, tenant_org_id)
    allow_live = bool(req.allow_live_http) if req is not None else False
    return await refresh_model_ecosystem_feeds(ctx, allow_live_http=allow_live)


__all__ = [
    "get_model_ecosystem_endpoint",
    "refresh_model_ecosystem_endpoint",
    "router",
    "update_model_ecosystem_endpoint",
]
