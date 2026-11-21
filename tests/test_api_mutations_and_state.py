"""HTTP Mutation, Co-Pilot, Boardroom, CORS & Persistent State Store Tests (`tests/test_api_mutations_and_state.py`)."""
from __future__ import annotations

import asyncio
import sys
from pathlib import Path

import httpx
import pytest

ROOT_DIR = Path(__file__).resolve().parents[1]
for extra_path in (ROOT_DIR / "apps" / "api", ROOT_DIR / "packages" / "db", ROOT_DIR / "apps" / "workers"):
    path_str = str(extra_path)
    if path_str not in sys.path:
        sys.path.insert(0, path_str)

from main import app  # noqa: E402
from state_store import VectraStateStore  # noqa: E402
from vectra_db import TenantContext, init_db_schema, seed_database, tenant_session  # noqa: E402

TENANT_QS = {"tenant_user_id": "erik", "tenant_org_id": "vectra-advisory"}


@pytest.fixture(scope="module")
def run_async():
    """Provide a single event loop with seeded isolated DB for HTTP mutation tests."""
    with asyncio.Runner() as runner:
        async def _bootstrap() -> None:
            await init_db_schema()
            async with tenant_session(TenantContext(user_id="erik", org_id="vectra-advisory")) as session:
                await seed_database(session)

        runner.run(_bootstrap())
        yield runner.run


def _client() -> httpx.AsyncClient:
    return httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test")


def test_node_weight_note_wikilink_and_manual_edges(run_async) -> None:
    """Verify PATCH weight (incl. 404), PUT note [[Wikilink]] sync, and POST edge (+ self-loop 400)."""
    async def _exercise() -> None:
        async with _client() as client:
            w_ok = await client.patch(
                "/api/nodes/node-jpm-agentic-kyc/weight",
                params=TENANT_QS,
                json={"consultant_weight": 2.2},
            )
            assert w_ok.status_code == 200
            assert w_ok.json()["node"]["consultant_weight"] == 2.2

            w_missing = await client.patch(
                "/api/nodes/nonexistent-node/weight",
                params=TENANT_QS,
                json={"consultant_weight": 1.5},
            )
            assert w_missing.status_code == 404

            note_resp = await client.put(
                "/api/nodes/node-jpm-agentic-kyc/note",
                params=TENANT_QS,
                json={
                    "markdown_content": "Connects directly to [[Model Context Protocol (MCP) Zero-Trust Enterprise Gateways]].",
                    "default_relation_type": "ENABLES",
                },
            )
            assert note_resp.status_code == 200
            assert len(note_resp.json()["upserted_edges"]) >= 1

            self_loop = await client.post(
                "/api/edges",
                params=TENANT_QS,
                json={
                    "source_node_id": "node-jpm-agentic-kyc",
                    "target_node_id": "node-jpm-agentic-kyc",
                    "relation_type": "ENABLES",
                    "weight": 1.5,
                },
            )
            assert self_loop.status_code == 400

            edge_ok = await client.post(
                "/api/edges",
                params=TENANT_QS,
                json={
                    "source_node_id": "node-jpm-agentic-kyc",
                    "target_node_id": "node-harvey-legal-redlining",
                    "relation_type": "CASE_STUDY_OF",
                    "weight": 2.4,
                    "consultant_note": "Shared citation-locked governance pattern.",
                },
            )
            assert edge_ok.status_code == 200
            assert edge_ok.json()["edge"]["relation_type"] == "CASE_STUDY_OF"

    run_async(_exercise())


def test_copilot_query_and_boardroom_presentation_sessions(run_async) -> None:
    """Verify MCP-mediated POST /api/copilot/query and persisted /api/present/session retrieval."""
    async def _exercise() -> None:
        async with _client() as client:
            cp_resp = await client.post(
                "/api/copilot/query",
                params=TENANT_QS,
                json={
                    "node_ids": ["node-jpm-agentic-kyc", "node-vllm-disaggregated-serving"],
                    "question": "Compare verified ROI and latency tradeoffs.",
                    "variant_lens": "c_suite",
                    "industry_vertical": "All Verticals",
                },
            )
            assert cp_resp.status_code == 200
            cp = cp_resp.json()
            assert cp["mcp_mediated"] is True
            assert cp["commercial_models_blocked"] is True
            assert cp["subgraph_node_count"] == 2
            assert len(cp["citations_used"]) >= 1
            assert len(cp["mcp_audit_ids"]) >= 3

            pres_create = await client.post(
                "/api/present/session",
                params=TENANT_QS,
                json={
                    "title": "Pytest Boardroom Deck",
                    "node_ids": ["node-jpm-agentic-kyc", "node-harvey-legal-redlining"],
                    "variant_lens": "cto",
                    "industry_vertical": "Financial Services",
                    "copilot_synthesis": cp["executive_answer"],
                },
            )
            assert pres_create.status_code == 200
            sid = pres_create.json()["session_id"]

            pres_get = await client.get(f"/api/present/{sid}", params=TENANT_QS)
            assert pres_get.status_code == 200
            assert pres_get.json()["title"] == "Pytest Boardroom Deck"
            assert len(pres_get.json()["nodes"]) == 2

    run_async(_exercise())


def test_ingest_webhook_pkce_and_integration_refresh(run_async) -> None:
    """Verify custom signal ingest, inbound newsletter webhook, X PKCE flow, and KMS credential refresh."""
    async def _exercise() -> None:
        async with _client() as client:
            ingest_resp = await client.post(
                "/api/signals/ingest",
                params=TENANT_QS,
                json={
                    "title": "Disaggregated Prefill/Decode & KV-Cache Routing at Scale",
                    "exact_quote": "Live NVIDIA Dynamo benchmark confirming 3x TTFT reduction with NIXL.",
                    "direct_url": "https://github.com/ai-dynamo/dynamo",
                    "source_type": "eng_blog",
                    "source_name": "Pytest Signal Feed",
                    "author_handle": "@erik",
                    "authority_tier": 1,
                    "provenance_license": "public",
                    "visibility": "global",
                    "industry_verticals": ["Cross-Industry Horizontal"],
                },
            )
            assert ingest_resp.status_code == 200
            assert ingest_resp.json()["cluster_result"]["node_id"] == "node-vllm-disaggregated-serving"

            hook_resp = await client.post(
                "/api/webhooks/inbound-email",
                params=TENANT_QS,
                json={
                    "recipient": "intel+erik@ingest.vectra.ai",
                    "sender_publication": "Stratechery",
                    "author_handle": "@benthompson",
                    "subject": "Agentic KYC & Real-Time Fraud Settlement Pipelines",
                    "direct_url": "https://stratechery.com/",
                    "extracted_quote": "Verified banking AI workflows prioritize deterministic audit trails.",
                },
            )
            assert hook_resp.status_code == 200
            assert hook_resp.json()["owner_user_id"] == "erik"

            pkce_connect = await client.get("/api/auth/x/connect", params={"owner_user_id": "erik"})
            assert pkce_connect.status_code == 200
            state_val = pkce_connect.json()["state"]
            assert pkce_connect.json()["pkce_method"] == "S256"

            pkce_cb = await client.get("/api/auth/x/callback", params={"state": state_val, "code": "test_code_123456"})
            assert pkce_cb.status_code == 200
            assert pkce_cb.json()["pkce_verified"] is True

            refresh_resp = await client.post("/api/integrations/substack_session/refresh", params=TENANT_QS)
            assert refresh_resp.status_code == 200
            assert refresh_resp.json()["status"] == "healthy"

    run_async(_exercise())


def test_cors_allowlist_and_state_store_persistence(run_async, tmp_path: Path) -> None:
    """Verify explicit CORS allowlist headers and atomic JSON persistence + eviction in VectraStateStore."""
    async def _exercise() -> None:
        async with _client() as client:
            allowed = await client.options(
                "/api/health",
                headers={
                    "Origin": "http://localhost:3000",
                    "Access-Control-Request-Method": "GET",
                },
            )
            assert allowed.status_code == 200
            assert allowed.headers.get("access-control-allow-origin") == "http://localhost:3000"

            denied = await client.options(
                "/api/health",
                headers={
                    "Origin": "https://evil.example.com",
                    "Access-Control-Request-Method": "GET",
                },
            )
            assert denied.headers.get("access-control-allow-origin") is None

    run_async(_exercise())

    state_file = tmp_path / "runtime_state.json"
    store_a = VectraStateStore(redis_url="", state_file=state_file)
    assert store_a.backend == "json_file"
    store_a.set_item("sessions", "s1", {"title": "One"}, max_items=2)
    store_a.set_item("sessions", "s2", {"title": "Two"}, max_items=2)
    store_a.set_item("sessions", "s3", {"title": "Three"}, max_items=2)
    store_a.prepend_list("audit", {"id": "a1"}, max_items=2)
    store_a.prepend_list("audit", {"id": "a2"}, max_items=2)
    store_a.prepend_list("audit", {"id": "a3"}, max_items=2)

    # Fresh instance simulating process restart must reload exact persisted + evicted state
    store_b = VectraStateStore(redis_url="", state_file=state_file)
    assert store_b.get_item("sessions", "s1") is None
    assert store_b.get_item("sessions", "s2") == {"title": "Two"}
    assert store_b.get_item("sessions", "s3") == {"title": "Three"}
    assert [e["id"] for e in store_b.get_list("audit")] == ["a3", "a2"]
