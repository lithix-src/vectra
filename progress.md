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
- **Active Branch**: `wip/session-handoff` (branched from `main` at `613760f`; never committed directly to `main` or `dev` during handoff).
- **Local `main` vs. `origin/main`**: `main` is **7 verified commits ahead** of `origin/main` (`06c5636`, remote `git@github-vectra:lithix-src/vectra.git`):
  - `613760f` — `chore(ops): enforce <=2 container image version pruning, persist rail width & sync progress state`
  - `1c2c20f` — `feat(web): resizable Topics rail width, inline expanded topic cards & clear Knowledge Map Signal Score nodes`
  - `4e18477` — `chore(phase14): remove frontend mock payloads, migrate runtime actions to strict vectraFetch & sync all docs`
  - `e12c469` — `feat(phase13): saveable prompted reports, prompt-responsive synthesis & report-specific exports`
  - `afa3ee4` — `fix(web): lock independent scrolling for Library, Article & Agent Brief panes`
  - `38d2f47` — `feat(phase12): persistent tenant-isolated Agent Brief History, replay UX & strict-auth E2E`
  - `12d3f20` — `fix(phase11): verify live PG17+AGE+pgvector & Redis, fix Dockerfile/seed FK flush/embed policy`
- **Completed Delivery Scope**: Phases 1–15 complete (see [`IMPLEMENTATION_PLAN.md`](./IMPLEMENTATION_PLAN.md) & [`HANDOFF.md`](./HANDOFF.md)).
- **Local Runtime Services**:
  - FastAPI (`vectra-api`): `http://localhost:8000` (`--reload`).
  - Next.js 15 (`@vectra/web`): `http://localhost:3100` (`NEXT_DIST_DIR=.next-e2e`).
  - Sovereign Local LLM (Ollama): `http://localhost:11434` (`llama3.1:8b` online, 11 local models, `VECTRA_BLOCK_COMMERCIAL_LLMS=true`).
- **Container Images**: Unused VECTRA images (`vectra-postgres-pg17-age-vector:local`, `redis:7.4-alpine`) removed; `<= 2` versions/repo pruning enforced via `uv run python scripts/vectra_cli.py prune-images` / `mise run prune:images`. Active external pods (`mycelis/*`, `rancher/*`, `nats*`, `searxng`, `pgvector:pg16`) untouched.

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
