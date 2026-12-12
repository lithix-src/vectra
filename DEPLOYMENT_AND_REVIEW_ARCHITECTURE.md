# DEPLOYMENT_AND_REVIEW_ARCHITECTURE — VECTRA

> [!IMPORTANT]
> **Mandatory Modularity & Review Standard ([`AGENTS.md`](./AGENTS.md))**: Every authored file in VECTRA targets **<= 350 lines** with a hard pre-commit cap of **`420` lines (`350 + 20%`)** enforced by [`scripts/review_gates.py`](./scripts/review_gates.py). All documentation is kept synchronized in lockstep with code changes via relative Markdown links.

---

## Table of Contents
1. [Team Workflow & 6-Gate Pipeline Diagram](#1-team-workflow--6-gate-pipeline-diagram)
2. [Standardized Lifecycle Commands (`mise.toml` & `scripts/vectra_cli.py`)](#2-standardized-lifecycle-commands-misetoml--scriptsvectra_clipy)
3. [6-Gate Local Pre-Commit Code Review & Audit (`review`)](#3-6-gate-local-pre-commit-code-review--audit-review)
4. [Workspace Clean-Up & State Reset (`clean`)](#4-workspace-clean-up--state-reset-clean)
5. [Zero-to-Running Instantiation & Concurrent Dev (`instantiate` / `dev`)](#5-zero-to-running-instantiation--concurrent-dev-instantiate--dev)
6. [Standardized Container Deployment (`infra-up` / `deploy-up`)](#6-standardized-container-deployment-infra-up--deploy-up)

---

## 1. Team Workflow & 6-Gate Pipeline Diagram

```mermaid
flowchart LR
    subgraph Host["Developer / Agent Workspace (WSL & Windows)"]
        Rules["AGENTS.md (350+20% LOC & Doc Sync Rules)"]
        Inst["vectra_cli.py instantiate"]
        Clean["vectra_cli.py clean"]
    end

    subgraph Review["6-Gate Local Pre-Commit Audit (scripts/review_gates.py)"]
        G1["Gate 1: 5/5 README ToCs + AGENTS.md"]
        G2["Gate 2: Modular LOC Budget (<= 420 Lines)"]
        G3["Gate 3: Postgres 17 ENABLE + FORCE RLS (5/5 Tables)"]
        G4["Gate 4: Python Bytecode Compile"]
        G5["Gate 5: 15 UI DOM Test-IDs + tsc --noEmit --noUnusedLocals"]
        G6["Gate 6: 14-Stage E2E + Pytest + Web TS Unit Tests"]
    end

    subgraph Deploy["Runtime & Container Stack"]
        Dev["vectra_cli.py dev (FastAPI + Next.js + Local Ollama)"]
        Containers["Rancher Desktop (Postgres 17 + pgvector + AGE, Redis, Temporal, LiteLLM)"]
    end

    Rules --> Inst --> Review
    Clean --> Review
    G1 --> G2 --> G3 --> G4 --> G5 --> G6
    G6 --> Dev
    G6 --> Containers
```

---

## 2. Standardized Lifecycle Commands ([`mise.toml`](./mise.toml) & [`scripts/vectra_cli.py`](./scripts/vectra_cli.py))

All team operations are expressed as a declarative DAG in [`mise.toml`](./mise.toml) (backed by [`scripts/vectra_cli.py`](./scripts/vectra_cli.py), [`scripts/review_gates.py`](./scripts/review_gates.py), and [`package.json`](./package.json)):

| Operation | `mise` DAG Command | `uv` Command | `pnpm` Alias | Description |
| :--- | :--- | :--- | :--- | :--- |
| **Simple Start** | `mise run start` | `uv run python scripts/vectra_cli.py dev` | `pnpm start` | Satisfies parallel bootstrap DAG (`setup:env`, `setup:py`, `setup:web`) and launches API (`:8000`) + Web (`:3000`). |
| **Bootstrap / Instantiate** | `mise run bootstrap` | `uv run python scripts/vectra_cli.py instantiate` | `pnpm instantiate` | Creates `.env`, provisions `.venv` & `.git/hooks/pre-commit`, installs `node_modules`. |
| **Workspace Doctor** | `mise run doctor` | `uv run python scripts/vectra_cli.py doctor` | `pnpm doctor` | Verifies `uv`, `.venv`, Node, `.env`, DB config, `<= 350`/`420` LOC health, plus non-fatal Ollama/Docker checks. |
| **Team Code Review** | `mise run review` | `uv run python scripts/vectra_cli.py review` | `pnpm review` | Runs all 6 architecture, `350+20%` LOC modularity (incl. `Dockerfile.*`), RLS, strict `tsc`, 14-stage E2E, pytest & web TS gates. |
| **Automated Pytest Suite** | `mise run test` | `uv run python scripts/vectra_cli.py test` | `pnpm test` | Runs HTTP/ASGI security, tenant auth, HKDF KMS vault & worker `pytest` suites under [`tests/`](./tests). |
| **Full Verification DAG** | `mise run check` | `uv run python scripts/vectra_cli.py review` | `pnpm check` | Deduplicated verification entrypoint running the complete 6-Gate review & test suite once. |
| **Inspect Task DAG** | `mise run dag` | — | — | Renders the live task dependency graph (`mise tasks deps`). |
| **Clean Workspace** | `mise run clean` / `mise run reset` | `uv run python scripts/vectra_cli.py clean` | `pnpm clean` | Purges `__pycache__`, `.turbo`, `.pytest_cache`, `.ruff_cache`, `.egg-info` (`reset` / `--reset-db` resets SQLite). |
| **Start Data Infra** | `mise run infra:up` | `uv run python scripts/vectra_cli.py infra-up` | `pnpm infra:up` | Starts Postgres 17 (`pgvector` + `AGE`), Redis 7, Temporal, Ollama & LiteLLM via [`docker-compose.yml`](./docker-compose.yml). |
| **Full Container Deploy** | `mise run deploy:up` | `uv run python scripts/vectra_cli.py deploy-up` | `pnpm deploy:up` | Builds and launches the containerized stack ([`docker-compose.yml`](./docker-compose.yml) + [`docker-compose.prod.yml`](./docker-compose.prod.yml)). |
| **Tear Down Deploy** | `mise run deploy:down` | `uv run python scripts/vectra_cli.py deploy-down` | `pnpm deploy:down` | Stops and removes the containerized stack and automatically prunes stale container images (`<= 2` versions/repo). |
| **Prune Container Images** | `mise run prune:images` | `uv run python scripts/vectra_cli.py prune-images` | `pnpm prune:images` | Removes dangling layers and keeps at most **2 versions per container image repository** (skipping active containers and external apps by default). |

---

## 3. 6-Gate Local Pre-Commit Code Review & Audit (`review`)

GitHub Actions is intentionally disabled (`enabled=false` on GitHub via `uv run python scripts/vectra_cli.py disable-gh-actions`, `.github/workflows/` blocked). Every commit is gated locally by `.git/hooks/pre-commit` executing `uv run python scripts/vectra_cli.py review`:
1. **Gate 1 — Documentation, ToC, Dev Rules & Zero GitHub Actions Audit**: Verifies [`README.md`](./README.md), [`packages/db/README.md`](./packages/db/README.md), [`apps/api/README.md`](./apps/api/README.md), [`apps/workers/README.md`](./apps/workers/README.md), and [`apps/web/README.md`](./apps/web/README.md) contain `## Table of Contents`, root [`AGENTS.md`](./AGENTS.md) is present, and `.github/workflows/` contains zero workflow files.
2. **Gate 2 — Modular File-Size Budget (`<= 350 + 20% = 420` Lines)**: Audits all authored files across the monorepo (including `Dockerfile.*`) and fails if any file exceeds `420` lines, enforcing clean decomposition via Python/TS imports and Markdown links.
3. **Gate 3 — Multi-Tenant RLS DDL Audit**: Verifies both `ENABLE ROW LEVEL SECURITY;` and `FORCE ROW LEVEL SECURITY;` across all 5 core tables in [`init_extensions_and_rls.sql`](./packages/db/sql/init_extensions_and_rls.sql).
4. **Gate 4 — Python Syntax & Bytecode Audit**: Compiles all modules across `packages/db`, `apps/api`, `apps/workers`, and `scripts`.
5. **Gate 5 — UI DOM Test-ID Contract & Strict TypeScript (`tsc --noEmit --noUnusedLocals`)**: Scans modular React components under `apps/web/src/**/*.tsx` for all 15 required UI DOM anchors and fails explicitly if `tsc` is missing or reports any type/unused-local error.
6. **Gate 6 — 14-Stage End-to-End Verification Suite & Automated Tests**: Executes [`verify_vectra_stack.py`](./packages/db/verify_vectra_stack.py) validating RLS isolation, `AES-256-GCM` KMS + `HKDF-SHA256`, dynamic `Composite_Score` math, `[[Wikilink]]` edge sync, idempotent webhook/collector clustering, sanitized 3-tier RLS Cypher, `.pptx`/`.md` exports, Sovereign Local LLM (`ollama` + zero-commercial guardrail), and Zero-Trust MCP Gateway mediation, followed by the full [`tests/`](./tests) `pytest` suite and native Node TypeScript unit tests (plus live WSL Chromium Playwright E2E under [`e2e/`](./e2e)).

---

## 4. Workspace Clean-Up & State Reset (`clean`)

```bash
uv run python scripts/vectra_cli.py clean --reset-db
uv run python scripts/vectra_cli.py review
```

---

## 5. Zero-to-Running Instantiation & Concurrent Dev (`instantiate` / `dev`)

```bash
uv run python scripts/vectra_cli.py instantiate
uv run python scripts/vectra_cli.py dev
```

---

## 6. Standardized Container Deployment (`infra-up` / `deploy-up`)

- **Backend & Worker Image**: [`apps/api/Dockerfile`](./apps/api/Dockerfile) (`ghcr.io/astral-sh/uv:debian-slim`).
- **Frontend Image**: [`apps/web/Dockerfile`](./apps/web/Dockerfile) (`node:24-alpine` + `pnpm`).
- **Compose Definitions**: [`docker-compose.yml`](./docker-compose.yml) and [`docker-compose.prod.yml`](./docker-compose.prod.yml).
