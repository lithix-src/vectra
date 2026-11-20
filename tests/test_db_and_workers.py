"""Automated Unit & Integration Tests for VECTRA DB, HKDF KMS Vault, Scoring & Workers (`tests/test_db_and_workers.py`).

Covers:
- Per-tenant HKDF-SHA256 KEK derivation & AES-256-GCM KMS vault encryption/decryption
- Cross-tenant KEK, AAD context, and ciphertext/tag tamper rejection (`InvalidTag`)
- Dynamic composite score breakdown parity (`base_signal + source_authority + graph_centrality`)
- Standards-compliant RSS 2.0 / Atom XML parser edge cases (`parse_rss_or_atom_xml`)
- Idempotent citation deduplication in `cluster_and_attach_source_activity`
"""
from __future__ import annotations

import asyncio
import sys
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest
from cryptography.exceptions import InvalidTag
from sqlalchemy import delete, select

ROOT_DIR = Path(__file__).resolve().parents[1]
for extra_path in (ROOT_DIR / "packages" / "db", ROOT_DIR / "apps" / "workers", ROOT_DIR / "apps" / "api"):
    path_str = str(extra_path)
    if path_str not in sys.path:
        sys.path.insert(0, path_str)

from tasks import parse_rss_or_atom_xml  # noqa: E402
from vectra_db import (  # noqa: E402
    EncryptedEnvelope,
    KMSEnvelopeVault,
    NodeSource,
    TenantContext,
    compute_composite_score,
    derive_tenant_kek_hkdf,
    init_db_schema,
    seed_database,
    tenant_session,
)
from vectra_db.scoring import (  # noqa: E402
    AUTHORITY_MULTIPLIER,
    RELATION_CENTRALITY_BONUS,
    compute_recency_decay,
)
from worker import IngestItemPayload, cluster_and_attach_source_activity  # noqa: E402


@pytest.fixture(scope="module")
def run_async():
    """Provide a single persistent event loop for module-scoped async DB/worker tests."""
    with asyncio.Runner() as runner:
        async def _bootstrap() -> None:
            await init_db_schema()
            async with tenant_session(TenantContext(user_id="erik", org_id="vectra-advisory")) as session:
                await seed_database(session)

        runner.run(_bootstrap())
        yield runner.run


def test_hkdf_tenant_kek_determinism_and_isolation() -> None:
    """HKDF-SHA256 tenant KEKs must be 32 bytes, deterministic per tenant, and distinct across tenants."""
    kek_erik_1 = derive_tenant_kek_hkdf("erik@vectra-advisory", master_secret="test-master-secret")
    kek_erik_2 = derive_tenant_kek_hkdf("erik@vectra-advisory", master_secret="test-master-secret")
    kek_other = derive_tenant_kek_hkdf("analyst@foreign-tenant", master_secret="test-master-secret")
    kek_rotated = derive_tenant_kek_hkdf("erik@vectra-advisory", master_secret="rotated-master-secret")

    assert len(kek_erik_1) == 32
    assert kek_erik_1 == kek_erik_2
    assert kek_erik_1 != kek_other
    assert kek_erik_1 != kek_rotated


def test_kms_vault_per_tenant_hkdf_roundtrip_and_tamper_rejection() -> None:
    """Per-tenant HKDF KMS vault round-trips cleanly and rejects cross-tenant KEK, AAD, and byte tampering."""
    secret_payload = {
        "access_token": "x_pkce_at_secret_987654",
        "refresh_token": "x_pkce_rt_secret_123456",
        "scope": "bookmark.read tweet.read",
    }

    # Backward-compatible default (no tenant_id) still round-trips
    legacy_vault = KMSEnvelopeVault(master_secret="unit-test-kms-master")
    legacy_env = legacy_vault.encrypt_payload(secret_payload, aad_context="erik:x_oauth2")
    assert legacy_vault.decrypt_in_worker_memory(legacy_env, aad_context="erik:x_oauth2") == secret_payload

    # Per-tenant HKDF-isolated vaults
    vault_erik = KMSEnvelopeVault(master_secret="unit-test-kms-master", tenant_id="erik@vectra-advisory")
    vault_foreign = KMSEnvelopeVault(master_secret="unit-test-kms-master", tenant_id="mallory@rival-org")

    sealed = vault_erik.encrypt_payload(secret_payload, aad_context="erik:x_oauth2")
    assert sealed.ciphertext != b""
    assert len(sealed.encryption_iv) == 12
    assert len(sealed.auth_tag) == 16
    assert vault_erik.decrypt_in_worker_memory(sealed, aad_context="erik:x_oauth2") == secret_payload

    # 1. Cross-tenant KEK mismatch must fail decryption
    with pytest.raises(InvalidTag):
        vault_foreign.decrypt_in_worker_memory(sealed, aad_context="erik:x_oauth2")

    # 1b. Per-call tenant_id override isolates KEK even on the same vault instance
    override_env = legacy_vault.encrypt_payload(secret_payload, aad_context="erik:x_oauth2", tenant_id="tenant-alpha")
    assert (
        legacy_vault.decrypt_in_worker_memory(override_env, aad_context="erik:x_oauth2", tenant_id="tenant-alpha")
        == secret_payload
    )
    with pytest.raises(InvalidTag):
        legacy_vault.decrypt_in_worker_memory(override_env, aad_context="erik:x_oauth2", tenant_id="tenant-beta")

    # 2. AAD context tampering must fail decryption
    with pytest.raises(InvalidTag):
        vault_erik.decrypt_in_worker_memory(sealed, aad_context="mallory:x_oauth2")

    # 3. Ciphertext bit-flip must fail GCM authentication
    flipped_ct = bytes([sealed.ciphertext[0] ^ 0xFF]) + sealed.ciphertext[1:]
    tampered_ct_env = EncryptedEnvelope(
        encrypted_dek=sealed.encrypted_dek,
        encryption_iv=sealed.encryption_iv,
        ciphertext=flipped_ct,
        auth_tag=sealed.auth_tag,
    )
    with pytest.raises(InvalidTag):
        vault_erik.decrypt_in_worker_memory(tampered_ct_env, aad_context="erik:x_oauth2")

    # 4. Auth tag tampering must fail GCM authentication
    flipped_tag = bytes([sealed.auth_tag[0] ^ 0x01]) + sealed.auth_tag[1:]
    tampered_tag_env = EncryptedEnvelope(
        encrypted_dek=sealed.encrypted_dek,
        encryption_iv=sealed.encryption_iv,
        ciphertext=sealed.ciphertext,
        auth_tag=flipped_tag,
    )
    with pytest.raises(InvalidTag):
        vault_erik.decrypt_in_worker_memory(tampered_tag_env, aad_context="erik:x_oauth2")


def test_composite_score_breakdown_parity_and_bounds() -> None:
    """Composite score must equal (base_signal + source_authority + graph_centrality) * clamped_weight."""
    ref_now = datetime(2026, 11, 20, 12, 0, 0, tzinfo=timezone.utc)
    sources = [
        (1, ref_now - timedelta(days=2)),
        (2, ref_now - timedelta(days=10)),
        (3, ref_now),
    ]
    edges = [
        ("ENABLES", 2.0),
        ("CASE_STUDY_OF", 1.5),
        ("REGULATES", 1.0),
    ]

    result = compute_composite_score(
        sources=sources,
        incident_edges=edges,
        consultant_weight=1.8,
        base_signal_score=80.0,
        now=ref_now,
    )

    expected_base = 80.0 * 0.35
    expected_source = sum(
        AUTHORITY_MULTIPLIER[tier] * compute_recency_decay(ts, ref_now) * 9.5 for tier, ts in sources
    )
    expected_centrality = sum(RELATION_CENTRALITY_BONUS[rel] * weight for rel, weight in edges)
    expected_composite = round((expected_base + expected_source + expected_centrality) * 1.8, 1)

    assert result["base_signal_component"] == round(expected_base, 2)
    assert result["source_authority_component"] == round(expected_source, 2)
    assert result["graph_centrality_component"] == round(expected_centrality, 2)
    assert result["consultant_weight"] == 1.8
    assert result["composite_score"] == expected_composite

    # Parity check directly from reported breakdown fields
    reconstructed = round(
        (
            result["base_signal_component"]
            + result["source_authority_component"]
            + result["graph_centrality_component"]
        )
        * result["consultant_weight"],
        1,
    )
    assert abs(result["composite_score"] - reconstructed) <= 0.1

    # Weight clamping [0.5, 5.0] and recency decay monotonicity
    low = compute_composite_score(sources=[(1, ref_now)], incident_edges=[], consultant_weight=0.1, now=ref_now)
    high = compute_composite_score(sources=[(1, ref_now)], incident_edges=[], consultant_weight=9.5, now=ref_now)
    stale = compute_composite_score(
        sources=[(1, ref_now - timedelta(days=10))], incident_edges=[], consultant_weight=1.0, now=ref_now
    )
    fresh = compute_composite_score(sources=[(1, ref_now)], incident_edges=[], consultant_weight=1.0, now=ref_now)
    assert low["consultant_weight"] == 0.5
    assert high["consultant_weight"] == 5.0
    assert fresh["source_authority_component"] > stale["source_authority_component"]
    assert abs(compute_recency_decay(ref_now - timedelta(days=10), ref_now) - 0.5) < 1e-6


def test_parse_rss_and_atom_xml_edge_cases() -> None:
    """Verify RSS 2.0, namespaced/plain Atom, truncation, max_items cap, and malformed XML resilience."""
    # Empty & malformed inputs never raise
    assert parse_rss_or_atom_xml("") == []
    assert parse_rss_or_atom_xml("   \n\t  ") == []
    assert parse_rss_or_atom_xml("<rss><channel><item><title>Broken") == []

    # RSS 2.0 with max_items cap and length truncation
    long_title = "T" * 300
    long_desc = "D" * 500
    rss_xml = f"""
    <rss version="2.0"><channel>
      <item><title>{long_title}</title><link>https://eng.example.com/1</link><description>{long_desc}</description></item>
      <item><title>Second Signal</title><link>https://eng.example.com/2</link><description>Brief telemetry</description></item>
      <item><title>Third Signal</title><link>https://eng.example.com/3</link><description>Should be capped</description></item>
    </channel></rss>
    """
    rss_items = parse_rss_or_atom_xml(rss_xml, max_items=2)
    assert len(rss_items) == 2
    assert len(rss_items[0]["title"]) == 240
    assert len(rss_items[0]["exact_quote"]) == 420
    assert rss_items[0]["direct_url"] == "https://eng.example.com/1"
    assert rss_items[1]["title"] == "Second Signal"

    # RSS 2.0 incomplete items (empty title or missing both link and description) are skipped
    incomplete_rss = """
    <rss version="2.0"><channel>
      <item><title></title><link>https://skip.no-title</link><description>skip</description></item>
      <item><title>No Link Or Desc</title></item>
      <item><title>Valid Item</title><link>https://eng.example.com/valid</link></item>
    </channel></rss>
    """
    filtered_rss = parse_rss_or_atom_xml(incomplete_rss, max_items=5)
    assert len(filtered_rss) == 1
    assert filtered_rss[0]["title"] == "Valid Item"
    assert filtered_rss[0]["exact_quote"] == "Valid Item"

    # Namespaced Atom feed with <link href="...">, <summary>, and <content> fallback
    atom_xml = """
    <feed xmlns="http://www.w3.org/2005/Atom">
      <entry>
        <title>SEC Form 8-K AI Risk Disclosure</title>
        <link href="https://www.sec.gov/Archives/edgar/data/1/8k.htm" />
        <summary>Quarterly production AI governance disclosure.</summary>
      </entry>
      <entry>
        <title>Fallback Content Only Entry</title>
        <content>Detailed content body when summary is absent.</content>
      </entry>
      <entry>
        <summary>Untitled entry should be ignored</summary>
      </entry>
    </feed>
    """
    atom_items = parse_rss_or_atom_xml(atom_xml, max_items=3)
    assert len(atom_items) == 2
    assert atom_items[0]["direct_url"] == "https://www.sec.gov/Archives/edgar/data/1/8k.htm"
    assert atom_items[0]["exact_quote"] == "Quarterly production AI governance disclosure."
    assert atom_items[1]["direct_url"] == "https://www.sec.gov/edgar"
    assert atom_items[1]["exact_quote"] == "Detailed content body when summary is absent."


def test_cluster_and_attach_source_idempotent_deduplication(run_async) -> None:
    """Repeated ingestion of an identical quote for the same tenant must deduplicate in place."""
    unique_quote = f"Idempotency verification quote [{uuid.uuid4().hex}] confirming deterministic KYC state graphs."
    payload_first = IngestItemPayload(
        title="Agentic KYC & Real-Time Fraud Settlement Pipelines",
        exact_quote=unique_quote,
        direct_url="https://sec.gov/edgar/idempotent-check-v1",
        source_type="sec_filing",
        source_name="Pytest Idempotency Collector",
        author_handle="@pytest_bot",
        authority_tier=1,
        provenance_license="subscriber_licensed",
        visibility="user_private",
        owner_user_id="erik",
        owner_org_id="vectra-advisory",
        industry_verticals=["Financial Services"],
    )
    payload_repeat = IngestItemPayload(
        title=payload_first.title,
        exact_quote=unique_quote,
        direct_url="https://sec.gov/edgar/idempotent-check-v2",
        source_type=payload_first.source_type,
        source_name=payload_first.source_name,
        author_handle=payload_first.author_handle,
        authority_tier=1,
        provenance_license="subscriber_licensed",
        visibility="user_private",
        owner_user_id="erik",
        owner_org_id="vectra-advisory",
        industry_verticals=["Financial Services"],
    )

    async def _exercise() -> None:
        tenant = TenantContext(user_id="erik", org_id="vectra-advisory")
        try:
            res_1 = await cluster_and_attach_source_activity(payload_first)
            res_2 = await cluster_and_attach_source_activity(payload_repeat)

            assert res_1["clustered_into_existing"] is True
            assert res_1["node_id"] == "node-jpm-agentic-kyc"
            assert res_2["node_id"] == res_1["node_id"]
            assert res_2["source_id"] == res_1["source_id"]

            async with tenant_session(tenant) as session:
                rows = (
                    await session.execute(
                        select(NodeSource).where(
                            NodeSource.node_id == res_1["node_id"],
                            NodeSource.exact_quote == unique_quote,
                            NodeSource.owner_user_id == "erik",
                        )
                    )
                ).scalars().all()
                assert len(rows) == 1
                assert rows[0].direct_url == "https://sec.gov/edgar/idempotent-check-v2"
        finally:
            async with tenant_session(tenant) as session:
                await session.execute(delete(NodeSource).where(NodeSource.exact_quote == unique_quote))
                await session.commit()

    run_async(_exercise())
