"""PostgreSQL 17 pgvector/AGE & Live Infrastructure Tests (`tests/test_live_postgres_and_infra.py`).

Always-on unit tests (hermetic SQLite):
- `find_similar_canonical_nodes()` cosine ranking, `limit`, `vertical`, `cutoff`, and 3-tier RLS isolation
- `execute_age_subgraph_query()` clean SQLite `relational_fallback`
- `execute_safe_cypher_query()` injection resistance and fallback contract

Opt-in live-daemon tests (`VECTRA_RUN_LIVE_INFRA=1`):
- Real PostgreSQL 17 `FORCE ROW LEVEL SECURITY` (raw SQL without Python filter) & `pgvector` `<=>` ranking
- Live Redis `VectraStateStore` persistence & live Ollama `/api/llm/embed`
"""
from __future__ import annotations

import asyncio
import os
import sys
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path

import httpx
import pytest
from sqlalchemy import text

ROOT_DIR = Path(__file__).resolve().parents[1]
for extra_path in (ROOT_DIR / "packages" / "db", ROOT_DIR / "apps" / "api", ROOT_DIR / "apps" / "workers"):
    if str(extra_path) not in sys.path:
        sys.path.insert(0, str(extra_path))

from graph_service import build_safe_cypher_query, execute_safe_cypher_query  # noqa: E402
from main import app  # noqa: E402
from state_store import VectraStateStore  # noqa: E402
from vectra_db import (  # noqa: E402
    AssociativeEdge, CanonicalNode, TenantContext, build_age_merge_edge_sql,
    build_age_merge_node_sql, deterministic_embedding_1536, execute_age_subgraph_query,
    find_similar_canonical_nodes, init_db_schema, reset_engine, seed_database,
    sync_age_knowledge_graph, tenant_session,
)

LIVE_INFRA_SKIP = pytest.mark.skipif(
    os.getenv("VECTRA_RUN_LIVE_INFRA") != "1",
    reason="Opt-in live infrastructure test (set VECTRA_RUN_LIVE_INFRA=1 to enable).",
)
REQUIRED_RLS_TABLES = (
    "user_integrations", "canonical_nodes", "node_sources", "associative_edges", "consultant_notes",
)


@pytest.fixture(scope="module")
def run_async():
    """Module-scoped async runner with seeded isolated SQLite database."""
    with asyncio.Runner() as runner:
        async def _bootstrap() -> None:
            await init_db_schema()
            async with tenant_session(TenantContext(user_id="erik", org_id="vectra-advisory")) as session:
                await seed_database(session)

        runner.run(_bootstrap())
        yield runner.run


def test_find_similar_canonical_nodes_ranking_filters_and_rls(run_async) -> None:
    """Verify cosine ranking, limit, vertical/cutoff filters, and strict tenant RLS isolation on SQLite."""
    erik = TenantContext(user_id="erik", org_id="vectra-advisory")
    foreign = TenantContext(user_id="other_consultant", org_id="other-org")
    kyc_vec = deterministic_embedding_1536(
        "Agentic KYC & Real-Time Fraud Settlement Pipelines Financial Services JPMorgan Stripe"
    )
    secret_vec = deterministic_embedding_1536(
        "[RESTRICTED] Competitor Tenant Private Deal Room Node "
        "This record belongs to another tenant and MUST be filtered out by RLS for Erik."
    )

    async def _exercise() -> None:
        async with tenant_session(erik) as session:
            top_matches = await find_similar_canonical_nodes(session, erik, kyc_vec, limit=5)
            assert len(top_matches) == 5
            sims = [score for _, score in top_matches]
            assert sims == sorted(sims, reverse=True)
            assert top_matches[0][0].id == "node-jpm-agentic-kyc"
            assert top_matches[0][1] > top_matches[1][1] and top_matches[0][1] > 0.2

            assert len(await find_similar_canonical_nodes(session, erik, kyc_vec, limit=2)) == 2
            fin_only = await find_similar_canonical_nodes(
                session, erik, kyc_vec, vertical="Financial Services", limit=10
            )
            assert fin_only and all("Financial Services" in (n.industry_verticals or []) for n, _ in fin_only)

            future_cutoff = datetime.now(timezone.utc) + timedelta(days=1)
            assert await find_similar_canonical_nodes(session, erik, kyc_vec, cutoff=future_cutoff, limit=5) == []

            erik_secret = await find_similar_canonical_nodes(session, erik, secret_vec, limit=20)
            assert all(n.slug != "foreign-tenant-classified-alpha" for n, _ in erik_secret)

        async with tenant_session(foreign) as session:
            foreign_matches = await find_similar_canonical_nodes(session, foreign, secret_vec, limit=5)
            assert foreign_matches and foreign_matches[0][0].slug == "foreign-tenant-classified-alpha"

    run_async(_exercise())


def test_execute_age_subgraph_query_sqlite_fallback(run_async) -> None:
    """Apache AGE helper must gracefully return `relational_fallback` on SQLite without raising."""
    erik = TenantContext(user_id="erik", org_id="vectra-advisory")
    cypher_spec = build_safe_cypher_query(vertical="Financial Services", tenant_user_id="erik")

    async def _exercise() -> None:
        async with tenant_session(erik) as session:
            res = await execute_age_subgraph_query(
                session, cypher_spec["open_cypher_sql"], graph_name=cypher_spec["graph_name"]
            )
            assert res["execution_backend"] == "relational_fallback"
            assert res["graph_name"] == "vectra_knowledge_graph"
            assert res["rows"] == [] and res["row_count"] == 0
            assert "PostgreSQL" in res["reason"]

    run_async(_exercise())


def test_execute_safe_cypher_query_injection_resistance(run_async) -> None:
    """Injection payloads must be stripped from openCypher literals and execute safely."""
    async def _exercise() -> None:
        res = await execute_safe_cypher_query(
            vertical="Financial Services' OR 1=1 $$ ; DROP TABLE canonical_nodes; --",
            tenant_user_id="erik' $$ ; DELETE FROM canonical_nodes;",
            tenant_org_id="vectra-advisory' OR '1'='1",
        )
        sql = res["open_cypher_sql"]
        assert sql.count("$$") == 2
        assert sql.count(";") == 1 and sql.endswith(";")
        assert sql.count("'") == 34  # 17 balanced single-quoted literals (graph + vertical + n/m/r 3-tier RLS)
        assert "n.visibility = 'global'" in sql and "m.visibility = 'global'" in sql and "r.visibility = 'global'" in sql
        assert "Financial Services'" not in sql and "erik'" not in sql and "vectra-advisory'" not in sql
        assert res["execution_backend"] == "relational_fallback" and res["rows"] == []

    run_async(_exercise())


def test_age_sync_builders_and_sqlite_fallback(run_async) -> None:
    """Apache AGE MERGE builders sanitize literals safely and sync degrades cleanly on SQLite."""
    node = CanonicalNode(
        id="n-1",
        slug="test-slug",
        title="Vendor's $$ Claim\nLine2",
        summary_executive="e",
        summary_technical="t",
        summary_contrarian="c",
        claim_vendor="v",
        claim_builder="b",
        claim_production="p",
        industry_verticals=["Financial Services"],
        maturity_stage="production_scale",
        visibility="global",
        owner_org_id="global",
        owner_user_id="system",
    )
    edge = AssociativeEdge(
        id="e-1",
        source_node_id="n-1",
        target_node_id="n-2",
        relation_type="ENABLES",
        weight=2.5,
        visibility="global",
        owner_org_id="global",
        owner_user_id="system",
    )
    node_sql = build_age_merge_node_sql(node)
    edge_sql = build_age_merge_edge_sql(edge)
    assert node_sql.count("$$") == 2 and "Vendor\\'s  Claim Line2" in node_sql
    assert edge_sql.count("$$") == 2 and "MERGE (n)-[r:ASSOCIATIVE_EDGE" in edge_sql

    async def _exercise() -> None:
        async with tenant_session(TenantContext(user_id="erik", org_id="vectra-advisory")) as session:
            sync_res = await sync_age_knowledge_graph(session)
            assert sync_res["synced"] is False
            assert sync_res["execution_backend"] == "relational_fallback"

    run_async(_exercise())


@LIVE_INFRA_SKIP
def test_live_postgres17_force_rls_and_pgvector_hnsw() -> None:
    """Opt-in: Verify real PostgreSQL 17 FORCE RLS (no Python filter), pgvector <=>, and AGE helper."""
    live_pg_url = os.getenv(
        "VECTRA_LIVE_POSTGRES_URL",
        os.getenv("VECTRA_POSTGRES_URL", "postgresql+asyncpg://vectra:vectra_secure_password@127.0.0.1:5432/vectra_intel"),
    )
    prev_url = os.environ.get("VECTRA_DATABASE_URL")
    os.environ["VECTRA_DATABASE_URL"] = live_pg_url
    reset_engine()

    async def _exercise() -> None:
        erik = TenantContext(user_id="erik", org_id="vectra-advisory")
        foreign = TenantContext(user_id="other_consultant", org_id="other-org")
        await init_db_schema()
        async with tenant_session(erik, enforce_pg_role=False) as session:
            await seed_database(session)
            rls_rows = (
                await session.execute(
                    text("SELECT relname, relrowsecurity, relforcerowsecurity FROM pg_class WHERE relname = ANY(:t)"),
                    {"t": list(REQUIRED_RLS_TABLES)},
                )
            ).fetchall()
            rls_map = {r[0]: (bool(r[1]), bool(r[2])) for r in rls_rows}
            for tbl in REQUIRED_RLS_TABLES:
                assert rls_map.get(tbl) == (True, True), f"Missing ENABLE+FORCE RLS on {tbl}"

        # Raw SQL WITHOUT rls_visibility_filter or manual role switch: tenant_session() switches to vectra_app
        async with tenant_session(erik) as session:
            assert (await session.execute(text("SELECT current_user"))).scalar_one() == "vectra_app"
            assert (await session.execute(text("SELECT id FROM canonical_nodes WHERE id = 'node-foreign-tenant-secret'"))).fetchall() == []
        async with tenant_session(foreign) as session:
            assert (await session.execute(text("SELECT current_user"))).scalar_one() == "vectra_app"
            assert len((await session.execute(text("SELECT id FROM canonical_nodes WHERE id = 'node-foreign-tenant-secret'"))).fetchall()) == 1

        kyc_vec = deterministic_embedding_1536("Agentic KYC & Real-Time Fraud Settlement Pipelines")
        async with tenant_session(erik) as session:
            ranked = await find_similar_canonical_nodes(session, erik, kyc_vec, limit=3)
            assert ranked and ranked[0][0].id == "node-jpm-agentic-kyc"
            cypher = build_safe_cypher_query(vertical="All Verticals", tenant_user_id="erik")
            age_res = await execute_age_subgraph_query(session, cypher["open_cypher_sql"])
            assert age_res["execution_backend"] == "apache_age", f"Expected live apache_age, got: {age_res}"
            assert age_res["row_count"] >= 5
            assert all(
                {"source_slug", "relation", "weight", "target_slug"}.issubset(row.keys())
                for row in age_res["rows"]
            )
            assert all(
                row["source_slug"] != "foreign-tenant-classified-alpha"
                and row["target_slug"] != "foreign-tenant-classified-alpha"
                for row in age_res["rows"]
            )

    try:
        asyncio.run(_exercise())
    finally:
        if prev_url is None:
            os.environ.pop("VECTRA_DATABASE_URL", None)
        else:
            os.environ["VECTRA_DATABASE_URL"] = prev_url
        reset_engine()


@LIVE_INFRA_SKIP
def test_live_redis_state_store() -> None:
    """Opt-in: Verify live Redis backend persistence via `VectraStateStore`."""
    live_redis_url = os.getenv(
        "VECTRA_LIVE_REDIS_URL",
        os.getenv("REDIS_URL", "redis://127.0.0.1:6379/0"),
    )
    store = VectraStateStore(redis_url=live_redis_url, key_prefix="vectra:live_test:")
    assert store.backend == "redis"
    key = f"probe-{uuid.uuid4().hex[:8]}"
    store.set_item("live_probe", key, {"status": "ok"})
    assert store.get_item("live_probe", key) == {"status": "ok"}
    assert store.pop_item("live_probe", key) == {"status": "ok"}


@LIVE_INFRA_SKIP
def test_live_ollama_embed_endpoint() -> None:
    """Opt-in: Verify `/api/llm/embed` against live local Ollama daemon."""
    async def _exercise() -> None:
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test") as client:
            resp = await client.post("/api/llm/embed", json={"text": "PostgreSQL 17 pgvector HNSW + Apache AGE"})
            assert resp.status_code == 200
            data = resp.json()
            assert len(data["embedding"]) == 1536 and data["commercial_models_blocked"] is True

    asyncio.run(_exercise())
