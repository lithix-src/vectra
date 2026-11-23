"""Tenant-Isolated Agent Brief History & Strict-Auth Full-Stack Tests (`tests/test_brief_history_and_strict_auth.py`)."""
from __future__ import annotations

import asyncio
import sys
from pathlib import Path

import httpx
import pytest

ROOT_DIR = Path(__file__).resolve().parents[1]
for extra_path in (ROOT_DIR / "packages" / "db", ROOT_DIR / "apps" / "api", ROOT_DIR / "apps" / "workers"):
    if str(extra_path) not in sys.path:
        sys.path.insert(0, str(extra_path))

from main import app  # noqa: E402
from state_store import VectraStateStore, reset_state_store  # noqa: E402
from vectra_db import TenantContext, init_db_schema, seed_database, tenant_session  # noqa: E402


async def _ensure_seeded() -> None:
    await init_db_schema()
    async with tenant_session(TenantContext(user_id="erik", org_id="vectra-advisory")) as session:
        await seed_database(session)


def test_copilot_brief_history_persistence_isolation_and_delete(tmp_path: Path) -> None:
    """Co-Pilot queries auto-persist per tenant, survive store reload, isolate tenants, and support DELETE."""
    state_file = tmp_path / "brief_history_state.json"
    reset_state_store(VectraStateStore(redis_url="", state_file=state_file))

    async def _exercise() -> None:
        await _ensure_seeded()
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
            # 1. Generate a brief as Erik -> auto-saved to Erik's history
            q = "Compare 2026 agentic KYC benchmarks against disaggregated vLLM serving."
            r_query = await client.post(
                "/api/copilot/query?tenant_user_id=erik&tenant_org_id=vectra-advisory",
                json={
                    "node_ids": ["node-jpm-agentic-kyc", "node-vllm-disaggregated-serving"],
                    "question": q,
                    "variant_lens": "cto",
                    "industry_vertical": "Financial Services",
                },
            )
            assert r_query.status_code == 200

            r_hist = await client.get("/api/copilot/history?tenant_user_id=erik&tenant_org_id=vectra-advisory")
            assert r_hist.status_code == 200
            hist_data = r_hist.json()
            assert hist_data["count"] == 1
            saved = hist_data["items"][0]
            brief_id = saved["brief_id"]
            assert saved["question"] == q
            assert saved["variant_lens"] == "cto"
            assert saved["response"]["executive_answer"]

            # 2. Reload state store from disk -> persisted brief survives restart
            reset_state_store(VectraStateStore(redis_url="", state_file=state_file))
            r_reloaded = await client.get("/api/copilot/history?tenant_user_id=erik&tenant_org_id=vectra-advisory")
            assert r_reloaded.status_code == 200
            assert r_reloaded.json()["items"][0]["brief_id"] == brief_id

            # 3. Cross-tenant isolation: foreign user cannot list or delete Erik's brief
            r_foreign_list = await client.get(
                "/api/copilot/history?tenant_user_id=other_consultant&tenant_org_id=other-org"
            )
            assert r_foreign_list.status_code == 200
            assert r_foreign_list.json()["count"] == 0

            r_foreign_del = await client.delete(
                f"/api/copilot/history/{brief_id}?tenant_user_id=other_consultant&tenant_org_id=other-org"
            )
            assert r_foreign_del.status_code == 404

            # 4. Owner can delete brief cleanly; second delete returns 404
            r_del = await client.delete(
                f"/api/copilot/history/{brief_id}?tenant_user_id=erik&tenant_org_id=vectra-advisory"
            )
            assert r_del.status_code == 200
            assert r_del.json()["remaining"] == 0

            r_del_again = await client.delete(
                f"/api/copilot/history/{brief_id}?tenant_user_id=erik&tenant_org_id=vectra-advisory"
            )
            assert r_del_again.status_code == 404

    asyncio.run(_exercise())


def test_strict_auth_protects_brief_history_search_boardroom_and_exports(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    """In VECTRA_AUTH_MODE=strict, Bearer HMAC tokens are required across brief history, search, and Boardroom."""
    monkeypatch.setenv("VECTRA_AUTH_MODE", "strict")
    monkeypatch.setenv("VECTRA_AUTH_SECRET", "phase12-strict-hmac-secret")
    reset_state_store(VectraStateStore(redis_url="", state_file=tmp_path / "strict_state.json"))

    async def _exercise() -> None:
        await _ensure_seeded()
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
            # Unauthenticated calls must fail with 401 in strict mode
            assert (await client.get("/api/copilot/history")).status_code == 401
            assert (await client.get("/api/knowledge/search?q=MCP")).status_code == 401
            assert (await client.get("/api/present/session-demo")).status_code == 401

            # Mint signed Bearer token with strict secret
            tok_resp = await client.post(
                "/api/auth/token",
                json={
                    "user_id": "erik",
                    "org_id": "vectra-advisory",
                    "auth_secret": "phase12-strict-hmac-secret",
                    "ttl_seconds": 3600,
                },
            )
            assert tok_resp.status_code == 200
            headers = {"Authorization": f"Bearer {tok_resp.json()['access_token']}"}

            # Full authenticated workflow passes cleanly
            assert (await client.get("/api/copilot/history", headers=headers)).status_code == 200
            assert (await client.get("/api/knowledge/search?q=MCP", headers=headers)).status_code == 200

            sess_resp = await client.post(
                "/api/present/session",
                headers=headers,
                json={"title": "Strict Auth Boardroom", "node_ids": ["node-jpm-agentic-kyc"], "variant_lens": "c_suite"},
            )
            assert sess_resp.status_code == 200
            session_id = sess_resp.json()["session_id"]

            get_sess = await client.get(f"/api/present/{session_id}", headers=headers)
            assert get_sess.status_code == 200
            assert get_sess.json()["title"] == "Strict Auth Boardroom"

            pptx_resp = await client.post(
                "/api/export/pptx",
                headers=headers,
                json={"deck_title": "Strict Deck", "node_ids": ["node-jpm-agentic-kyc"], "variant_lens": "c_suite"},
            )
            assert pptx_resp.status_code == 200 and len(pptx_resp.content) > 10_000

    asyncio.run(_exercise())
