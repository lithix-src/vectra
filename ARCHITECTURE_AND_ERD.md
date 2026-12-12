# ARCHITECTURE_AND_ERD — VECTRA: Enterprise AI Intelligence & Advisory OS

> See [`AGENTS.md`](./AGENTS.md) for the mandatory `350 + 20%` (`420` LOC) modularity standard and [`DEPLOYMENT_AND_REVIEW_ARCHITECTURE.md`](./DEPLOYMENT_AND_REVIEW_ARCHITECTURE.md) for the 6-Gate local pre-commit review pipeline.

## Table of Contents
1. [High-Level System Architecture](#1-high-level-system-architecture)
2. [Database Entity-Relationship Diagram (ERD)](#2-database-entity-relationship-diagram-erd)
3. [Multi-Tenant Row-Level Security (RLS), AuthN & KMS Envelope Vault](#3-multi-tenant-row-level-security-rls-authn--kms-envelope-vault)
4. [Canonical Clustering & Composite Score Mathematics (`scoring.py`)](#4-canonical-clustering--composite-score-mathematics-scoringpy)
5. [Apache AGE Property Graph (`vectra_knowledge_graph`) Usage](#5-apache-age-property-graph-vectra_knowledge_graph-usage)

---

## 1. High-Level System Architecture

```mermaid
flowchart TD
    subgraph Sources["Multi-Tier Intelligence Sources"]
        X["X OAuth 2.0 PKCE (Lists, Bookmarks, Builder Threads)"]
        Email["Inbound Newsletter Webhook (intel+<user>@ingest.vectra.ai)"]
        Cookie["Encrypted Session Cookie / Browserbase (Paywalled Portals)"]
        Public["Curated & Live RSS/Atom Collectors (F500 CapEx, SEC 8-K, NIST/EU AI Act)"]
    end

    subgraph Workers["/apps/workers — worker.py & tasks.py"]
        TW["Temporal Worker Fleet & ScheduledCollectorWorkflow"]
        KMS["AES-256-GCM KMS + Per-Tenant HKDF-SHA256 (Worker-Only Decrypt)"]
        Cluster["Idempotent Canonical Clustering (Live Local Embed + Cosine > 0.84)"]
    end

    subgraph Storage["/packages/db — PG17 (Dockerfile.postgres: AGE + pgvector) + RLS"]
        PG[("PostgreSQL 17 (ENABLE + FORCE RLS) / SQLite Fallback")]
        VEC["EmbeddingVector(1536) (pgvector HNSW / SQLite JSON)"]
        AGE["Apache AGE Graph (3-Tier RLS OpenCypher)"]
        STATE[("VectraStateStore (Redis / Compact JSON Fallback)")]
    end

    subgraph MCP["/apps/api/mcp_*.py — Zero-Trust MCP Gateway & Broker"]
        MCPG["MCPZeroTrustGateway (JSON-RPC 2.0 /api/mcp/rpc, 4 Servers, 9 Tools)"]
        ENV["HMAC-Signed MCPMediatedEnvelope + KMS/Token Redaction + Persistent Audit"]
    end

    subgraph LocalLLM["/apps/api/llm_*.py — Sovereign Local LLM Runtime (0% Commercial Cloud)"]
        OLLAMA["Ollama Default (qwen2.5:14b-instruct + nomic-embed-text -> 1536-d)"]
        LITELLM["LiteLLM Local Proxy / vLLM / llama.cpp / LM Studio"]
    end

    subgraph API["/apps/api — Modular FastAPI Routers, AuthN & Services"]
        AUTH["auth.py (HMAC-SHA256 Tenant Auth dev|strict + CORS Allowlist)"]
        FAPI["main.py + routes_ingest_auth + routes_search + routes_briefs + routes_reports"]
        RAG["report_synthesis.py + Subgraph Co-Pilot (MCP-Mediated Prompted Reports)"]
        PPTX["pptx_generator.py (.pptx) & Report-Specific Executive Brief (.md)"]
    end

    subgraph Web["/apps/web/src — Modular Next.js 15 + React 19 (2-Pane Reader + Slide-In Brief)"]
        Panes["WorkspaceHeader + LeftRail (Topics|Reports) + TopicReader / SavedReportView + AgentBrief"]
        Modals["Modals: AuthSession, MCP Gateway, Local LLM, Collector Scheduler, IngestSignal, CypherMath"]
        Present["/present/[sessionId] Dual-Window BroadcastChannel Boardroom Mode"]
    end

    Sources --> TW
    Email --> FAPI
    TW <--> KMS
    TW --> Cluster --> PG
    PG --- VEC
    PG --- AGE
    FAPI <--> PG
    FAPI <--> STATE
    AUTH --> FAPI
    FAPI --> MCPG <--> PG
    MCPG --> ENV --> RAG
    RAG <--> OLLAMA
    RAG <--> LITELLM
    FAPI --> PPTX
    Panes <--> AUTH
    Modals <--> AUTH
    Panes --> Present
```

---

## 2. Database Entity-Relationship Diagram (ERD)

Full DDL and RLS policies live in [`packages/db/sql/init_extensions_and_rls.sql`](./packages/db/sql/init_extensions_and_rls.sql) and ORM definitions in [`packages/db/vectra_db/models.py`](./packages/db/vectra_db/models.py).

```mermaid
erDiagram
    USER_INTEGRATIONS {
        varchar64 id PK
        string owner_user_id
        string owner_org_id
        string provider "x_oauth2 | inbound_email | substack_session | github"
        string account_handle
        bytes encrypted_dek "12B dek_iv + KEK-wrapped 256-bit DEK"
        bytes encryption_iv "12-byte GCM nonce"
        bytes ciphertext "AES-256-GCM encrypted payload"
        bytes auth_tag "16-byte GCM authentication tag"
        string[] scopes
        string status "healthy | expiring_soon | expired"
    }

    CANONICAL_NODES {
        varchar64 id PK
        string slug UK
        string title
        text summary_executive
        text summary_technical
        text summary_contrarian
        text claim_vendor
        text claim_builder
        text claim_production
        string[] industry_verticals
        string maturity_stage "research | pilot | production_scale"
        float base_signal_score
        float consultant_weight "0.5x to 5.0x"
        string visibility "global | org_private | user_private"
        vector_1536 embedding "EmbeddingVector(1536): pgvector on PG, JSON on SQLite"
    }

    NODE_SOURCES {
        varchar64 id PK
        varchar64 node_id FK
        string source_type
        string source_name
        int authority_tier "1 | 2 | 3"
        string direct_url
        text exact_quote
        string provenance_license "public | subscriber_licensed"
        string visibility "global | org_private | user_private"
        string owner_user_id
        timestamp published_at
    }

    ASSOCIATIVE_EDGES {
        varchar64 id PK
        varchar64 source_node_id FK
        varchar64 target_node_id FK
        string relation_type "ENABLES | CONFLICTS_WITH | REGULATES | CASE_STUDY_OF | REPLACES"
        float weight "0.5 to 5.0"
        boolean is_user_created
        string visibility "global | org_private | user_private"
    }

    CONSULTANT_NOTES {
        varchar64 id PK
        varchar64 node_id FK
        string owner_user_id
        text markdown_content
        string[] extracted_wikilinks
    }

    CANONICAL_NODES ||--o{ NODE_SOURCES : "evidenced_by"
    CANONICAL_NODES ||--o{ ASSOCIATIVE_EDGES : "source_of"
    CANONICAL_NODES ||--o{ ASSOCIATIVE_EDGES : "target_of"
    CANONICAL_NODES ||--o{ CONSULTANT_NOTES : "annotated_by"
```

---

## 3. Multi-Tenant Row-Level Security (RLS), AuthN & KMS Envelope Vault

1. **PostgreSQL 17 `ENABLE` + `FORCE ROW LEVEL SECURITY` ([`init_extensions_and_rls.sql`](./packages/db/sql/init_extensions_and_rls.sql))**:
   - Scoped per transaction via `app.current_user_id` and `app.current_org_id` in [`session.py`](./packages/db/vectra_db/session.py), mirrored by `rls_visibility_filter()` on SQLite fallback.
   - Allows `user_private` (`[Subscriber Licensed]`) sources to attach onto shared `global` Canonical Nodes without cross-tenant leakage.
2. **Signed Tenant AuthN & CORS Allowlist ([`auth.py`](./apps/api/auth.py))**:
   - Verifies HMAC-SHA256 Bearer tokens (`VECTRA_AUTH_MODE=strict` enforces `HTTP 401` on missing/unsigned requests; `dev` falls back to query params) and restricts CORS to `VECTRA_ALLOWED_ORIGINS`.
3. **AES-256-GCM Envelope Vault & Per-Tenant HKDF ([`vault.py`](./packages/db/vectra_db/vault.py) & [`security.py`](./packages/db/vectra_db/security.py))**:
   - Per-record 256-bit DEKs wrapped under per-tenant `HKDF-SHA256` KEKs (`KMSEnvelopeVault(tenant_id=...)` -> `derive_tenant_kek_hkdf()`), with backward-compatible master-key fallback.
   - Decrypted **only** inside worker memory (`decrypt_in_worker_memory()`).

---

## 4. Canonical Clustering & Composite Score Mathematics ([`scoring.py`](./packages/db/vectra_db/scoring.py))

For each Canonical Node $i$ with visible sources $S_i$ and incident edges $E_i$:

$$\text{Recency\_Decay}(s) = \exp\left(-\lambda \cdot \Delta t_{\text{days}}(s)\right), \quad \lambda = \frac{\ln(2)}{10.0}$$

$$\text{Authority\_Multiplier}(s) = \begin{cases} 3.0 & \text{Tier 1 (Primary Filing / Production Telemetry / Regulatory)} \\ 2.1 & \text{Tier 2 (Verified Principal Builder / Paid Newsletter)} \\ 1.2 & \text{Tier 3 (Secondary Market Commentary)} \end{cases}$$

$$\text{Graph\_Centrality}(i) = \sum_{e \in E_i} w_e \cdot \alpha_{\text{rel}}(e), \quad \alpha_{\text{rel}} \in [3.5, 4.5]$$

$$\text{Composite\_Score}(i) = \operatorname{round}\!\left(\left(0.35 \cdot B_i + \sum_{s \in S_i} \text{Authority\_Multiplier}(s) \cdot \text{Recency\_Decay}(s) \cdot 9.5 + \text{Graph\_Centrality}(i)\right) \times \operatorname{clip}(W_i, 0.5, 5.0),\; 1\right)$$

---

## 5. Apache AGE Property Graph (`vectra_knowledge_graph`) Usage

- **Population & Idempotent Sync ([`age_sync.py`](./packages/db/vectra_db/age_sync.py))**: On PostgreSQL 17, `seed_database()` invokes `sync_age_knowledge_graph(session)` to idempotently `MERGE` all `CanonicalNode` vertices (carrying `id`, `slug`, `title`, `visibility`, `owner_org_id`, `owner_user_id`, `maturity_stage`, `industry_verticals`) and `ASSOCIATIVE_EDGE` relationships (`id`, `relation_type`, `weight`, `visibility`, `owner_org_id`, `owner_user_id`) into `vectra_knowledge_graph`, and grants read access on the graph schema to the non-superuser `vectra_app` role.
- **Querying with 3-Tier RLS ([`graph_service.py`](./apps/api/graph_service.py), [`pg_queries.py`](./packages/db/vectra_db/pg_queries.py))**: `GET /api/graph/cypher?vertical=...&execute=true` builds an injection-safe openCypher query enforcing 3-tier RLS (`global` | `org_private` | `user_private`) across source node `n`, target node `m`, and edge `r`. On PostgreSQL 17, `tenant_session()` pre-loads `'age'` before switching to `vectra_app` so `execute_age_subgraph_query()` executes natively (`execution_backend: "apache_age"`); on SQLite, it degrades cleanly to `execution_backend: "relational_fallback"`.
