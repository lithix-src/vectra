# `vectra-db` — Multi-Tenant Database, RLS, KMS Vault & Scoring Package (`/packages/db`)

`vectra-db` provides the persistence, security, and mathematical scoring foundation for **VECTRA**. It supports **PostgreSQL 17** (`Dockerfile.postgres` layering `pgvector` onto `apache/age:release_PG17_1.7.0` with baked `init_extensions_and_rls.sql` and `ENABLE` & `FORCE` Row-Level Security) in containers and an automatic **async SQLite** fallback (`vectra_intel.db`) with full schema/ORM and RLS parity (`rls_visibility_filter()`). All modules adhere to the `<= 350 + 20%` (`420` LOC) modularity standard in [`../../AGENTS.md`](../../AGENTS.md).

---

## Table of Contents
1. [Modular File Map & Key Responsibilities](#1-modular-file-map--key-responsibilities)
2. [Database Schema, PG17/SQLite Parity & 5 Core Tables](#2-database-schema-pg17sqlite-parity--5-core-tables)
3. [Multi-Tenant Row-Level Security (RLS) Isolation](#3-multi-tenant-row-level-security-rls-isolation)
4. [AES-256-GCM KMS Envelope Vault & Per-Tenant HKDF-SHA256](#4-aes-256-gcm-kms-envelope-vault--per-tenant-hkdf-sha256)
5. [Canonical Embedding, Cosine Clustering & Composite Score Math](#5-canonical-embedding-cosine-clustering--composite-score-math)
6. [Apache AGE Property Graph (`vectra_knowledge_graph`) Usage](#6-apache-age-property-graph-vectra_knowledge_graph-usage)
7. [Verification Commands (`mise` / `uv`)](#7-verification-commands-mise--uv)

---

## 1. Modular File Map & Key Responsibilities

| File | Key Symbols | Purpose |
| :--- | :--- | :--- |
| [`Dockerfile.postgres`](./Dockerfile.postgres) | `apache/age:release_PG17_1.7.0` + `pgvector` | Builds the PostgreSQL 17 container image with `age`, `vector`, and baked `init_extensions_and_rls.sql`. |
| [`sql/init_extensions_and_rls.sql`](./sql/init_extensions_and_rls.sql) | `ENABLE` + `FORCE ROW LEVEL SECURITY` + `vectra_app` | PostgreSQL 17 idempotent DDL enabling `uuid-ossp`, `vector`, `age`, non-superuser `vectra_app` (`NOBYPASSRLS`) role, and all 5 `VARCHAR(64)`-keyed tables + RLS policies. |
| [`vectra_db/models.py`](./vectra_db/models.py) | `EmbeddingVector`, `UserIntegration`, `CanonicalNode`, `NodeSource`, `AssociativeEdge`, `ConsultantNote` | SQLAlchemy 2.0 `DeclarativeBase` async ORM models aligned with PG17 SQL defaults and dialect-aware `EmbeddingVector(1536)`. |
| [`vectra_db/session.py`](./vectra_db/session.py) | `TenantContext`, `tenant_session`, `reset_engine`, `rls_visibility_filter` | Async engine/session manager executing `SET LOCAL ROLE vectra_app` + `app.current_user_id`/`org_id` on PG17, SQLite `WAL` + `busy_timeout` + `foreign_keys=ON`, and SQLite RLS filter. |
| [`vectra_db/age_sync.py`](./vectra_db/age_sync.py) | `sync_age_knowledge_graph`, `build_age_merge_node_sql`, `build_age_merge_edge_sql` | Idempotently `MERGE`s `CanonicalNode` vertices & `ASSOCIATIVE_EDGE` edges into PostgreSQL 17 Apache AGE (`vectra_knowledge_graph`) and grants read access to `vectra_app`. |
| [`vectra_db/pg_queries.py`](./vectra_db/pg_queries.py) | `find_similar_canonical_nodes`, `execute_age_subgraph_query` | Native PostgreSQL 17 `pgvector` HNSW cosine distance (`<=>`) search & Apache AGE openCypher execution with graceful SQLite/relational fallback. |
| [`vectra_db/vault.py`](./vectra_db/vault.py) | `KMSEnvelopeVault`, `EncryptedEnvelope` | `AES-256-GCM` envelope encryption with per-record wrapped 256-bit DEKs and optional per-tenant HKDF-SHA256 KEKs (worker-only decrypt). |
| [`vectra_db/security.py`](./vectra_db/security.py) | `derive_tenant_kek_hkdf()` | Deterministic per-tenant 256-bit KEK derivation via `HKDF-SHA256`, consumed by `KMSEnvelopeVault`. |
| [`vectra_db/scoring.py`](./vectra_db/scoring.py) | `deterministic_embedding_1536`, `cosine_similarity`, `compute_composite_score`, `extract_wikilinks` | `1536-d` vector projection, cosine clustering (`> 0.84`), real-time composite scoring (`base_signal_component` + `S_auth` + `G_centrality`), and `[[Wikilink]]` parser. |
| [`vectra_db/seed.py`](./vectra_db/seed.py) | `seed_database()` | Orchestrates modular fixtures from [`seed_nodes_core.py`](./vectra_db/seed_nodes_core.py), [`seed_nodes_verticals.py`](./vectra_db/seed_nodes_verticals.py), and [`seed_relations.py`](./vectra_db/seed_relations.py). |
| [`verify_vectra_stack.py`](./verify_vectra_stack.py) | `run_verification()` | Temp-isolated **14-stage** end-to-end verification suite covering RLS, KMS/HKDF, scoring, `[[Wikilinks]]`, webhooks, collectors, `.pptx`/`.md`, Local LLM, and Zero-Trust MCP without mutating workspace DB/state. |

---

## 2. Database Schema, PG17/SQLite Parity & 5 Core Tables

Both PostgreSQL 17 ([`sql/init_extensions_and_rls.sql`](./sql/init_extensions_and_rls.sql)) and SQLite ([`vectra_db/models.py`](./vectra_db/models.py)) share `VARCHAR(64)` / `String(64)` primary and foreign keys (defaulting to `uuid_generate_v4()::text` on PostgreSQL and `uuid4()` in Python) so deterministic seed IDs (e.g. `node-jpm-agentic-kyc`) and UUID strings work identically across dialects. `CanonicalNode.embedding` uses `EmbeddingVector(1536)`, compiling to `pgvector` `VECTOR(1536)` on PostgreSQL (falling back cleanly to `JSON` if `pgvector` is not installed) and `JSON` on SQLite.

See the full ERD in [`../../ARCHITECTURE_AND_ERD.md`](../../ARCHITECTURE_AND_ERD.md):
1. `user_integrations`: `AES-256-GCM` KMS-wrapped tokens/cookies (`x_oauth2`, `inbound_email`, `substack_session`, `github`).
2. `canonical_nodes`: 14-day intelligence nodes with `C-Suite`, `CTO`, and `Contrarian` summaries, Variant Diff claims, `consultant_weight` (`0.5x–5.0x`), and `EmbeddingVector(1536)` embeddings.
3. `node_sources`: Primary citations (`public` vs. `subscriber_licensed`, `global` | `org_private` | `user_private`).
4. `associative_edges`: Directed typed edges (`ENABLES`, `CONFLICTS_WITH`, `REGULATES`, `CASE_STUDY_OF`, `REPLACES`).
5. `consultant_notes`: Obsidian Markdown notes with `extracted_wikilinks` synced to `associative_edges`.

---

## 3. Multi-Tenant Row-Level Security (RLS) Isolation

Every transaction runs inside `tenant_session(TenantContext(user_id, org_id))`:
- **`global`**: Visible to all tenants.
- **`org_private`**: Visible only when `owner_org_id == app.current_org_id`.
- **`user_private`**: Visible only when `owner_user_id == app.current_user_id` (allowing private `[Subscriber Licensed]` quotes on shared `global` nodes without cross-tenant leakage).

---

## 4. AES-256-GCM KMS Envelope Vault & Per-Tenant HKDF-SHA256

- `KMSEnvelopeVault(master_secret=..., tenant_id=...)` wraps per-record 256-bit DEKs with 96-bit GCM nonces and AAD (`"{user_id}:{provider}"`).
- When `tenant_id` is passed to `KMSEnvelopeVault.__init__`, `encrypt_payload(..., tenant_id=...)`, or `decrypt_in_worker_memory(..., tenant_id=...)`, the vault derives a deterministic per-tenant 256-bit KEK via `derive_tenant_kek_hkdf(tenant_id, master_secret=...)` (`HKDF-SHA256`).
- When `tenant_id` is omitted, the vault preserves backward compatibility with the legacy SHA-256 master KEK (`VECTRA_KMS_MASTER_KEY`).
- Plaintext decryption occurs strictly in worker memory (`decrypt_in_worker_memory()` in [`../../apps/workers/worker.py`](../../apps/workers/worker.py)).

---

## 5. Canonical Embedding, Cosine Clustering & Composite Score Math

`compute_composite_score()` in [`vectra_db/scoring.py`](./vectra_db/scoring.py) returns `base_signal_component`, `source_authority_component`, `graph_centrality_component`, `consultant_weight`, and `composite_score`:

$$\text{Composite\_Score}(i) = \operatorname{round}\!\left(\left(0.35 \cdot B_i + \sum_{s \in S_i} \text{Authority}(s) \cdot \exp(-\lambda \Delta t_s) \cdot 9.5 + \sum_{e \in E_i} w_e \cdot \alpha_{\text{rel}}(e)\right) \times \operatorname{clip}(W_i, 0.5, 5.0),\; 1\right)$$

---

## 6. Apache AGE Property Graph (`vectra_knowledge_graph`) Usage

1. **Initialization**: [`sql/init_extensions_and_rls.sql`](./sql/init_extensions_and_rls.sql) creates `vectra_knowledge_graph` idempotently and grants `USAGE` + `SELECT` (plus default table privileges) to `vectra_app`.
2. **Population**: `seed_database()` calls `sync_age_knowledge_graph(session)` ([`vectra_db/age_sync.py`](./vectra_db/age_sync.py)), which `MERGE`s every `CanonicalNode` vertex and `ASSOCIATIVE_EDGE` relationship on PostgreSQL 17 and returns `relational_fallback` on SQLite.
3. **Live Querying**: Call `GET /api/graph/cypher?vertical=All%20Verticals&execute=true` (or `execute_age_subgraph_query()` inside `tenant_session()`). `session.py` pre-loads `'age'` before `SET LOCAL ROLE vectra_app`, and `build_safe_cypher_query()` filters `n`, `m`, and `r` by 3-tier RLS (`global` | `org_private` | `user_private`).

---

## 7. Verification Commands (`mise` / `uv`)

```bash
mise run verify && mise run test
# or directly via uv:
uv run python scripts/vectra_cli.py verify
uv run python scripts/vectra_cli.py test
uv run python scripts/vectra_cli.py review
```
