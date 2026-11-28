"""Slice S1 Negative Security & Cross-Tenant Isolation Tests (`tests/test_security_hardening_s1.py`)."""
from __future__ import annotations

import asyncio
import sys
from pathlib import Path

import httpx
import pytest

ROOT_DIR = Path(__file__).resolve().parents[1]
for extra_path in (ROOT_DIR / "apps" / "api", ROOT_DIR / "packages" / "db", ROOT_DIR / "apps" / "workers"):
    if str(extra_path) not in sys.path:
        sys.path.insert(0, str(extra_path))

import auth as vectra_auth  # noqa: E402
from llm_runtime import (  # noqa: E402
    CopilotLLMGeneration,
    generate_local_rag_synthesis,
    get_active_llm_config,
    set_active_llm_config,
)
from main import app  # noqa: E402
from mcp_catalog import MCPPolicyViolationError, verify_mcp_envelope  # noqa: E402
from mcp_tools import mcp_gateway  # noqa: E402
from routes_ingest_auth import sign_inbound_webhook_payload  # noqa: E402
from schemas import InboundEmailWebhookRequest  # noqa: E402
from vectra_db import TenantContext, init_db_schema, seed_database, tenant_session  # noqa: E402


async def _ensure_seeded() -> None:
    await init_db_schema()
    async with tenant_session(TenantContext(user_id="erik", org_id="vectra-advisory")) as session:
        await seed_database(session)


def _client() -> httpx.AsyncClient:
    return httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test")


def test_strict_auth_closes_all_ten_previously_unauthenticated_endpoints(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """In VECTRA_AUTH_MODE=strict, all LLM, MCP, collector, OAuth connect & webhook routes reject unauthenticated callers."""
    monkeypatch.setenv("VECTRA_AUTH_MODE", "strict")
    monkeypatch.setenv("VECTRA_AUTH_SECRET", "s1-strict-test-secret-2026")
    tok_erik = vectra_auth.create_tenant_token("erik", "vectra-advisory")
    hdr_erik = {"Authorization": f"Bearer {tok_erik}"}

    async def _exercise() -> None:
        await _ensure_seeded()
        async with _client() as client:
            assert (await client.get("/api/llm/status")).status_code == 401
            assert (await client.post("/api/llm/config", json={"provider": "ollama"})).status_code == 401
            assert (await client.post("/api/llm/embed", json={"text": "test"})).status_code == 401
            assert (await client.get("/api/mcp/status")).status_code == 401
            assert (await client.post("/api/mcp/policy", json={})).status_code == 401
            assert (await client.post("/api/mcp/servers", json={
                "server_id": "x", "name": "x", "endpoint_url": "mcp://x",
            })).status_code == 401
            assert (await client.get("/api/collectors/packs")).status_code == 401
            assert (await client.get("/api/auth/x/connect")).status_code == 401

            webhook_body = {
                "recipient": "intel+erik@ingest.vectra.ai",
                "sender_publication": "Test",
                "author_handle": "@test",
                "subject": "S1 Webhook Auth Test",
                "direct_url": "https://example.com/s1",
                "extracted_quote": "Signed webhook verification check.",
                "industry_verticals": ["Financial Services"],
            }
            assert (await client.post("/api/webhooks/inbound-email", json=webhook_body)).status_code == 401
            assert (
                await client.post(
                    "/api/webhooks/inbound-email",
                    json=webhook_body,
                    headers={"X-Vectra-Webhook-Signature": "forged-sig"},
                )
            ).status_code == 401

            valid_sig = sign_inbound_webhook_payload(InboundEmailWebhookRequest(**webhook_body))
            ok_webhook = await client.post(
                "/api/webhooks/inbound-email",
                json=webhook_body,
                headers={"X-Vectra-Webhook-Signature": valid_sig},
            )
            assert ok_webhook.status_code == 200

            # Authenticated calls succeed
            assert (await client.get("/api/llm/status", headers=hdr_erik)).status_code == 200
            assert (await client.get("/api/mcp/status", headers=hdr_erik)).status_code == 200
            assert (await client.get("/api/collectors/packs", headers=hdr_erik)).status_code == 200

    asyncio.run(_exercise())


def test_sovereign_llm_guardrail_blocks_override_ssrf_and_cloud_hosts(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """POST /api/llm/config blocks block_commercial_models=False, Azure/DeepSeek/xAI, and SSRF URLs."""
    monkeypatch.setenv("VECTRA_BLOCK_COMMERCIAL_LLMS", "true")
    monkeypatch.setenv("VECTRA_AUTH_MODE", "dev")
    original = get_active_llm_config()

    async def _exercise() -> None:
        async with _client() as client:
            blocked_payloads = [
                {"provider": "vllm", "base_url": "https://api.openai.com/v1", "model": "gpt-4o", "block_commercial_models": False},
                {"provider": "vllm", "base_url": "https://myres.openai.azure.com/openai", "model": "qwen2.5:14b"},
                {"provider": "vllm", "base_url": "https://api.deepseek.com/v1", "model": "qwen2.5:14b"},
                {"provider": "vllm", "base_url": "https://api.x.ai/v1", "model": "qwen2.5:14b"},
                {"provider": "vllm", "base_url": "http://169.254.169.254/latest/meta-data", "model": "qwen2.5:14b"},
                {"provider": "vllm", "base_url": "https://evil.example.com/v1", "model": "qwen2.5:14b"},
            ]
            for payload in blocked_payloads:
                resp = await client.post("/api/llm/config", json=payload)
                assert resp.status_code == 400, f"Expected 400 for {payload}, got {resp.status_code}"

            # Local container service name (`ollama:11434`) is permitted
            ok_resp = await client.post(
                "/api/llm/config",
                json={"provider": "ollama", "base_url": "http://ollama:11434", "model": "qwen2.5:14b-instruct", "timeout_seconds": 0.5},
            )
            assert ok_resp.status_code == 200

    try:
        asyncio.run(_exercise())
    finally:
        set_active_llm_config(original)


def test_mcp_policy_hmac_binding_and_cross_tenant_isolation(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """MCP blocks policy weakening & payload tampering; Boardroom, global weights, and global edges stay tenant-isolated."""
    monkeypatch.setenv("VECTRA_AUTH_MODE", "dev")

    async def _exercise() -> None:
        await _ensure_seeded()
        async with _client() as client:
            # 1. MCP policy cannot disable redaction or RLS binding
            r_red = await client.post("/api/mcp/policy", json={"redact_secrets_and_kms": False})
            assert r_red.status_code == 400
            r_rls = await client.post("/api/mcp/policy", json={"require_tenant_rls_binding": False})
            assert r_rls.status_code == 400

            # 2. Tampering with MCP envelope org or payload breaks HMAC verification
            env = await mcp_gateway.build_rag_mcp_envelope(
                node_ids=["node-jpm-agentic-kyc"],
                vertical="All Verticals",
                tenant_user_id="erik",
                tenant_org_id="vectra-advisory",
            )
            verify_mcp_envelope(env)

            tampered_org = env.model_copy(update={"tenant_org_id": "foreign-org"})
            with pytest.raises(MCPPolicyViolationError):
                verify_mcp_envelope(tampered_org)

            tampered_payload = env.model_copy(deep=True)
            tampered_payload.payload["nodes"].append({"id": "injected-node", "title": "Injected"})
            with pytest.raises(MCPPolicyViolationError):
                verify_mcp_envelope(tampered_payload)

            # 3. Boardroom session cannot be read by another tenant (404)
            s_create = await client.post(
                "/api/present/session?tenant_user_id=erik&tenant_org_id=vectra-advisory",
                json={"title": "Erik Private Boardroom", "node_ids": ["node-jpm-agentic-kyc"]},
            )
            assert s_create.status_code == 200
            sid = s_create.json()["session_id"]
            assert (
                await client.get(f"/api/present/{sid}?tenant_user_id=erik&tenant_org_id=vectra-advisory")
            ).status_code == 200
            assert (
                await client.get(f"/api/present/{sid}?tenant_user_id=foreign_user&tenant_org_id=other-org")
            ).status_code == 404

            # 4. Global node weight override is tenant-isolated (foreign tenant does NOT mutate Erik's score/weight)
            before_erik = next(
                n for n in (await client.get("/api/graph?tenant_user_id=erik&tenant_org_id=vectra-advisory")).json()["nodes"]
                if n["id"] == "node-jpm-agentic-kyc"
            )["consultant_weight"]
            r_foreign_w = await client.patch(
                "/api/nodes/node-jpm-agentic-kyc/weight?tenant_user_id=foreign_user&tenant_org_id=other-org",
                json={"consultant_weight": 4.9},
            )
            assert r_foreign_w.status_code == 200
            assert r_foreign_w.json()["node"]["consultant_weight"] == 4.9
            after_erik = next(
                n for n in (await client.get("/api/graph?tenant_user_id=erik&tenant_org_id=vectra-advisory")).json()["nodes"]
                if n["id"] == "node-jpm-agentic-kyc"
            )["consultant_weight"]
            assert after_erik == before_erik

            # 5. Manual edge creation on top of a global edge creates a user_private edge without mutating the global edge
            r_edge = await client.post(
                "/api/edges?tenant_user_id=foreign_user&tenant_org_id=other-org",
                json={
                    "source_node_id": "node-vllm-disaggregated-serving",
                    "target_node_id": "node-jpm-agentic-kyc",
                    "relation_type": "ENABLES",
                    "weight": 4.8,
                    "consultant_note": "Foreign private note",
                },
            )
            assert r_edge.status_code == 200
            erik_edges = (await client.get("/api/graph?tenant_user_id=erik&tenant_org_id=vectra-advisory")).json()["edges"]
            assert not any(e.get("consultant_note") == "Foreign private note" for e in erik_edges)

            # 6. generate_local_rag_synthesis runs cleanly using verified MCP payload
            res = await generate_local_rag_synthesis(
                question="Verify MCP payload binding",
                variant_lens="c_suite",
                lens_label="Executive",
                selected_nodes=[{"id": "unmediated-fake-node", "title": "Fake"}],
                selected_edges=[],
                citations_summary=[],
                notes_included=[],
                fallback_generation=CopilotLLMGeneration(
                    executive_answer="ok", architectural_implications=[], contrarian_risks=[], recommended_90_day_actions=[]
                ),
                mcp_envelope=env,
            )
            assert res["commercial_models_blocked"] is True

    asyncio.run(_exercise())
