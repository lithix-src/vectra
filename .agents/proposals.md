# VECTRA — Proposals & Deferred Follow-Ups (`.agents/proposals.md`)

> Log of non-blocking improvements and deferred items discovered during intake and delivery. Prune items once delivered or rejected.

## Table of Contents
1. [Open Proposals](#1-open-proposals)

---

## 1. Open Proposals
1. **Slice S3 — Report-Specific Slides & Boardroom Parity**: Wire `report_prompt`, `key_findings`, `risks`, and `actions_90_day` into `build_subgraph_pptx()` (dynamic Slide 5) and Boardroom `/present/[sessionId]`, pass `report_scheme` to live Ollama, and assert `.pptx`/Boardroom output in E2E.
2. **Slice S4 — Container Networking, Build/Lint Gates, `doctor` & LOC Trim**: Fix `ollama:11434` in `litellm_config.yaml` and `docker-compose.prod.yml`, install/wire `eslint` or align `pnpm lint`, gate `next build`, add `vectra_cli.py doctor`, deduplicate `check`, include `Dockerfile.*` in Gate 2, and trim files `> 350` LOC.
3. **Slice S5 — Live Apache AGE Graph Population & Doc Portability**: Populate `vectra_knowledge_graph` vertices/edges on PostgreSQL with full RLS (`n`, `r`, `m`), document AGE usage, strip host-specific paths from docs, and add missing ToCs.
4. **Temporal Sandbox Passthrough & Retry Loop**: Wrap DB/SQLAlchemy imports in `apps/workers/worker.py` with `workflow.unsafe.imports_passed_through()` and add connection retry for live Temporal startup.
5. **Trust Ledger & Measured Pace**: Once delivery slices close regularly, add a lightweight JSONL trust ledger so weekly `delivery-review` runs compute measured pace forecasts.
