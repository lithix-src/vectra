"""Automated HTTP & Security Integration Test Suite for VECTRA API (`tests/test_api_http_and_security.py`).

Uses `httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test")` to verify:
- `/api/health`, `/api/graph` (multi-tenant RLS isolation & vertical filtering)
- `/api/graph/cypher` injection resistance across tenant & vertical parameters
- `/api/llm/config` Sovereign Local LLM policy (commercial cloud blocking)
- `/api/mcp/rpc`, `/api/mcp/servers`, `/api/mcp/policy` (Zero-Trust MCP mediation + KMS/stdio denial)
- `/api/export/brief` (Markdown advisory memo) & `/api/export/pptx` (5-slide python-pptx validation)
- Signed HMAC-SHA256 tenant auth (`/api/auth/token`, `dev` fallback vs `strict` HTTP 401/403 enforcement)
"""
from __future__ import annotations

import asyncio
import io
import sys
from pathlib import Path

import httpx
import pytest
from pptx import Presentation

ROOT_DIR = Path(__file__).resolve().parents[1]
for extra_path in (ROOT_DIR / "apps" / "api", ROOT_DIR / "packages" / "db", ROOT_DIR / "apps" / "workers"):
    path_str = str(extra_path)
    if path_str not in sys.path:
        sys.path.insert(0, path_str)

from llm_runtime import get_active_llm_config, set_active_llm_config  # noqa: E402
from main import app  # noqa: E402
from vectra_db import TenantContext, init_db_schema, seed_database, tenant_session  # noqa: E402

try:
    import auth as vectra_auth  # noqa: E402
except ImportError:  # pragma: no cover - present once apps/api/auth.py lands
    vectra_auth = None


@pytest.fixture(scope="module")
def run_async():
    """Provide a single persistent event loop with seeded database for HTTP ASGI tests."""
    with asyncio.Runner() as runner:
        async def _bootstrap() -> None:
            await init_db_schema()
            async with tenant_session(TenantContext(user_id="erik", org_id="vectra-advisory")) as session:
                await seed_database(session)

        runner.run(_bootstrap())
        yield runner.run


def _client() -> httpx.AsyncClient:
    return httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test")


def test_health_endpoint(run_async) -> None:
    """GET /api/health returns service status, RLS flag, KMS cipher, and sovereign LLM policy."""
    async def _exercise() -> None:
        async with _client() as client:
            resp = await client.get("/api/health")
            assert resp.status_code == 200
            data = resp.json()
            assert data["status"] == "ok"
            assert data["rls_enforced"] is True
            assert data["kms_cipher"] == "AES-256-GCM"
            assert data["commercial_models_blocked"] is True

    run_async(_exercise())


def test_graph_rls_isolation_and_vertical_filter(run_async) -> None:
    """GET /api/graph enforces 3-tier RLS isolation and filters cleanly by industry vertical."""
    async def _exercise() -> None:
        async with _client() as client:
            params = {"vertical": "All Verticals", "tenant_user_id": "erik", "tenant_org_id": "vectra-advisory"}
            resp = await client.get("/api/graph", params=params)
            assert resp.status_code == 200
            payload = resp.json()
            assert payload["tenant"]["rls_active"] is True
            slugs = {n["slug"] for n in payload["nodes"]}
            assert "foreign-tenant-classified-alpha" not in slugs
            assert "hybrid-graphrag-pgvector-apache-age-consolidation" in slugs

            jpm = next(n for n in payload["nodes"] if n["id"] == "node-jpm-agentic-kyc")
            quotes = [s["exact_quote"] for s in jpm["sources"]]
            assert not any("RESTRICTED FOREIGN TENANT" in q for q in quotes)
            assert any("[SUBSCRIBER EXCLUSIVE]" in q for q in quotes)

            fin_resp = await client.get("/api/graph", params={**params, "vertical": "Financial Services"})
            assert fin_resp.status_code == 200
            fin_nodes = fin_resp.json()["nodes"]
            assert len(fin_nodes) >= 1
            assert all("Financial Services" in n["industry_verticals"] for n in fin_nodes)

    run_async(_exercise())


def test_graph_cypher_injection_resistance(run_async) -> None:
    """GET /api/graph/cypher strips quotes/semicolons and preserves 3-tier RLS openCypher clauses."""
    async def _exercise() -> None:
        async with _client() as client:
            resp = await client.get(
                "/api/graph/cypher",
                params={
                    "vertical": "Financial Services'; MATCH (x) DETACH DELETE x; --",
                    "tenant_user_id": "erik' OR '1'='1",
                    "tenant_org_id": "vectra-advisory'; DROP TABLE canonical_nodes; --",
                },
            )
            assert resp.status_code == 200
            data = resp.json()
            sql = data["open_cypher_sql"]
            assert data["graph_name"] == "vectra_knowledge_graph"
            assert "n.visibility = 'global'" in sql
            assert "n.visibility = 'org_private'" in sql
            assert "n.visibility = 'user_private'" in sql
            assert "';" not in sql
            assert "' OR '" not in sql

    run_async(_exercise())


def test_llm_config_blocks_commercial_clouds_and_allows_local(run_async) -> None:
    """POST /api/llm/config blocks OpenAI/Anthropic/Gemini with HTTP 400 and permits local runtimes."""
    original_cfg = get_active_llm_config()

    async def _exercise() -> None:
        async with _client() as client:
            forbidden = [
                {"provider": "vllm", "base_url": "https://api.openai.com/v1", "model": "gpt-4o", "embedding_model": "text-embedding-3-small"},
                {"provider": "litellm_proxy", "base_url": "https://api.anthropic.com/v1", "model": "claude-3-5-sonnet", "embedding_model": "nomic-embed-text"},
                {"provider": "ollama", "base_url": "http://localhost:11434", "model": "gemini-2.5-pro", "embedding_model": "nomic-embed-text"},
            ]
            for payload in forbidden:
                resp = await client.post("/api/llm/config", json=payload)
                assert resp.status_code == 400
                assert "blocked" in resp.json()["detail"].lower()

            ok_resp = await client.post(
                "/api/llm/config",
                json={
                    "provider": "ollama",
                    "base_url": "http://localhost:11434",
                    "model": "qwen2.5:14b-instruct",
                    "embedding_model": "nomic-embed-text",
                    "timeout_seconds": 1.0,
                },
            )
            assert ok_resp.status_code == 200
            assert ok_resp.json()["commercial_models_blocked"] is True

    try:
        run_async(_exercise())
    finally:
        set_active_llm_config(original_cfg)


def test_mcp_rpc_allowed_and_forbidden_kms_stdio_denial(run_async) -> None:
    """Zero-Trust MCP Gateway allows RLS-bound tool calls and denies KMS table probes and unproxied stdio."""
    async def _exercise() -> None:
        async with _client() as client:
            tenant_params = {"tenant_user_id": "erik", "tenant_org_id": "vectra-advisory"}
            init_resp = await client.post(
                "/api/mcp/rpc",
                params=tenant_params,
                json={"jsonrpc": "2.0", "id": "test-init", "method": "initialize", "params": {}},
            )
            assert init_resp.status_code == 200
            assert init_resp.json()["result"]["protocolVersion"] == "2025-03-26"

            call_resp = await client.post(
                "/api/mcp/rpc",
                params=tenant_params,
                json={
                    "jsonrpc": "2.0",
                    "id": "test-call",
                    "method": "tools/call",
                    "params": {
                        "name": "vectra_get_rls_subgraph",
                        "arguments": {"node_ids": ["node-jpm-agentic-kyc"], "vertical": "Financial Services"},
                    },
                },
            )
            assert call_resp.status_code == 200
            body = call_resp.json()["result"]
            assert body["isError"] is False
            assert body["mcp_audit"]["decision"] == "ALLOWED"

            # Forbidden KMS / direct SQL table probe -> HTTP 403
            kms_resp = await client.post(
                "/api/mcp/rpc",
                params=tenant_params,
                json={
                    "jsonrpc": "2.0",
                    "id": "test-kms-probe",
                    "method": "tools/call",
                    "params": {"name": "vectra_get_rls_subgraph", "arguments": {"query": "SELECT * FROM user_integrations"}},
                },
            )
            assert kms_resp.status_code == 403

            # Unproxied stdio MCP server registration -> HTTP 400
            stdio_resp = await client.post(
                "/api/mcp/servers",
                json={"server_id": "pytest-rogue-stdio", "name": "Unproxied Shell MCP", "transport": "stdio_unproxied", "endpoint_url": "stdio:///bin/sh"},
            )
            assert stdio_resp.status_code == 400

            # Enabling unproxied stdio in policy -> HTTP 400
            policy_resp = await client.post(
                "/api/mcp/policy",
                json={"allow_unproxied_stdio": True, "enforce_mcp_mediation": True, "block_direct_model_db_access": True},
            )
            assert policy_resp.status_code == 400

    run_async(_exercise())


def test_export_brief_and_pptx_deliverables(run_async) -> None:
    """POST /api/export/brief and /api/export/pptx return valid Markdown and 5-slide PPTX artifacts."""
    export_req = {
        "deck_title": "Pytest Executive Readout",
        "node_ids": ["node-jpm-agentic-kyc", "node-vllm-disaggregated-serving"],
        "variant_lens": "c_suite",
        "industry_vertical": "All Verticals",
    }

    async def _exercise() -> None:
        async with _client() as client:
            params = {"tenant_user_id": "erik", "tenant_org_id": "vectra-advisory"}
            brief_resp = await client.post("/api/export/brief", params=params, json=export_req)
            assert brief_resp.status_code == 200
            assert "text/markdown" in brief_resp.headers["content-type"]
            assert "VECTRA_Executive_Brief.md" in brief_resp.headers.get("content-disposition", "")
            assert "# VECTRA Executive Advisory Memorandum" in brief_resp.text
            assert "## Section 2: Variant Diff Matrix" in brief_resp.text
            assert ("[Subscriber Licensed]" in brief_resp.text) or ("[Public]" in brief_resp.text)

            pptx_resp = await client.post("/api/export/pptx", params=params, json=export_req)
            assert pptx_resp.status_code == 200
            assert "presentationml.presentation" in pptx_resp.headers["content-type"]
            prs = Presentation(io.BytesIO(pptx_resp.content))
            assert len(prs.slides) == 5

    run_async(_exercise())


def test_signed_tenant_auth_dev_and_strict_mode(run_async, monkeypatch: pytest.MonkeyPatch) -> None:
    """Verify HMAC-SHA256 tenant tokens, /api/auth/token gating, and strict HTTP 401 enforcement."""
    if vectra_auth is None:
        pytest.skip("apps/api/auth.py not yet present on this branch")

    monkeypatch.setenv("VECTRA_AUTH_SECRET", "pytest-vectra-hmac-secret-2026")
    token = vectra_auth.create_tenant_token("erik", "vectra-advisory", ttl_seconds=3600)
    verified = vectra_auth.verify_tenant_token(token)
    assert verified.user_id == "erik" and verified.org_id == "vectra-advisory"
    with pytest.raises(vectra_auth.TenantAuthError):
        vectra_auth.verify_tenant_token(f"{token}tampered")

    async def _exercise() -> None:
        async with _client() as client:
            # Dev mode: query fallback & /api/auth/token issuance without secret
            monkeypatch.setenv("VECTRA_AUTH_MODE", "dev")
            dev_tok_resp = await client.post("/api/auth/token", json={"user_id": "erik", "org_id": "vectra-advisory"})
            assert dev_tok_resp.status_code == 200
            dev_token = dev_tok_resp.json()["access_token"]
            assert dev_tok_resp.json()["token_type"] == "bearer"

            dev_resp = await client.get("/api/graph", params={"tenant_user_id": "erik", "tenant_org_id": "vectra-advisory"})
            assert dev_resp.status_code == 200

            # Strict mode: missing/forged Bearer -> 401; /api/auth/token without secret -> 403
            monkeypatch.setenv("VECTRA_AUTH_MODE", "strict")
            assert (await client.get("/api/graph", params={"tenant_user_id": "erik", "tenant_org_id": "vectra-advisory"})).status_code == 401
            assert (await client.get("/api/graph", headers={"Authorization": f"Bearer {dev_token}bad"})).status_code == 401
            assert (await client.post("/api/auth/token", json={"user_id": "erik", "org_id": "vectra-advisory"})).status_code == 403

            # Strict mode: /api/auth/token with valid auth_secret -> 200, and Bearer token grants /api/graph access
            strict_tok_resp = await client.post(
                "/api/auth/token",
                json={"user_id": "erik", "org_id": "vectra-advisory", "auth_secret": "pytest-vectra-hmac-secret-2026"},
            )
            assert strict_tok_resp.status_code == 200
            strict_token = strict_tok_resp.json()["access_token"]
            authed = await client.get("/api/graph", headers={"Authorization": f"Bearer {strict_token}"})
            assert authed.status_code == 200
            assert authed.json()["tenant"]["user_id"] == "erik"

    run_async(_exercise())
