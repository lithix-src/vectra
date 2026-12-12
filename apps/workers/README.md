# `vectra-workers` — Temporal.io Ingestion, KMS Rotation & Collector Scheduler (`/apps/workers`)

`vectra-workers` implements the Temporal.io workflows, worker-memory KMS decryption boundary, live local-embedding 14-day semantic clustering, and the persistent RSS 2.0 / Atom / SEC EDGAR collector pack scheduler. All modules adhere to the `<= 350 + 20%` (`420` LOC) standard in [`../../AGENTS.md`](../../AGENTS.md).

---

## Table of Contents
1. [Module Map & Security Boundary](#1-module-map--security-boundary)
2. [Workflows, Activities & Scheduler Reference](#2-workflows-activities--scheduler-reference)
3. [Curated & Live Collector Packs (`tasks.py`)](#3-curated--live-collector-packs-taskspy)
4. [Idempotent 14-Day Canonical Clustering (`cosine > 0.84`)](#4-idempotent-14-day-canonical-clustering-cosine--084)
5. [Running Locally (`mise` / `uv`)](#5-running-locally-mise--uv)

---

## 1. Module Map & Security Boundary

| File | Key Symbols | Responsibility |
| :--- | :--- | :--- |
| [`worker.py`](./worker.py) | `MultiTierIngestionWorkflow`, `ScheduledCollectorWorkflow`, `register_temporal_schedules`, `refresh_x_oauth2_tokens_activity`, `cluster_and_attach_source_activity`, `collect_public_enterprise_feeds_activity`, `run_collector_pack_activity` | Temporal worker fleet (`vectra-intelligence-queue`), worker-only `AES-256-GCM` KMS decryption, live local-embedding clustering, and durable schedule registration. |
| [`tasks.py`](./tasks.py) | `_strip_html`, `parse_rss_or_atom_xml`, `run_collector_pack`, `get_collector_schedule_status`, `configure_collector_schedule` | Live HTTP RSS 2.0 / Atom / SEC EDGAR feed parser (`SEC_EDGAR_USER_AGENT`), HTML/entity sanitization (`_strip_html`), and persistent worker polling registry. |
| [`collector_packs.py`](./collector_packs.py) | `CURATED_COLLECTOR_PACKS`, `SEC_EDGAR_USER_AGENT` | Curated & keyless public feed definitions (`f500_ai_capex`, `sec_edgar_8k`, `nist_eu_ai_act`, `model_ecosystem_benchmarks`). |

- **Strict KMS Decryption Boundary**: `user_integrations` credentials sealed by [`KMSEnvelopeVault`](../../packages/db/vectra_db/vault.py) are decrypted **only** inside worker memory (`decrypt_in_worker_memory()`).
- **Dual Execution Mode**: Both `MultiTierIngestionWorkflow.run()` and `ScheduledCollectorWorkflow.run()` use `workflow.execute_activity(...)` inside a live Temporal server sandbox and fall back cleanly to direct async execution in containerless runs.

---

## 2. Workflows, Activities & Scheduler Reference

| Symbol | Module | Purpose |
| :--- | :--- | :--- |
| `MultiTierIngestionWorkflow` | [`worker.py`](./worker.py) | Orchestrates OAuth token rotation followed by public & regulatory feed collection. |
| `ScheduledCollectorWorkflow` | [`worker.py`](./worker.py) | Executes a scheduled collector pack (`run_collector_pack_activity`) inside Temporal or in-process. |
| `register_temporal_schedules` | [`worker.py`](./worker.py) | Registers enabled collector packs as Temporal `Schedule` intervals (`vectra-collector-<pack_id>`), degrading gracefully when the Temporal daemon is offline. |
| `refresh_x_oauth2_tokens_activity` | [`worker.py`](./worker.py) | Decrypts `x_oauth2` tokens in memory, rotates access tokens, and re-seals the `AES-256-GCM` envelope. |
| `cluster_and_attach_source_activity` | [`worker.py`](./worker.py) | Embeds incoming signals (`1536-d` via live local `embed_text_local_1536` with deterministic fallback), clusters at `cosine >= 0.84`, and idempotently upserts `NodeSource` citations. |
| `run_collector_pack` | [`tasks.py`](./tasks.py) | Runs one or all collector packs (`allow_live_http` optional) with deterministic curated fallback and persists run timestamps. |
| `parse_rss_or_atom_xml` / `_strip_html` | [`tasks.py`](./tasks.py) | Parses RSS 2.0 / Atom XML and strips HTML tags, scripts/styles, and `&amp;`/`&nbsp;` entities into plain English quotes. |
| `configure_collector_schedule` | [`tasks.py`](./tasks.py) | Updates and persists polling intervals (`5–1440` minutes) and `enabled` flags via [`VectraStateStore`](../../apps/api/state_store.py) / compact JSON fallback. |

---

## 3. Curated & Live Collector Packs (`tasks.py`)

1. **`f500_ai_capex`**: Fortune 500 Engineering & AI CapEx Telemetry (Netflix, Stripe engineering feeds).
2. **`sec_edgar_8k`**: SEC EDGAR Form 10-K / 8-K AI Operational Disclosures (compliant `SEC_EDGAR_USER_AGENT`).
3. **`nist_eu_ai_act`**: NIST AI RMF / EU AI Act Annex IV / OCC SR 11-7 regulatory feeds.
4. **`model_ecosystem_benchmarks`**: Keyless public release feeds tracking Popular Business Models & Top 3 OSS Models (#1 Qwen, #2 DeepSeek, #3 Meta Llama).

---

## 4. Idempotent 14-Day Canonical Clustering (`cosine > 0.84`)

1. Attempts live local `1536-d` embedding via `embed_text_local_1536()` ([`llm_runtime.py`](../../apps/api/llm_runtime.py)) and falls back cleanly to [`deterministic_embedding_1536()`](../../packages/db/vectra_db/scoring.py) when Ollama/vLLM is offline.
2. Matches active 14-day `CanonicalNode` rows (`cosine >= 0.84` or domain title overlap) within the caller's `TenantContext` RLS scope.
3. Deduplicates `(node_id, exact_quote, owner_user_id, visibility)` on `NodeSource` so repeated scheduled runs refresh `published_at` without duplicating citations.

---

## 5. Running Locally (`mise` / `uv`)

```bash
mise run worker
# or directly via uv:
uv run python scripts/vectra_cli.py worker
```
