# VECTRA — Product Intent & Approved Delivery Roadmap (`.agents/intent.md`)

> Concise record of product intent and human-approved architecture decisions. Keep clean and remove superseded entries as slices close.

## Table of Contents
1. [Core Product Intent](#1-core-product-intent)
2. [Approved Engineering Decisions](#2-approved-engineering-decisions)
3. [Active Slice Backlog](#3-active-slice-backlog)

---

## 1. Core Product Intent
VECTRA is Erik's multi-tenant Enterprise AI Intelligence & Advisory OS:
- **Zero-Trust & Sovereign Local-First**: Runs 100% local LLMs/embeddings (`VECTRA_BLOCK_COMMERCIAL_LLMS=true`) behind an HMAC-verified Zero-Trust MCP Gateway with true multi-tenant isolation (`global` | `org_private` | `user_private`).
- **Useful Out-of-the-Box Without Optional Auth Creds**: Public enterprise knowledge libraries, collectors, and local analysis remain usable even when optional external/auth credentials are not configured, while enforcing strict Bearer/HMAC boundaries whenever `VECTRA_AUTH_MODE=strict` is enabled.
- **Evidence-Backed Prompted Reporting & Model Ecosystem Context**: Users explore topics via a calm 2-pane reader / resizable Knowledge Map, contextualize across Most Popular Business Models (OpenAI GPT, Anthropic Claude, Google Gemini) and Top 3 OSS Models (#1 Qwen, #2 DeepSeek, #3 Meta Llama) without weakening the sovereign local LLM guardrail, and save reusable prompted reports whose deliverables (`.pptx`, `.md`, Boardroom) fully reflect each report.

---

## 2. Approved Engineering Decisions (`2026-11-27`)
1. **Execution Order**: Land **S1** (Security & Cross-Tenant Isolation) first, followed immediately by **S2** (PG17 non-superuser `NOBYPASSRLS` role, unified per-tenant HKDF KMS, ORM/Alembic parity, temp-isolated stack verifier, SQLite WAL & cross-process `VectraStateStore`).
2. **Apache AGE Graph (`vectra_knowledge_graph`)**: Populate vertices/edges on PostgreSQL and document its exact usage in S5.
3. **Production Optional Auth Ergonomics**: Keep VECTRA usable with public libraries even if optional auth credentials are missing (do not fail-fast startup solely on missing optional auth creds).
4. **Hygiene**: Maintain `.agents/` standard artifacts cleanly and prune obsolete files and old container images (`<= 2` versions per repository).

---

## 3. Active Slice Backlog
- **S1** (Security & Cross-Tenant Isolation Hardening): Delivered & verified (`829acaa` on `slice/s1-s2-security-db-hardening`).
- **S2** (PG17 Non-Superuser `vectra_app` RLS Role, Unified HKDF KMS, Alembic Async/SQLite Parity, Temp-Isolated Verifier, SQLite WAL & Cross-Process `VectraStateStore`): Delivered & live-verified against PostgreSQL 17.12 (`vectra_app` FORCE RLS + `pgvector` HNSW + Apache AGE + idempotent `alembic upgrade head`) and Redis 7.4 (`8c72ed0`, `91d07e6`, `1b91280`).
- **S3** (Report-Specific `.pptx` Slides, Boardroom Synthesis & Live-Ollama Scheme Parity): Delivered & published (`7955872` on `main`/`dev`).
- **S4** (Model Ecosystem Contextualization — Popular Business Models + Top 3 OSS Models across Library, Co-Pilot, Saved Reports, `.pptx`/`.md`, Boardroom & keyless public feeds): Delivered & verified on `slice/s4-model-ecosystem-context`.
- **S5** (Container Networking `ollama:11434`, `vectra_cli.py doctor`, Offline `lint` & Production `next build`, Gate 2 `Dockerfile.*` & Strict Gate 5, All `149/149` Authored Files `<= 350` LOC): Delivered & verified (`slice/s5-infra-gates-modularity`).
- **S6** (Populate Apache AGE `vectra_knowledge_graph`, 3-Tier `n`/`r`/`m` RLS OpenCypher, Strip Host Paths & Missing Doc ToCs): Delivered & live-verified on PG17 (`68b42fb`).
