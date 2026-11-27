# VECTRA — Session Continuity & Workspace State (`progress.md`)

> Live handoff state so restarting the editor, IDE, or agent session immediately preserves complete workspace context without re-discovery.

## Table of Contents
1. [Current Git & Delivery State](#1-current-git--delivery-state)
2. [Active Local Services & Runtime Environment](#2-active-local-services--runtime-environment)
3. [Verified Quality Gates & Test Baselines](#3-verified-quality-gates--test-baselines)
4. [Operational Policies (Container Images, Auth & Zero Mock Data)](#4-operational-policies-container-images-auth--zero-mock-data)
5. [Open Items & Recommended Next Actions](#5-open-items--recommended-next-actions)

---

## 1. Current Git & Delivery State
- **Branch**: `main` (SSH remote `origin`: `git@github-vectra:lithix-src/vectra.git`).
- **Completed Phases**: **Phases 1–15 complete** (full milestone ledger in [`IMPLEMENTATION_PLAN.md`](./IMPLEMENTATION_PLAN.md)):
  - **Phase 11 (`12d3f20`)**: Verified live PostgreSQL 17.12 (`age 1.7.0`, `vector 0.8.7`, `FORCE RLS`) + Redis 7.4 integration; fixed `Dockerfile.postgres` base tag, PG17 FK seed flush order, and `/api/llm/embed` guardrail flag.
  - **Phase 12 (`38d2f47`)**: Tenant-isolated persistent Agent Brief History (`GET/DELETE /api/copilot/history`, `BriefHistoryList.tsx`) + strict-auth end-to-end tests.
  - **Scroll Isolation (`afa3ee4`)**: Independent scrolling (`overscroll-contain`) across Library, Article/Saved Report, and Agent Brief panes.
  - **Phase 13 (`e12c469`)**: Saveable Prompted Reports (`GET/POST/PATCH/DELETE /api/reports`), prompt-responsive scheme classifier (`report_synthesis.py`), inline prompt regeneration, `Topics | Reports` Library switcher, and report-specific Slides/Memo/Boardroom exports.
  - **Phase 14 (`4e18477`)**: Removed all hardcoded frontend mock payloads (`DEFAULT_LLM_STATUS`, `DEFAULT_COLLECTOR_STATUS`, `DEFAULT_MCP_TOOLS`), migrated `useVectraRuntimeActions` to strict `vectraFetch`, cleared pre-filled dev fixture inputs, tightened backend PKCE state validation, and synced all root & package docs.
  - **Phase 15 (`1c2c20f` + container pruning & continuity)**: Drag-resizable Topics rail (`#left-rail-resize-handle`, persisted in `localStorage`), inline expanded readable selected topic cards (`TopicLibraryCard.tsx`), explicit `SCORE` + `#map-node-inspector-badge` Signal Score display on Knowledge Map nodes, automated `<= 2` versions/repo container image pruning (`prune-images`), and stateful continuity tracking (`progress.md`).

---

## 2. Active Local Services & Runtime Environment
- **FastAPI Backend (`vectra-api`)**: `http://localhost:8000` (`--reload`, auto-loads new routers).
- **Next.js 15 Advisory UI (`@vectra/web`)**: `http://localhost:3100` (started from `cd apps/web` with `NEXT_DIST_DIR=.next-e2e` so Tailwind resolves `apps/web/tailwind.config.ts` and never collides with `:3000` or `:3001`).
- **Sovereign Local LLM (Ollama)**: Online at `http://localhost:11434` (`llama3.1:8b` active, 11 local models discovered, `VECTRA_BLOCK_COMMERCIAL_LLMS=true`).
- **Persistent App State**: Runtime state persists via `VectraStateStore` (`REDIS_URL` or `packages/db/.vectra_runtime_state.json`), SQLite fallback `packages/db/vectra_intel.db`, and browser `localStorage` (`vectra_auth_token`, `vectra_left_rail_width`).

---

## 3. Verified Quality Gates & Test Baselines
- **Local 6-Gate Pre-Commit Review (`uv run python scripts/vectra_cli.py review`)**:
  - Gate 1: All 5 package `README.md` ToCs, relative Markdown links, `AGENTS.md`, and Zero GitHub Actions policy.
  - Gate 2: All authored files within `<= 350 + 20%` (`420` LOC) budget.
  - Gate 3: PostgreSQL 17 `ENABLE` + `FORCE ROW LEVEL SECURITY` across all 5 tables.
  - Gate 4: Python bytecode compilation (`compileall`).
  - Gate 5: All 15 UI DOM Test-IDs + strict `tsc --noEmit --noUnusedLocals`.
  - Gate 6: `14/14` Stack E2E checks + `27 passed` (+ 3 opt-in PG17/Redis skipped) `pytest` + `8/8` native Node TS unit tests.
- **Live WSL Chromium Playwright E2E (`e2e/`)**: `13/13` passing (`workspace.spec.ts`, `deep_flows.spec.ts`, `reports.spec.ts`, `workers: 1` serialized for live Ollama).

---

## 4. Operational Policies (Container Images, Auth & Zero Mock Data)
- **Container Image Hygiene (`<= 2` Versions Cap)**: Never retain unused container images or more than **2 versions per repository**. Run `uv run python scripts/vectra_cli.py prune-images` (or `mise run prune:images`); `deploy-up`, `deploy-down`, and `infra-down` also invoke it automatically. Only VECTRA-owned images and dangling layers are pruned by default — never touch active external pods (`mycelis/*`, `rancher/*`, `nats*`).
- **Zero Client-Side Mock Data**: Frontend hooks must hydrate exclusively from live API endpoints via `vectraFetch` (propagating `Authorization: Bearer` tokens when signed in).
- **Never Push Unasked**: Keep commits clean and local on `main` until explicitly asked to push to `origin/main`.

---

## 5. Open Items & Recommended Next Actions
1. **Push local `main` commits to `origin/main`** via `git push origin main` whenever Erik is ready (currently ahead of `origin/main` at `06c5636`).
2. **Optional Docker Build Cache Prune**: Global Docker build cache currently holds `~15.4GB` reclaimable across host projects; ask Erik before running `docker builder prune`.
3. **Dev Server Cleanup**: Stop the `:3100` Next.js dev server when Erik finishes live UI review.
