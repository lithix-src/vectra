"""Slice S2 Database RLS Role, Unified HKDF KMS, Alembic & State Concurrency Tests (`tests/test_db_state_hardening_s2.py`)."""
from __future__ import annotations

import asyncio
import sys
from pathlib import Path

from sqlalchemy import select, text

ROOT_DIR = Path(__file__).resolve().parents[1]
for extra_path in (ROOT_DIR / "packages" / "db", ROOT_DIR / "apps" / "api", ROOT_DIR / "apps" / "workers"):
    if str(extra_path) not in sys.path:
        sys.path.insert(0, str(extra_path))

from state_store import VectraStateStore  # noqa: E402
from vectra_db import (  # noqa: E402
    EncryptedEnvelope,
    KMSEnvelopeVault,
    TenantContext,
    UserIntegration,
    init_db_schema,
    seed_database,
    tenant_session,
)
from worker import refresh_x_oauth2_tokens_activity  # noqa: E402


def test_unified_per_tenant_hkdf_kms_across_seed_and_worker() -> None:
    """Seeded integrations and rotated worker tokens both seal/decrypt under the exact same per-tenant HKDF KEK."""
    async def _exercise() -> None:
        await init_db_schema()
        ctx = TenantContext(user_id="erik", org_id="vectra-advisory")
        async with tenant_session(ctx, enforce_pg_role=False) as session:
            await seed_database(session)
            row = (
                await session.execute(
                    select(UserIntegration).where(
                        UserIntegration.owner_user_id == "erik",
                        UserIntegration.provider == "x_oauth2",
                    )
                )
            ).scalars().first()
            assert row is not None
            tenant_vault = KMSEnvelopeVault(tenant_id="erik@vectra-advisory")
            env = EncryptedEnvelope(row.encrypted_dek, row.encryption_iv, row.ciphertext, row.auth_tag)
            plain = tenant_vault.decrypt_in_worker_memory(env, aad_context="erik:x_oauth2")
            assert "access_token" in plain

        res = await refresh_x_oauth2_tokens_activity(owner_user_id="erik", owner_org_id="vectra-advisory")
        assert res["status"] == "rotated"

        async with tenant_session(ctx) as session:
            row2 = (
                await session.execute(
                    select(UserIntegration).where(
                        UserIntegration.owner_user_id == "erik",
                        UserIntegration.provider == "x_oauth2",
                    )
                )
            ).scalars().first()
            assert row2 is not None
            tenant_vault = KMSEnvelopeVault(tenant_id="erik@vectra-advisory")
            env2 = EncryptedEnvelope(row2.encrypted_dek, row2.encryption_iv, row2.ciphertext, row2.auth_tag)
            plain2 = tenant_vault.decrypt_in_worker_memory(env2, aad_context="erik:x_oauth2")
            assert plain2["access_token"].startswith("x_pkce_at_rotated_")

    asyncio.run(_exercise())


def test_state_store_cross_process_safety_and_sqlite_wal(tmp_path: Path) -> None:
    """Two independent VectraStateStore instances share disk state without clobbering; SQLite enforces WAL & FKs."""
    state_file = tmp_path / "shared_state.json"
    store_a = VectraStateStore(redis_url="", state_file=state_file)
    store_b = VectraStateStore(redis_url="", state_file=state_file)

    store_a.set_item("ns_a", "k1", "from_a")
    store_b.set_item("ns_b", "k2", "from_b")

    assert store_a.get_item("ns_b", "k2") == "from_b"
    assert store_b.get_item("ns_a", "k1") == "from_a"

    async def _check_pragmas() -> None:
        await init_db_schema()
        async with tenant_session(TenantContext(user_id="erik", org_id="vectra-advisory")) as session:
            jm = (await session.execute(text("PRAGMA journal_mode"))).scalar_one()
            fk = (await session.execute(text("PRAGMA foreign_keys"))).scalar_one()
            assert str(jm).lower() == "wal"
            assert int(fk) == 1

    asyncio.run(_check_pragmas())


def test_pg17_rls_ddl_defines_non_superuser_role_and_idempotent_alembic(tmp_path: Path) -> None:
    """SQL DDL defines `vectra_app` NOBYPASSRLS role + idempotent policies; Alembic runs cleanly on SQLite."""
    sql_text = (ROOT_DIR / "packages" / "db" / "sql" / "init_extensions_and_rls.sql").read_text(encoding="utf-8")
    assert "CREATE ROLE vectra_app NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;" in sql_text
    assert "GRANT vectra_app TO vectra;" in sql_text
    assert "DROP POLICY IF EXISTS rls_canonical_nodes_isolation ON canonical_nodes;" in sql_text

    from alembic import command
    from alembic.config import Config

    cfg = Config(str(ROOT_DIR / "packages" / "db" / "alembic.ini"))
    cfg.set_main_option("script_location", str(ROOT_DIR / "packages" / "db" / "alembic"))
    cfg.set_main_option("sqlalchemy.url", f"sqlite:///{(tmp_path / 'alembic_test.db').as_posix()}")
    command.upgrade(cfg, "head")
    command.downgrade(cfg, "base")
