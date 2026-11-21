# IMPLEMENTATION_PLAN & STATE — VECTRA: Enterprise AI Intelligence & Advisory OS

> [!IMPORTANT]
> **Current Project State**: **PHASES 1–9 COMPLETE (`14/14` E2E, Hermetic Pytest, Frontend TS Unit Tests, Playwright E2E Suite & `6/6` Review Gates Verified) — MODULAR ARCHITECTURE ENFORCED**
> - **Mandatory Modularity & Dev Standard ([`AGENTS.md`](./AGENTS.md))**: Every authored file across Python, TypeScript/React, SQL, YAML, and Markdown is strictly capped at **`<= 350 + 20%` (`420` lines)** (all Phase 8 refactored files are **<= 350 lines**), enforced by **Gate 2** of [`scripts/review_gates.py`](./scripts/review_gates.py).
> - **Sovereign Local LLM & Embeddings**: [`apps/api/llm_policy.py`](./apps/api/llm_policy.py) & [`apps/api/llm_runtime.py`](./apps/api/llm_runtime.py) (`ollama` default, `VECTRA_BLOCK_COMMERCIAL_LLMS=true`).
> - **Zero-Trust MCP Mediation**: [`apps/api/mcp_catalog.py`](./apps/api/mcp_catalog.py), [`apps/api/mcp_jsonrpc.py`](./apps/api/mcp_jsonrpc.py), [`apps/api/mcp_gateway.py`](./apps/api/mcp_gateway.py) & [`apps/api/mcp_tools.py`](./apps/api/mcp_tools.py) (4 servers, 9 RLS-scoped tools, HMAC-signed `MCPMediatedEnvelope`).
> - **Documentation Sync**: Linked package `README.md`s with `## Table of Contents` enforced by **Gate 1**.

---

## Completed Delivery Milestones

| Phase | Scope | Key Modules & References | Status |
| :--- | :--- | :--- | :--- |
| **Phase 1–4** | Core Postgres 17 RLS + `pgvector` + AGE, KMS Envelope Vault, Temporal Workers, 3-Pane UI, Boardroom `.pptx` | [`packages/db/README.md`](./packages/db/README.md) • [`apps/workers/README.md`](./apps/workers/README.md) | Verified |
| **Phase 5** | Custom Signal Ingestion (`/api/signals/ingest`), Markdown Brief Export (`/api/export/brief`), `BroadcastChannel` Boardroom Sync | [`apps/api/routes_ingest_auth.py`](./apps/api/routes_ingest_auth.py) • [`apps/api/routes_copilot_deliverables.py`](./apps/api/routes_copilot_deliverables.py) | Verified |
| **Phase 6** | Sovereign Local LLM (`ollama` / `litellm_proxy` / `vllm`), Zero-Trust MCP Gateway, RSS/Atom & SEC EDGAR Collector Scheduler | [`apps/api/README.md`](./apps/api/README.md) • [`apps/workers/tasks.py`](./apps/workers/tasks.py) | Verified |
| **Phase 7** | Code Review Hardening, Interactive Collector Scheduler UI, `350 + 20%` (`420` LOC) Modular Decomposition & 6-Gate Pre-Commit Enforcement | [`AGENTS.md`](./AGENTS.md) • [`scripts/review_gates.py`](./scripts/review_gates.py) • [`apps/web/README.md`](./apps/web/README.md) | Verified |
| **Phase 8** | PG17+AGE+`pgvector` Container & Schema Parity, Per-Tenant HKDF KMS Vault, Signed HMAC Tenant Auth & CORS Lockdown, Redis/File `VectraStateStore`, Live Local Embeddings + Temporal Schedules, Sub-350 LOC Web/CLI Decomposition & `pytest` Suites | [`packages/db/Dockerfile.postgres`](./packages/db/Dockerfile.postgres) • [`apps/api/auth.py`](./apps/api/auth.py) • [`apps/api/state_store.py`](./apps/api/state_store.py) • [`tests/test_api_http_and_security.py`](./tests/test_api_http_and_security.py) | Verified |
| **Phase 9** | `mise.toml` DAG Runner, Verified 2026 AI Dataset, Responsive Whole-Page Scroll & Bottom Agentic Knowledge Base UX (`Ranked\|Latest`, `AuthSessionModal`), Native PG17 `pgvector`/AGE Queries (`pg_queries.py`), Hybrid `/api/knowledge/search` & `/timeline`, Real X OAuth PKCE Exchange, HTML-Stripping RSS Parser, Hermetic Pytest + Web TS Unit Tests + Playwright E2E | [`mise.toml`](./mise.toml) • [`packages/db/vectra_db/pg_queries.py`](./packages/db/vectra_db/pg_queries.py) • [`apps/api/routes_search.py`](./apps/api/routes_search.py) • [`apps/web/src/components/AgenticWorkflowBar.tsx`](./apps/web/src/components/AgenticWorkflowBar.tsx) • [`e2e/workspace.spec.ts`](./e2e/workspace.spec.ts) | Verified |

---

## Key Code Review Fixes & Hardening Highlights (Phases 7–8)
1. **PostgreSQL 17 (`pgvector` + Apache AGE) Parity & HKDF KMS ([`packages/db/Dockerfile.postgres`](./packages/db/Dockerfile.postgres), [`models.py`](./packages/db/vectra_db/models.py), [`vault.py`](./packages/db/vectra_db/vault.py))**: Unified `VARCHAR(64)` IDs and `EmbeddingVector(1536)` `TypeDecorator` across PG17 and SQLite, and wired `derive_tenant_kek_hkdf()` directly into `KMSEnvelopeVault(tenant_id=...)`.
2. **Signed Tenant Auth, CORS & Persistent State ([`apps/api/auth.py`](./apps/api/auth.py), [`state_store.py`](./apps/api/state_store.py))**: Replaced wildcard CORS with `VECTRA_ALLOWED_ORIGINS`, added HMAC-SHA256 Bearer auth (`VECTRA_AUTH_MODE=dev|strict` + `POST /api/auth/token`), and persisted PKCE states, Boardroom sessions, collector schedules, and MCP audit logs across restarts (Redis with atomic JSON fallback).
3. **Live Local Embeddings & Temporal Collector Schedules ([`apps/workers/worker.py`](./apps/workers/worker.py), [`tasks.py`](./apps/workers/tasks.py))**: Clustering attempts live `embed_text_local_1536()` before deterministic fallback, with `ScheduledCollectorWorkflow` + `register_temporal_schedules()` and idempotent citation deduplication.
4. **Sub-350 LOC Web & CLI Refactor + Automated Pytest Suites ([`useVectraDeliverables.ts`](./apps/web/src/hooks/useVectraDeliverables.ts), [`apiClient.ts`](./apps/web/src/lib/apiClient.ts), [`vectra_runtime.py`](./scripts/vectra_runtime.py), [`tests/`](./tests))**: Decomposed all oversized web/CLI modules well below `350` lines and added HTTP/ASGI security and DB/worker `pytest` suites (`uv run python scripts/vectra_cli.py test`).
