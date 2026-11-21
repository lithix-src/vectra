"""Automated Search, Timeline, RSS/Atom HTML Stripping & X OAuth2 PKCE Tests (`tests/test_search_and_connectors.py`).

Uses hermetic `httpx.AsyncClient(ASGITransport(app=app))` to verify:
- `GET /api/knowledge/search` hybrid semantic + lexical ranking, vertical filtering, and 3-tier RLS isolation
- `GET /api/knowledge/timeline` chronological `published_at` DESC ordering and RLS isolation
- `parse_rss_or_atom_xml` HTML tag and entity stripping (`<p>`, `<a href>`, `&amp;`, `&nbsp;` -> plain English)
- `GET /api/auth/x/connect` & `callback` local simulation vs configured `X_CLIENT_ID` live URL generation
"""
from __future__ import annotations

import asyncio
import sys
from datetime import datetime
from pathlib import Path
from urllib.parse import parse_qs, urlparse

import httpx
import pytest

ROOT_DIR = Path(__file__).resolve().parents[1]
for extra_path in (ROOT_DIR / "apps" / "api", ROOT_DIR / "packages" / "db", ROOT_DIR / "apps" / "workers"):
    path_str = str(extra_path)
    if path_str not in sys.path:
        sys.path.insert(0, path_str)

from main import app  # noqa: E402
from tasks import parse_rss_or_atom_xml  # noqa: E402
from vectra_db import TenantContext, init_db_schema, seed_database, tenant_session  # noqa: E402

SEARCH_RESULT_KEYS = {
    "node_id", "slug", "title", "composite_score", "similarity_score",
    "hybrid_score", "matched_excerpt", "latest_source_at", "industry_verticals", "maturity_stage",
}
TIMELINE_ITEM_KEYS = {
    "source_id", "node_id", "node_title", "node_slug", "source_name", "source_type",
    "author_handle", "authority_tier", "provenance_license", "direct_url", "exact_quote", "published_at",
}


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


def _parse_iso(ts: str) -> datetime:
    return datetime.fromisoformat(ts.replace("Z", "+00:00"))


def test_knowledge_search_hybrid_ranking_vertical_filter_and_rls(run_async) -> None:
    """GET /api/knowledge/search ranks visible nodes by hybrid score, filters verticals, and enforces RLS."""
    async def _exercise() -> None:
        tenant = {"tenant_user_id": "erik", "tenant_org_id": "vectra-advisory"}
        async with _client() as client:
            resp = await client.get(
                "/api/knowledge/search",
                params={**tenant, "q": "SR 11-7 Agentic KYC", "vertical": "All Verticals", "limit": 8},
            )
            assert resp.status_code == 200
            data = resp.json()
            assert data["query"] == "SR 11-7 Agentic KYC"
            assert data["vertical"] == "All Verticals"
            assert isinstance(data["embedding_mode"], str) and data["embedding_mode"]
            assert data["total_matches"] >= 1
            results = data["results"]
            assert 1 <= len(results) <= 8
            for item in results:
                assert SEARCH_RESULT_KEYS.issubset(item.keys())

            scores = [item["hybrid_score"] for item in results]
            assert scores == sorted(scores, reverse=True)
            assert "foreign-tenant-classified-alpha" not in {item["slug"] for item in results}

            # Direct probe for foreign tenant node must still be excluded by RLS
            rls_probe = await client.get(
                "/api/knowledge/search",
                params={**tenant, "q": "classified foreign tenant alpha", "limit": 10},
            )
            assert rls_probe.status_code == 200
            assert "foreign-tenant-classified-alpha" not in {r["slug"] for r in rls_probe.json()["results"]}

            # Industry vertical filter restricts results strictly to matching vertical
            fin_resp = await client.get(
                "/api/knowledge/search",
                params={**tenant, "q": "enterprise AI", "vertical": "Financial Services", "limit": 8},
            )
            assert fin_resp.status_code == 200
            fin_results = fin_resp.json()["results"]
            assert len(fin_results) >= 1
            assert all("Financial Services" in item["industry_verticals"] for item in fin_results)

            # Empty query returns empty results cleanly
            empty_resp = await client.get("/api/knowledge/search", params={**tenant, "q": ""})
            assert empty_resp.status_code == 200
            assert empty_resp.json()["total_matches"] == 0 and empty_resp.json()["results"] == []

    run_async(_exercise())


def test_knowledge_timeline_chronological_order_and_rls_isolation(run_async) -> None:
    """GET /api/knowledge/timeline returns citations sorted published_at DESC with strict RLS isolation."""
    async def _exercise() -> None:
        tenant = {"tenant_user_id": "erik", "tenant_org_id": "vectra-advisory"}
        async with _client() as client:
            resp = await client.get(
                "/api/knowledge/timeline",
                params={**tenant, "vertical": "All Verticals", "limit": 20},
            )
            assert resp.status_code == 200
            data = resp.json()
            items = data["items"]
            assert data["vertical"] == "All Verticals"
            assert data["count"] == len(items) and 1 <= len(items) <= 20
            for item in items:
                assert TIMELINE_ITEM_KEYS.issubset(item.keys())

            timestamps = [_parse_iso(item["published_at"]) for item in items if item.get("published_at")]
            assert len(timestamps) >= 2 and timestamps == sorted(timestamps, reverse=True)
            assert "foreign-tenant-classified-alpha" not in {item["node_slug"] for item in items}
            assert not any("RESTRICTED FOREIGN TENANT" in item["exact_quote"] for item in items)

            fin_resp = await client.get(
                "/api/knowledge/timeline",
                params={**tenant, "vertical": "Financial Services", "limit": 10},
            )
            assert fin_resp.status_code == 200 and 1 <= fin_resp.json()["count"] <= 10

    run_async(_exercise())


def test_parse_rss_or_atom_xml_strips_html_tags_and_entities() -> None:
    """parse_rss_or_atom_xml strips <p>, <a href>, &amp;, and &nbsp; into crisp plain English."""
    rss_xml = """
    <rss version="2.0"><channel><item>
      <title>Disaggregated Serving &amp; KV-Cache Telemetry</title>
      <link>https://eng.example.com/kv-cache</link>
      <description><![CDATA[
        <p>NVIDIA&nbsp;Dynamo &amp; <a href="https://github.com/ai-dynamo/dynamo">SGLang RadixAttention</a>
        cut TTFT&nbsp;3x&ndash;4x in production.</p><script>alert('xss')</script>
      ]]></description>
    </item></channel></rss>
    """
    rss_items = parse_rss_or_atom_xml(rss_xml, max_items=3)
    assert len(rss_items) == 1
    assert rss_items[0]["title"] == "Disaggregated Serving & KV-Cache Telemetry"
    quote = rss_items[0]["exact_quote"]
    assert "NVIDIA Dynamo & SGLang RadixAttention" in quote and "cut TTFT" in quote
    for forbidden in ("<p>", "</p>", "<a ", "</a>", "&amp;", "&nbsp;", "<script>", "alert('xss')", "  "):
        assert forbidden not in quote

    atom_xml = """
    <feed xmlns="http://www.w3.org/2005/Atom"><entry>
      <title>OCC SR 11-7 &amp; EU AI Act Guidance</title>
      <link href="https://www.nist.gov/ai-600-1" />
      <summary>&lt;p&gt;Audit&amp;nbsp;controls &amp;amp; &lt;a href="https://nist.gov"&gt;NIST AI 600-1&lt;/a&gt; readiness.&lt;/p&gt;</summary>
    </entry></feed>
    """
    atom_items = parse_rss_or_atom_xml(atom_xml, max_items=3)
    assert len(atom_items) == 1
    atom_quote = atom_items[0]["exact_quote"]
    assert "Audit controls & NIST AI 600-1 readiness." in atom_quote
    for forbidden in ("<p>", "</p>", "<a ", "</a>", "&amp;", "&nbsp;"):
        assert forbidden not in atom_quote


def test_x_oauth2_pkce_connect_and_callback_local_vs_configured_client(
    run_async, monkeypatch: pytest.MonkeyPatch
) -> None:
    """X OAuth 2.0 PKCE supports simulated local mode when X_CLIENT_ID is unset and live URL when set."""
    async def _exercise() -> None:
        async with _client() as client:
            # 1. Local simulation mode (X_CLIENT_ID unset)
            for var in ("X_CLIENT_ID", "X_CLIENT_SECRET", "X_REDIRECT_URI"):
                monkeypatch.delenv(var, raising=False)

            sim_conn = await client.get("/api/auth/x/connect", params={"owner_user_id": "erik"})
            assert sim_conn.status_code == 200
            sim_data = sim_conn.json()
            assert sim_data["provider"] == "x_oauth2" and sim_data["oauth_mode"] == "simulated_local"
            assert sim_data["pkce_method"] == "S256"
            assert sim_data["authorize_url"].startswith("https://x.com/i/oauth2/authorize?")

            sim_cb = await client.get(
                "/api/auth/x/callback",
                params={"state": sim_data["state"], "code": "simulated_x_oauth2_auth_code"},
            )
            assert sim_cb.status_code == 200
            sim_cb_data = sim_cb.json()
            assert sim_cb_data["status"] == "authenticated" and sim_cb_data["oauth_mode"] == "simulated_local"
            assert sim_cb_data["pkce_verified"] is True and isinstance(sim_cb_data["worker_rotation"], dict)

            # 2. Live OAuth 2.0 configuration (X_CLIENT_ID + X_REDIRECT_URI configured)
            monkeypatch.setenv("X_CLIENT_ID", "vectra_live_x_client_2026")
            monkeypatch.setenv("X_REDIRECT_URI", "https://advisory.vectra.local/api/auth/x/callback")

            live_conn = await client.get("/api/auth/x/connect", params={"owner_user_id": "erik"})
            assert live_conn.status_code == 200
            live_data = live_conn.json()
            assert live_data["oauth_mode"] == "live_x_oauth2"
            assert live_data["authorize_url"].startswith("https://x.com/i/oauth2/authorize?")

            qs = parse_qs(urlparse(live_data["authorize_url"]).query)
            assert qs["client_id"] == ["vectra_live_x_client_2026"]
            assert qs["redirect_uri"] == ["https://advisory.vectra.local/api/auth/x/callback"]
            assert qs["code_challenge_method"] == ["S256"]
            assert qs["state"] == [live_data["state"]] and qs["code_challenge"] == [live_data["code_challenge"]]

            # Callback with simulated code completes cleanly without outbound network call
            live_cb = await client.get(
                "/api/auth/x/callback",
                params={"state": live_data["state"], "code": "simulated_x_oauth2_auth_code"},
            )
            assert live_cb.status_code == 200
            assert live_cb.json()["status"] == "authenticated" and live_cb.json()["pkce_verified"] is True

    run_async(_exercise())
