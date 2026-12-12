"""Sovereign Local LLM & Zero-Trust MCP Gateway HTTP Routes (`apps/api/routes_llm_mcp.py`)."""
from __future__ import annotations

from typing import Any, Dict

from auth import coerce_tenant_context, resolve_tenant_context
from fastapi import APIRouter, Depends, HTTPException
from llm_runtime import (
    CommercialModelPolicyError,
    LocalLLMConfig,
    embed_text_local_1536,
    probe_local_llm_status,
    set_active_llm_config,
)
from mcp_gateway import (
    MCPGatewayPolicyConfig,
    MCPJsonRpcRequest,
    MCPPolicyViolationError,
    MCPServerDefinition,
)
from mcp_tools import mcp_gateway
from schemas import LocalEmbedRequest
from vectra_db import TenantContext

router = APIRouter()


@router.get("/api/llm/status")
async def get_local_llm_runtime_status(
    tenant: TenantContext = Depends(resolve_tenant_context),
) -> Dict[str, Any]:
    """Probe the active Sovereign Local LLM & Embedding runtime."""
    _ = tenant
    return await probe_local_llm_status()


@router.post("/api/llm/config")
async def update_local_llm_runtime_config(
    req: LocalLLMConfig,
    tenant: TenantContext = Depends(resolve_tenant_context),
) -> Dict[str, Any]:
    """Update active local LLM provider/model while blocking commercial cloud endpoints."""
    _ = tenant
    try:
        updated = set_active_llm_config(req)
    except CommercialModelPolicyError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return await probe_local_llm_status(updated)


@router.post("/api/llm/embed")
async def create_local_embedding(
    req: LocalEmbedRequest,
    tenant: TenantContext = Depends(resolve_tenant_context),
) -> Dict[str, Any]:
    """Compute a 1536-d vector embedding using the configured local embedding model."""
    _ = tenant
    return await embed_text_local_1536(req.text)


@router.get("/api/mcp/status")
async def get_mcp_gateway_status(
    tenant_user_id: str = "erik",
    tenant_org_id: str = "vectra-advisory",
    tenant: TenantContext = Depends(resolve_tenant_context),
) -> Dict[str, Any]:
    """Return Zero-Trust MCP Gateway policy, registered MCP servers/tools, and tenant-scoped audit log."""
    ctx = coerce_tenant_context(tenant, tenant_user_id, tenant_org_id)
    return mcp_gateway.get_status(tenant_user_id=ctx.user_id, tenant_org_id=ctx.org_id)


@router.post("/api/mcp/policy")
async def update_mcp_gateway_policy(
    req: MCPGatewayPolicyConfig,
    tenant_user_id: str = "erik",
    tenant_org_id: str = "vectra-advisory",
    tenant: TenantContext = Depends(resolve_tenant_context),
) -> Dict[str, Any]:
    """Update Zero-Trust MCP Gateway policy (rejects weakening zero-trust invariants)."""
    ctx = coerce_tenant_context(tenant, tenant_user_id, tenant_org_id)
    try:
        mcp_gateway.update_policy(req)
    except MCPPolicyViolationError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return mcp_gateway.get_status(tenant_user_id=ctx.user_id, tenant_org_id=ctx.org_id)


@router.post("/api/mcp/servers")
async def register_mcp_server(
    req: MCPServerDefinition,
    tenant_user_id: str = "erik",
    tenant_org_id: str = "vectra-advisory",
    tenant: TenantContext = Depends(resolve_tenant_context),
) -> Dict[str, Any]:
    """Register or update an MCP server definition (blocks unproxied stdio transport)."""
    ctx = coerce_tenant_context(tenant, tenant_user_id, tenant_org_id)
    try:
        mcp_gateway.register_or_update_server(req)
    except MCPPolicyViolationError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return mcp_gateway.get_status(tenant_user_id=ctx.user_id, tenant_org_id=ctx.org_id)


@router.post("/api/mcp/rpc")
async def handle_mcp_jsonrpc_endpoint(
    req: MCPJsonRpcRequest,
    tenant_user_id: str = "erik",
    tenant_org_id: str = "vectra-advisory",
    tenant: TenantContext = Depends(resolve_tenant_context),
) -> Dict[str, Any]:
    """Execute a Zero-Trust Model Context Protocol (MCP) JSON-RPC 2.0 request."""
    ctx = coerce_tenant_context(tenant, tenant_user_id, tenant_org_id)
    try:
        return await mcp_gateway.handle_jsonrpc(req, tenant_user_id=ctx.user_id, tenant_org_id=ctx.org_id)
    except MCPPolicyViolationError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc


__all__ = [
    "create_local_embedding",
    "get_local_llm_runtime_status",
    "get_mcp_gateway_status",
    "handle_mcp_jsonrpc_endpoint",
    "register_mcp_server",
    "router",
    "update_local_llm_runtime_config",
    "update_mcp_gateway_policy",
]
