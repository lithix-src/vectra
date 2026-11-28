# VECTRA — Session Continuity & Handoff (`progress.md`)

> Safe-point handoff written on branch `wip/session-handoff` so restarting the editor or starting the next session resumes cleanly with zero context loss.

## Table of Contents
1. [Current State](#1-current-state)
2. [What Passed (With Gate Output)](#2-what-passed-with-gate-output)
3. [What Is Unfinished or Failing](#3-what-is-unfinished-or-failing)
4. [Exact Next Step](#4-exact-next-step)
5. [Items Not Committed](#5-items-not-committed)

---

## 1. Current State
- **Active Branch**: `slice/s1-s2-security-db-hardening` (branched from `wip/session-handoff` `ab930d7`; Slices S1 and S2 delivered & verified).
- **Intake & Planning Artifacts**: [`.agents/reviews/2026-11-27-intake.md`](./.agents/reviews/2026-11-27-intake.md), [`.agents/intent.md`](./.agents/intent.md), [`.agents/proposals.md`](./.agents/proposals.md).
- **Delivered in S1 & S2**:
  - **S1 (`829acaa`)**: Enforced `resolve_tenant_context` across all 10 previously unauthenticated routes under `VECTRA_AUTH_MODE=strict`, added `X-Vectra-Webhook-Signature` HMAC verification, locked server-side `VECTRA_BLOCK_COMMERCIAL_LLMS` + local/RFC1918 host allowlist (blocking SSRF/Azure/DeepSeek/xAI), forbade disabling MCP KMS redaction/RLS binding, bound `tenant_org_id` + payload SHA-256 into MCP HMAC and forced `generate_local_rag_synthesis` to read verified `mcp_envelope.payload`, scoped Boardroom sessions by owner (`404`), isolated per-tenant global node weight overrides & private edge creation, and added [`tests/test_security_hardening_s1.py`](./tests/test_security_hardening_s1.py).
  - **S2**: Added idempotent PG17 DDL + `vectra_app` (`NOSUPERUSER NOBYPASSRLS`) role invoked via `SET LOCAL ROLE vectra_app` in `tenant_session()`, unified per-tenant HKDF KMS across `seed.py`/`worker.py`/`routes_ingest_auth.py`, aligned ORM/SQL defaults & fixed Alembic async/SQLite execution, isolated `verify_vectra_stack.py` onto temp DB/state, enabled SQLite `WAL` + `busy_timeout` + `foreign_keys=ON`, hardened `VectraStateStore` with cross-process file locks / reload-before-write / Redis `WATCH`, and added [`tests/test_db_state_hardening_s2.py`](./tests/test_db_state_hardening_s2.py).
- **Local Runtime Services**: `:3100` Next.js preview listening (`:8000` FastAPI & `:11434` Ollama currently stopped); `0` VECTRA containers/images.

---

## 2. What Passed (With Gate Output)

### Full 6-Gate Local Review (`uv run python scripts/vectra_cli.py review`)
```text
[PASS] Gate 1: All 5 package READMEs (with ToC), AGENTS.md, relative Markdown links, and Zero GitHub Actions policy verified.
[PASS] Gate 2: All 125 authored files within 350 + 20% (420) LOC budget (largest: apps/api/llm_runtime.py at 369 lines).
[PASS] Gate 3: PostgreSQL 17 ENABLE + FORCE RLS verified across all 5 tables.
[PASS] Gate 4: Python bytecode & syntax compilation passed.
[PASS] Gate 5: All 15 UI Component test IDs & Next.js 15 TypeScript contracts verified.
[PASS] 1..14: All 14 verify_vectra_stack.py checks passed (RLS, AES-256-GCM/HKDF, Composite Score, Wikilinks, Webhook, Co-Pilot, PPTX, Collectors/AGE, Signal Ingest, MD Brief, Local LLM/1536-d, Zero-Commercial Guardrail, MCP JSON-RPC, MCP Security Guard).
pytest tests/: 27 passed, 3 skipped in 2.82s
node --test apps/web/tests/kb_ux.test.ts apps/web/tests/lib.test.ts: 8 passed, 0 failed
ALL TEAM CODE REVIEW, MODULARITY & SECURITY GATES PASSED
```

### Container Image Pruning (`uv run python scripts/vectra_cli.py prune-images`)
```text
[PASS] Pruned 0 old/dangling container image(s) (retention cap: <= 2 versions/repo).
```

### Live WSL Chromium Playwright E2E (`e2e/`)
- **13/13 tests passing** across [`e2e/workspace.spec.ts`](./e2e/workspace.spec.ts), [`e2e/deep_flows.spec.ts`](./e2e/deep_flows.spec.ts), and [`e2e/reports.spec.ts`](./e2e/reports.spec.ts) (`workers: 1`, serialized for live local Ollama `llama3.1:8b`), including independent pane scrolling, saveable prompted reports CRUD/regeneration/Memo export, drag-resizable Topics rail, inline expanded topic cards, and Knowledge Map Signal Score inspector/legend.

---

## 3. What Is Unfinished or Failing
- **Failing tests or gates**: **None (0 failing)**.
- **Pending operational items**:
  1. **Unpushed commits**: Local `main` (`613760f`) is 7 commits ahead of `origin/main` (`06c5636`), and this handoff lives on `wip/session-handoff` (not pushed).
  2. **3 opt-in live-container `pytest` tests skipped**: `tests/test_live_postgres_and_infra.py` skips 3 live PG17/Redis tests when container services are stopped (all 3 passed in Phase 11 against live PG17.12 + AGE 1.7.0 + `pgvector` 0.8.7 + Redis 7.4).
  3. **Live `:3100` dev server**: Still running for Erik's browser review; stop when review is finished.
  4. **Global Docker Build Cache (`~15.4GB` reclaimable)**: Untouched so host projects (`mycelis`) are not disrupted; prune only if Erik approves `docker builder prune`.

---

## 4. Exact Next Step
1. Review the handoff on `wip/session-handoff`, then if ready to publish local work to GitHub:
   ```bash
   git checkout main
   git merge --ff-only wip/session-handoff   # optional: fold handoff into main
   git push origin main
   ```
2. If you want to reclaim the host Docker build cache or stop the `:3100` preview server, run those explicitly after confirming.

---

## 5. Items Not Committed
- **None** — working tree is clean on `wip/session-handoff`. Untracked runtime/ephemeral files remain ignored by `.gitignore` (`packages/db/vectra_intel.db`, `packages/db/.vectra_runtime_state.json`, `apps/web/.next-e2e/`).
