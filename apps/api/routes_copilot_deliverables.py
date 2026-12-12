"""Subgraph Co-Pilot RAG, Boardroom Session & Executive Deliverable Routes (`apps/api/routes_copilot_deliverables.py`)."""
from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List

from auth import coerce_tenant_context, resolve_tenant_context
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from graph_service import build_rls_graph_payload
from llm_runtime import CopilotLLMGeneration, generate_local_rag_synthesis
from mcp_tools import mcp_gateway
from model_ecosystem import (
    format_model_context_guidance,
    get_model_ecosystem,
    resolve_model_context_profiles,
)
from pptx_generator import build_subgraph_pptx
from report_synthesis import build_prompted_report_fallback
from routes_briefs import save_brief_to_history
from schemas import (
    CopilotCitationRef,
    CopilotQueryRequest,
    CopilotStructuredResponse,
    CreatePresentationSessionRequest,
    ExportPptxRequest,
)
from state_store import get_state_store
from vectra_db import TenantContext

router = APIRouter()
_PRESENTATION_NAMESPACE = "presentation_sessions"


async def run_copilot_synthesis_for_tenant(
    *,
    req: CopilotQueryRequest,
    ctx: TenantContext,
    explicit_scheme: str | None = None,
    record_history: bool = True,
) -> CopilotStructuredResponse:
    """Assemble prompt-responsive RAG context strictly via the Zero-Trust MCP Gateway."""
    mcp_envelope = await mcp_gateway.build_rag_mcp_envelope(
        node_ids=req.node_ids,
        vertical=req.industry_vertical,
        tenant_user_id=ctx.user_id,
        tenant_org_id=ctx.org_id,
    )
    selected_nodes = mcp_envelope.payload["nodes"]
    selected_edges = mcp_envelope.payload["edges"]
    citations = [CopilotCitationRef(**c) for c in mcp_envelope.payload["citations"]]

    lens_label = {
        "c_suite": "C-Suite ROI, Capital Allocation & Regulatory Exposure",
        "cto": "CTO Architecture, p99 Latency, KV-Cache & Data-Tier Topology",
        "contrarian": "Contrarian Skeptic — Failure Modes, Vendor Hype vs. Production Reality",
    }.get(req.variant_lens, "Executive Synthesis")

    notes_included = [
        f"Consultant Note ({ctx.user_id}) on '{note['node_title']}': {note['consultant_note']}"
        for note in mcp_envelope.payload["notes"]
    ]

    model_profiles, normalized_models, model_label = resolve_model_context_profiles(
        req.model_context, get_model_ecosystem(ctx)
    )
    model_guidance = format_model_context_guidance(model_profiles)

    fallback_gen, detected_scheme, ranked_nodes, ranked_citations = build_prompted_report_fallback(
        question=req.question,
        variant_lens=req.variant_lens,
        selected_nodes=selected_nodes,
        citations=citations,
        notes_included=notes_included,
        explicit_scheme=explicit_scheme,
        model_profiles=model_profiles,
        model_context_label=model_label if model_profiles else "",
    )

    rag_result = await generate_local_rag_synthesis(
        question=req.question,
        variant_lens=req.variant_lens,
        lens_label=lens_label,
        selected_nodes=ranked_nodes,
        selected_edges=selected_edges,
        citations_summary=[c.model_dump() for c in ranked_citations],
        notes_included=notes_included,
        fallback_generation=fallback_gen,
        mcp_envelope=mcp_envelope,
        report_scheme=detected_scheme,
        model_context_block=model_guidance,
        model_context_label=model_label if model_profiles else "",
    )
    gen: CopilotLLMGeneration = rag_result["generation"]

    result = CopilotStructuredResponse(
        executive_answer=gen.executive_answer,
        architectural_implications=gen.architectural_implications,
        contrarian_risks=gen.contrarian_risks,
        recommended_90_day_actions=gen.recommended_90_day_actions,
        citations_used=ranked_citations[:8],
        subgraph_node_count=len(ranked_nodes),
        subgraph_edge_count=len(selected_edges),
        llm_provider=rag_result["llm_provider"],
        llm_model=rag_result["llm_model"],
        execution_mode=rag_result["execution_mode"],
        commercial_models_blocked=rag_result["commercial_models_blocked"],
        mcp_mediated=True,
        mcp_tools_invoked=mcp_envelope.tools_invoked,
        mcp_audit_ids=mcp_envelope.audit_ids,
        model_context=normalized_models,
        latency_ms=rag_result["latency_ms"],
    )
    if record_history:
        save_brief_to_history(
            ctx=ctx,
            question=req.question,
            variant_lens=req.variant_lens,
            industry_vertical=req.industry_vertical,
            node_ids=[n["id"] for n in ranked_nodes],
            response_payload=result.model_dump(),
        )
    return result


@router.post("/api/copilot/query", response_model=CopilotStructuredResponse)
async def query_subgraph_copilot(
    req: CopilotQueryRequest,
    tenant_user_id: str = "erik",
    tenant_org_id: str = "vectra-advisory",
    tenant: TenantContext = Depends(resolve_tenant_context),
) -> CopilotStructuredResponse:
    """Assemble RAG context strictly via the Zero-Trust MCP Gateway (zero direct model DB access)."""
    ctx = coerce_tenant_context(tenant, tenant_user_id, tenant_org_id)
    return await run_copilot_synthesis_for_tenant(req=req, ctx=ctx, record_history=True)


@router.post("/api/present/session")
async def create_presentation_session(
    req: CreatePresentationSessionRequest,
    tenant_user_id: str = "erik",
    tenant_org_id: str = "vectra-advisory",
    tenant: TenantContext = Depends(resolve_tenant_context),
) -> Dict[str, Any]:
    ctx = coerce_tenant_context(tenant, tenant_user_id, tenant_org_id)
    graph = await build_rls_graph_payload(tenant=ctx, vertical="All Verticals")
    selected_set = set(req.node_ids)
    nodes = [n for n in graph["nodes"] if n["id"] in selected_set] if selected_set else graph["nodes"]
    node_ids_set = {n["id"] for n in nodes}
    edges = [
        e for e in graph["edges"] if e["source_node_id"] in node_ids_set and e["target_node_id"] in node_ids_set
    ]

    model_profiles, normalized_models, model_label = resolve_model_context_profiles(
        req.model_context, get_model_ecosystem(ctx)
    )
    session_id = f"boardroom-{uuid.uuid4().hex[:16]}"
    payload = {
        "session_id": session_id,
        "owner_user_id": ctx.user_id,
        "owner_org_id": ctx.org_id,
        "title": req.title,
        "variant_lens": req.variant_lens,
        "industry_vertical": req.industry_vertical,
        "copilot_synthesis": req.copilot_synthesis,
        "report_scheme": req.report_scheme,
        "report_prompt": req.report_prompt,
        "key_findings": list(req.key_findings),
        "risks": list(req.risks),
        "actions_90_day": list(req.actions_90_day),
        "model_context": normalized_models,
        "model_context_label": model_label if model_profiles else None,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "nodes": nodes,
        "edges": edges,
    }
    get_state_store().set_item(_PRESENTATION_NAMESPACE, session_id, payload, max_items=128)
    return payload


@router.get("/api/present/{session_id}")
async def get_presentation_session(
    session_id: str,
    tenant_user_id: str = "erik",
    tenant_org_id: str = "vectra-advisory",
    tenant: TenantContext = Depends(resolve_tenant_context),
) -> Dict[str, Any]:
    ctx = coerce_tenant_context(tenant, tenant_user_id, tenant_org_id)
    persisted = get_state_store().get_item(_PRESENTATION_NAMESPACE, session_id, None)
    if (
        not isinstance(persisted, dict)
        or persisted.get("owner_user_id") != ctx.user_id
        or persisted.get("owner_org_id") != ctx.org_id
    ):
        raise HTTPException(status_code=404, detail=f"Presentation session {session_id} not found")
    return persisted


@router.post("/api/export/pptx")
async def export_pptx_deck(
    req: ExportPptxRequest,
    tenant_user_id: str = "erik",
    tenant_org_id: str = "vectra-advisory",
    tenant: TenantContext = Depends(resolve_tenant_context),
) -> Response:
    ctx = coerce_tenant_context(tenant, tenant_user_id, tenant_org_id)
    graph = await build_rls_graph_payload(tenant=ctx, vertical="All Verticals")
    selected_set = set(req.node_ids)
    nodes = [n for n in graph["nodes"] if n["id"] in selected_set] if selected_set else graph["nodes"][:5]
    node_ids_set = {n["id"] for n in nodes}
    edges = [
        e for e in graph["edges"] if e["source_node_id"] in node_ids_set and e["target_node_id"] in node_ids_set
    ]

    model_profiles, _, model_label = resolve_model_context_profiles(
        req.model_context, get_model_ecosystem(ctx)
    )
    pptx_bytes = build_subgraph_pptx(
        deck_title=req.deck_title,
        variant_lens=req.variant_lens,
        industry_filter=req.industry_vertical,
        nodes=nodes,
        edges=edges,
        copilot_synthesis=req.copilot_synthesis,
        report_scheme=req.report_scheme,
        report_prompt=req.report_prompt,
        key_findings=req.key_findings,
        risks=req.risks,
        actions_90_day=req.actions_90_day,
        model_context_label=model_label if model_profiles else None,
        tenant_label=f"{ctx.user_id}@{ctx.org_id}",
    )
    filename = f"VECTRA_Executive_Readout_{req.variant_lens.upper()}.pptx"
    return Response(
        content=pptx_bytes,
        media_type="application/vnd.openxmlformats-officedocument.presentationml.presentation",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Access-Control-Expose-Headers": "Content-Disposition",
        },
    )


@router.post("/api/export/brief")
async def export_executive_brief(
    req: ExportPptxRequest,
    tenant_user_id: str = "erik",
    tenant_org_id: str = "vectra-advisory",
    tenant: TenantContext = Depends(resolve_tenant_context),
) -> Response:
    """Build a comprehensive Markdown Executive Advisory Memorandum (VECTRA_Executive_Brief.md)."""
    ctx = coerce_tenant_context(tenant, tenant_user_id, tenant_org_id)
    graph = await build_rls_graph_payload(tenant=ctx, vertical="All Verticals")
    selected_set = set(req.node_ids)
    nodes = [n for n in graph["nodes"] if n["id"] in selected_set] if selected_set else graph["nodes"][:5]

    model_profiles, _, model_label = resolve_model_context_profiles(
        req.model_context, get_model_ecosystem(ctx)
    )
    now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    lines: List[str] = [
        f"# VECTRA Executive Advisory Memorandum — {req.deck_title}",
        "",
        f"- **Title**: {req.deck_title}",
        f"- **Variant Lens**: `{req.variant_lens.upper()}`",
        f"- **Industry Scope**: {req.industry_vertical}",
        *([f"- **Model Ecosystem Context**: {model_label}"] if model_profiles else []),
        f"- **Timestamp**: {now_iso}",
        f"- **Tenant RLS Scope**: `{ctx.user_id}@{ctx.org_id}` (`rls_active=True`)",
        "",
        "---",
        "",
        "## Section 1: Executive Thesis & Multi-Lens Synthesis",
        "",
    ]

    if req.report_prompt:
        lines.extend([f"- **Report Prompt**: {req.report_prompt}", ""])
    if req.copilot_synthesis:
        lines.extend([f"> **Report Synthesis**: {req.copilot_synthesis}", ""])
    if req.key_findings:
        lines.append("### Report-Specific Key Findings")
        lines.extend([f"- {item}" for item in req.key_findings])
        lines.append("")
    if req.risks:
        lines.append("### Report-Specific Risks & Mitigations")
        lines.extend([f"- {item}" for item in req.risks])
        lines.append("")

    for idx, n in enumerate(nodes, start=1):
        lines.extend([
            f"### {idx}. {n['title']} (Composite Score: `{n['composite_score']}` | Stage: `{n['maturity_stage']}`)",
            f"- **C-Suite Executive Thesis**: {n['summary_executive']}",
            f"- **CTO Architectural Synthesis**: {n['summary_technical']}",
            f"- **Contrarian Skeptic Counterpoint**: {n['summary_contrarian']}",
        ])
        if n.get("consultant_note"):
            lines.append(f"- **Private Field Note ({ctx.user_id})**: _{n['consultant_note']}_")
        lines.append("")

    lines.extend([
        "---", "",
        "## Section 2: Variant Diff Matrix (Vendor Claim vs Builder Reality vs Audited Production Proof)", "",
        "| Canonical Node | Vendor Marketing Claim | Builder Engineering Reality | Audited Production Proof |",
        "| :--- | :--- | :--- | :--- |",
    ])
    for n in nodes:
        v_claim = str(n.get("claim_vendor", "")).replace("|", "\\|")
        b_claim = str(n.get("claim_builder", "")).replace("|", "\\|")
        p_claim = str(n.get("claim_production", "")).replace("|", "\\|")
        lines.append(f"| **{n['title']}** | {v_claim} | {b_claim} | {p_claim} |")

    lines.extend([
        "", "---", "", "## Section 3: Verified Primary Evidence Table", "",
        "| Node | Provenance | Source | Direct URL | Verbatim Quote |",
        "| :--- | :--- | :--- | :--- | :--- |",
    ])
    for n in nodes:
        for s in n.get("sources", []):
            prov_badge = (
                "[Subscriber Licensed]"
                if s.get("provenance_license") == "subscriber_licensed"
                else "[Public]"
            )
            quote_clean = str(s.get("exact_quote", "")).replace("|", "\\|").replace("\n", " ")
            src_name = str(s.get("source_name", "")).replace("|", "\\|")
            lines.append(f"| {n['title']} | `{prov_badge}` | {src_name} | {s.get('direct_url', '')} | \"{quote_clean}\" |")

    action_items = req.actions_90_day or [
        "**Days 1–30 (Governance & Citation Provenance Gates)**: Enforce EU AI Act Annex IV & OCC SR 11-7 citation provenance gates across all executive readouts; block unproxied `stdio` MCP servers in favor of zero-trust OAuth 2.1 / mTLS gateways.",
        "**Days 31–60 (Data-Tier Consolidation & RLS Enforcement)**: Consolidate fragmented vector and graph stores onto PostgreSQL 17 (`pgvector` HNSW + Apache AGE OpenCypher) with strict per-tenant Row-Level Security (`RLS`).",
        "**Days 61–90 (Deterministic Orchestration & Disaggregated Inference)**: Transition multi-agent workflows onto deterministic Temporal state graphs backed by disaggregated prefill/decode `vLLM` clusters with grammar-constrained outputs.",
    ]
    lines.extend(["", "---", "", "## Section 4: 90-Day Enterprise Execution Action Plan", ""])
    lines.extend([f"{idx}. {act}" for idx, act in enumerate(action_items, start=1)])
    lines.append("")

    return Response(
        content="\n".join(lines).encode("utf-8"),
        media_type="text/markdown",
        headers={
            "Content-Disposition": 'attachment; filename="VECTRA_Executive_Brief.md"',
            "Access-Control-Expose-Headers": "Content-Disposition",
        },
    )
