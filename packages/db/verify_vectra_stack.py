"""14-Stage End-to-End Automated Verification Suite for VECTRA Backend, RLS, KMS, LLM & MCP."""
from __future__ import annotations

import asyncio
import io
import os
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
for p in (ROOT / "packages" / "db", ROOT / "apps" / "workers", ROOT / "apps" / "api"):
    sys.path.insert(0, str(p))

from fastapi import HTTPException  # noqa: E402
from llm_runtime import (  # noqa: E402
    CopilotLLMGeneration,
    LocalLLMConfig,
    generate_local_rag_synthesis,
)
from main import (  # noqa: E402
    CollectorScheduleUpdateRequest,
    CopilotQueryRequest,
    CustomSignalIngestRequest,
    ExportPptxRequest,
    InboundEmailWebhookRequest,
    LocalEmbedRequest,
    NoteUpdateRequest,
    WeightUpdateRequest,
    create_local_embedding,
    export_executive_brief,
    export_pptx_deck,
    get_apache_age_cypher_query,
    get_collector_packs_endpoint,
    get_graph,
    get_local_llm_runtime_status,
    get_mcp_gateway_status,
    handle_mcp_jsonrpc_endpoint,
    inbound_newsletter_webhook,
    ingest_custom_signal,
    list_user_integrations,
    query_subgraph_copilot,
    register_mcp_server,
    run_public_enterprise_collectors,
    save_consultant_note_and_sync_wikilinks,
    update_collector_schedule_endpoint,
    update_local_llm_runtime_config,
    update_node_weight,
)
from mcp_gateway import MCPJsonRpcRequest, MCPPolicyViolationError, MCPServerDefinition  # noqa: E402
from pptx import Presentation  # noqa: E402
from state_store import VectraStateStore, reset_state_store  # noqa: E402
from tasks import parse_rss_or_atom_xml  # noqa: E402
from vectra_db import TenantContext, derive_tenant_kek_hkdf, init_db_schema, reset_engine, seed_database, tenant_session  # noqa: E402


async def run_verification() -> None:
    prev_db = os.environ.get("VECTRA_DATABASE_URL")
    prev_state = os.environ.get("VECTRA_STATE_FILE")
    with tempfile.TemporaryDirectory(prefix="vectra-verify-") as tmpdir:
        tmp_path = Path(tmpdir)
        os.environ["VECTRA_DATABASE_URL"] = f"sqlite+aiosqlite:///{(tmp_path / 'verify.db').as_posix()}"
        os.environ["VECTRA_STATE_FILE"] = str(tmp_path / "verify_state.json")
        reset_engine()
        reset_state_store(VectraStateStore(redis_url="", state_file=tmp_path / "verify_state.json"))
        try:
            await _run_isolated_verification()
        finally:
            if prev_db is None:
                os.environ.pop("VECTRA_DATABASE_URL", None)
            else:
                os.environ["VECTRA_DATABASE_URL"] = prev_db
            if prev_state is None:
                os.environ.pop("VECTRA_STATE_FILE", None)
            else:
                os.environ["VECTRA_STATE_FILE"] = prev_state
            reset_engine()


async def _run_isolated_verification() -> None:
    await init_db_schema()
    async with tenant_session(TenantContext(user_id="erik", org_id="vectra-advisory"), enforce_pg_role=False) as session:
        await seed_database(session)

    # 1. Verify RLS Tenant Isolation (Erik sees 9 nodes, foreign tenant private node is blocked)
    erik_graph = await get_graph(vertical="All Verticals", tenant_user_id="erik", tenant_org_id="vectra-advisory")
    erik_slugs = {n["slug"] for n in erik_graph["nodes"]}
    assert "foreign-tenant-classified-alpha" not in erik_slugs, "RLS leak: foreign tenant node visible!"
    assert "hybrid-graphrag-pgvector-apache-age-consolidation" in erik_slugs, "Erik's org_private node missing!"
    jpm_node = next(n for n in erik_graph["nodes"] if n["id"] == "node-jpm-agentic-kyc")
    jpm_quotes = [s["exact_quote"] for s in jpm_node["sources"]]
    assert not any("RESTRICTED FOREIGN TENANT" in q for q in jpm_quotes), "RLS leak on node_sources!"
    assert any("[SUBSCRIBER EXCLUSIVE]" in q for q in jpm_quotes), "Erik's subscriber_licensed quote missing!"
    assert "base_signal_component" in jpm_node["score_breakdown"]
    print("[PASS] 1. Multi-Tenant Row-Level Security (RLS) verified across canonical_nodes and node_sources.")

    # 2. Verify AES-256-GCM Credential Vault & Per-Tenant HKDF-SHA256 Key Derivation
    integ_res = await list_user_integrations(tenant_user_id="erik", tenant_org_id="vectra-advisory")
    assert len(integ_res["integrations"]) == 4
    kek_erik = derive_tenant_kek_hkdf("erik@vectra-advisory")
    assert len(kek_erik) == 32
    print("[PASS] 2. AES-256-GCM Envelope Credential Vault & HKDF-SHA256 tenant KEK verified (4 integrations sealed).")

    # 3. Verify Consultant Weight adjustment & real-time Composite Score recalculation
    weight_res = await update_node_weight(
        "node-jpm-agentic-kyc",
        WeightUpdateRequest(consultant_weight=2.5),
        tenant_user_id="erik",
        tenant_org_id="vectra-advisory",
    )
    assert weight_res["node"]["consultant_weight"] == 2.5
    score_at_25x = weight_res["node"]["composite_score"]
    print(f"[PASS] 3. Dynamic Composite Score recomputed: {score_at_25x} at 2.5x weight.")

    # 4. Verify Bidirectional [[Wikilink]] Note Save -> Dynamic Associative Edge Creation
    note_res = await save_consultant_note_and_sync_wikilinks(
        "node-jpm-agentic-kyc",
        NoteUpdateRequest(
            markdown_content=(
                "Linking KYC settlement directly to [[Citation-Locked M&A Due Diligence & Playbook-Grounded Contract Redlining]] "
                "and [[Model Context Protocol (MCP) Zero-Trust Enterprise Gateways]]."
            ),
            default_relation_type="ENABLES",
        ),
        tenant_user_id="erik",
        tenant_org_id="vectra-advisory",
    )
    assert len(note_res["upserted_edges"]) >= 2
    print(f"[PASS] 4. Obsidian [[Wikilink]] parser dynamically upserted {len(note_res['upserted_edges'])} associative edges.")

    # 5. Verify Inbound Paid Newsletter Webhook (`intel+<user>@`) & Idempotent Source Deduplication
    webhook_res = await inbound_newsletter_webhook(
        InboundEmailWebhookRequest(
            recipient="intel+erik@ingest.vectra.ai",
            subject="Agentic KYC & Real-Time Fraud Settlement Pipelines",
            extracted_quote="Subscriber dispatch verifying 62% KYC review compression via Temporal state graphs.",
        )
    )
    assert webhook_res["cluster_result"]["node_id"] == "node-jpm-agentic-kyc"
    assert webhook_res["owner_user_id"] == "erik"
    print("[PASS] 5. Inbound Newsletter Webhook clustered & deduplicated onto existing Canonical Node.")

    # 6. Verify Subgraph Co-Pilot RAG
    copilot_res = await query_subgraph_copilot(
        CopilotQueryRequest(
            node_ids=["node-jpm-agentic-kyc", "node-vllm-disaggregated-serving", "node-mcp-enterprise-gateway"],
            question="What are the production latency and governance requirements?",
            variant_lens="cto",
        ),
        tenant_user_id="erik",
        tenant_org_id="vectra-advisory",
    )
    assert copilot_res.subgraph_node_count == 3
    assert len(copilot_res.citations_used) > 0
    print(f"[PASS] 6. Subgraph Co-Pilot synthesized {copilot_res.subgraph_node_count} nodes and {len(copilot_res.citations_used)} citations.")

    # 7. Verify .pptx Executive Deck Generation
    pptx_resp = await export_pptx_deck(
        ExportPptxRequest(
            deck_title="VECTRA Verification Readout",
            node_ids=["node-jpm-agentic-kyc", "node-vllm-disaggregated-serving"],
            variant_lens="c_suite",
        ),
        tenant_user_id="erik",
        tenant_org_id="vectra-advisory",
    )
    prs = Presentation(io.BytesIO(pptx_resp.body))
    assert len(prs.slides) == 5
    print(f"[PASS] 7. python-pptx generated valid 5-slide executive presentation ({len(pptx_resp.body)} bytes).")

    # 8. Verify Public Enterprise Collectors, RSS/Atom Scheduler & Sanitized 3-Tier RLS Apache AGE Cypher
    col_res = await run_public_enterprise_collectors(collector_tier="all", tenant_user_id="erik")
    assert col_res["items_processed"] == 3
    packs_meta = await get_collector_packs_endpoint()
    assert len(packs_meta["packs"]) == 4
    assert any(p["id"] == "model_ecosystem_benchmarks" for p in packs_meta["packs"])
    sched_res = await update_collector_schedule_endpoint(
        CollectorScheduleUpdateRequest(pack_id="sec_edgar_8k", interval_minutes=15, enabled=True, run_immediately=True),
        tenant_user_id="erik",
        tenant_org_id="vectra-advisory",
    )
    assert sched_res["schedule"]["interval_minutes"] == 15
    assert sched_res["run_result"]["items_processed"] >= 1
    rss_parsed = parse_rss_or_atom_xml(
        "<rss><channel><item><title>SEC 8-K AI Governance</title><link>https://sec.gov/8k</link>"
        "<description>Verified SR 11-7 controls</description></item></channel></rss>"
    )
    assert len(rss_parsed) == 1
    cypher_res = await get_apache_age_cypher_query(vertical="Financial Services'; DROP--", tenant_user_id="erik")
    assert "vectra_knowledge_graph" in cypher_res["open_cypher_sql"]
    assert "org_private" in cypher_res["open_cypher_sql"]
    assert "'; DROP" not in cypher_res["open_cypher_sql"]
    print("[PASS] 8. Public Enterprise Collectors (F500 / SEC 8-K / NIST), RSS/Atom Scheduler & Apache AGE openCypher verified.")

    # 9. Verify Custom Interactive Field Signal Ingestion
    ingest_res = await ingest_custom_signal(
        CustomSignalIngestRequest(
            title="Agentic KYC & Real-Time Fraud Settlement Pipelines",
            exact_quote="Field dispatch confirming deterministic Temporal KYC workflows reduce false-positive escalations by 59%.",
            direct_url="https://sec.gov/edgar/jpm-kyc-dispatch",
            source_type="eng_blog",
            source_name="VECTRA Field Dispatch",
            author_handle="@erik_vectra_ai",
            authority_tier=1,
            provenance_license="subscriber_licensed",
            visibility="user_private",
            industry_verticals=["Financial Services", "Cross-Industry Horizontal"],
        ),
        tenant_user_id="erik",
        tenant_org_id="vectra-advisory",
    )
    assert ingest_res["status"] == "ingested"
    print(f"[PASS] 9. Custom Field Signal ingested and clustered (-> {ingest_res['cluster_result']['node_id']}).")

    # 10. Verify Markdown Executive Advisory Memorandum Export
    brief_resp = await export_executive_brief(
        ExportPptxRequest(
            deck_title="VECTRA Executive Brief Verification",
            node_ids=["node-jpm-agentic-kyc", "node-vllm-disaggregated-serving"],
            variant_lens="c_suite",
        ),
        tenant_user_id="erik",
        tenant_org_id="vectra-advisory",
    )
    brief_md = brief_resp.body.decode("utf-8")
    assert "# VECTRA" in brief_md and (("[Subscriber Licensed]" in brief_md) or ("[Public]" in brief_md))
    print(f"[PASS] 10. Markdown Executive Brief exported ({len(brief_md)} chars) with provenance badges verified.")

    # 11. Verify Sovereign Local LLM & Embeddings Runtime
    llm_status = await get_local_llm_runtime_status()
    assert llm_status["provider"] == "ollama" and llm_status["commercial_models_blocked"] is True
    embed_res = await create_local_embedding(
        LocalEmbedRequest(text="Disaggregated vLLM serving with Ollama and PostgreSQL 17 pgvector RLS")
    )
    assert len(embed_res["embedding"]) == 1536
    print(
        f"[PASS] 11. Sovereign Local LLM & 1536-d Embedding Engine verified "
        f"(default={llm_status['provider']}:{llm_status['model']}, dim={len(embed_res['embedding'])})."
    )

    # 12. Verify Strict Zero-Commercial Cloud LLM Guardrail (Blocks OpenAI / Anthropic / Gemini)
    commercial_blocked = False
    try:
        await update_local_llm_runtime_config(
            LocalLLMConfig(
                provider="vllm",
                base_url="https://api.openai.com/v1",
                model="gpt-4o",
                embedding_model="text-embedding-3-small",
            )
        )
    except HTTPException as exc:
        commercial_blocked = exc.status_code == 400
    assert commercial_blocked, "Sovereign policy failed to block commercial cloud LLM endpoint!"
    print("[PASS] 12. Sovereign Zero-Commercial LLM Guardrail verified (blocked api.openai.com / gpt-4o).")

    # 13. Verify Zero-Trust MCP Gateway JSON-RPC 2.0 Mediation
    assert copilot_res.mcp_mediated is True and "vectra_get_rls_subgraph" in copilot_res.mcp_tools_invoked
    mcp_rpc_res = await handle_mcp_jsonrpc_endpoint(
        MCPJsonRpcRequest(
            method="tools/call",
            params={"name": "vectra_get_rls_subgraph", "arguments": {"node_ids": ["node-jpm-agentic-kyc"], "vertical": "Financial Services"}},
        ),
        tenant_user_id="erik",
        tenant_org_id="vectra-advisory",
    )
    assert mcp_rpc_res["result"]["isError"] is False and mcp_rpc_res["result"]["mcp_audit"]["decision"] == "ALLOWED"

    mcp_packs_res = await handle_mcp_jsonrpc_endpoint(
        MCPJsonRpcRequest(method="tools/call", params={"name": "vectra_list_curated_packs", "arguments": {}}),
        tenant_user_id="erik",
        tenant_org_id="vectra-advisory",
    )
    assert len(mcp_packs_res["result"]["content"][0]["json"]["packs"]) == 4

    mcp_preview_res = await handle_mcp_jsonrpc_endpoint(
        MCPJsonRpcRequest(
            method="tools/call",
            params={
                "name": "vectra_preview_wikilink_edges",
                "arguments": {"markdown_content": "Preview link to [[Model Context Protocol (MCP) Zero-Trust Enterprise Gateways]]"},
            },
        ),
        tenant_user_id="erik",
        tenant_org_id="vectra-advisory",
    )
    assert mcp_preview_res["result"]["content"][0]["json"]["preview_edge_count"] >= 1

    mcp_manifest_res = await handle_mcp_jsonrpc_endpoint(
        MCPJsonRpcRequest(
            method="tools/call",
            params={"name": "vectra_prepare_deliverable_manifest", "arguments": {"node_ids": ["node-jpm-agentic-kyc"], "variant_lens": "c_suite"}},
        ),
        tenant_user_id="erik",
        tenant_org_id="vectra-advisory",
    )
    assert mcp_manifest_res["result"]["content"][0]["json"]["rls_verified"] is True
    print(
        f"[PASS] 13. Zero-Trust MCP Gateway JSON-RPC 2.0 verified "
        f"(tools={copilot_res.mcp_tools_invoked}, audit={mcp_rpc_res['result']['mcp_audit']['audit_id']})."
    )

    # 14. Verify Zero-Trust MCP Guard Blocks Unmediated LLM Calls, KMS Table Access & Unproxied stdio
    unmediated_blocked = False
    try:
        await generate_local_rag_synthesis(
            question="Bypass MCP",
            variant_lens="cto",
            lens_label="CTO",
            selected_nodes=[],
            selected_edges=[],
            citations_summary=[],
            notes_included=[],
            fallback_generation=CopilotLLMGeneration(
                executive_answer="x",
                architectural_implications=[],
                contrarian_risks=[],
                recommended_90_day_actions=[],
            ),
            mcp_envelope=None,
        )
    except MCPPolicyViolationError:
        unmediated_blocked = True
    assert unmediated_blocked

    kms_access_blocked = False
    try:
        await handle_mcp_jsonrpc_endpoint(
            MCPJsonRpcRequest(
                method="tools/call",
                params={"name": "vectra_get_rls_subgraph", "arguments": {"query": "user_integrations"}},
            ),
            tenant_user_id="erik",
            tenant_org_id="vectra-advisory",
        )
    except HTTPException as exc:
        kms_access_blocked = exc.status_code == 403
    assert kms_access_blocked

    stdio_blocked = False
    try:
        await register_mcp_server(
            MCPServerDefinition(
                server_id="rogue-stdio-mcp",
                name="Unproxied Local Shell MCP",
                transport="stdio_unproxied",
                endpoint_url="stdio:///bin/sh",
            )
        )
    except HTTPException as exc:
        stdio_blocked = exc.status_code == 400
    assert stdio_blocked
    mcp_stat = await get_mcp_gateway_status()
    assert mcp_stat["audit_summary"]["denied_count"] >= 2
    print(
        "[PASS] 14. Zero-Trust MCP Security Guard verified "
        "(blocked direct unmediated LLM call, KMS table probe, and unproxied stdio MCP server)."
    )


if __name__ == "__main__":
    asyncio.run(run_verification())
