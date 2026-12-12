# `vectra-api` — Modular FastAPI Gateway, Sovereign Local LLM & Zero-Trust MCP (`/apps/api`)

`vectra-api` is the modular asynchronous FastAPI service (`port 8000`) powering **VECTRA**. All files adhere to the `<= 350 + 20%` (`420` LOC) modularity standard defined in [`../../AGENTS.md`](../../AGENTS.md).

---

## Table of Contents
1. [Modular File Map](#1-modular-file-map)
2. [REST, AuthN, Local LLM, MCP & Deliverable Endpoints](#2-rest-authn-local-llm-mcp--deliverable-endpoints)
3. [Signed Tenant AuthN, Strict CORS & Persistent Runtime State](#3-signed-tenant-authn-strict-cors--persistent-runtime-state)
4. [Sovereign Local LLM Policy & Zero-Trust MCP Mediation](#4-sovereign-local-llm-policy--zero-trust-mcp-mediation)
5. [Sanitized 3-Tier RLS OpenCypher & `[[Wikilink]]` Edge Sync](#5-sanitized-3-tier-rls-opencypher--wikilink-edge-sync)
6. [Running Locally (`mise` / `uv`)](#6-running-locally-mise--uv)

---

## 1. Modular File Map

| File | Primary Symbols | Responsibility |
| :--- | :--- | :--- |
| [`main.py`](./main.py) | `app`, core `/api/graph`, `/api/nodes`, `/api/edges` routes | FastAPI app entrypoint, strict CORS wiring, router composition, and backward-compatible re-exports. |
| [`routes_llm_mcp.py`](./routes_llm_mcp.py) | `router`, `/api/llm/*`, `/api/mcp/*` routes | Sovereign Local LLM status/config/embed endpoints and Zero-Trust MCP Gateway status/policy/server/JSON-RPC routes. |
| [`auth.py`](./auth.py) | `create_tenant_token`, `verify_tenant_token`, `resolve_tenant_context`, `get_allowed_cors_origins`, `POST /api/auth/token` | HMAC-SHA256 signed tenant Bearer auth (`VECTRA_AUTH_MODE=dev\|strict`), secret-gated token issuance, and `VECTRA_ALLOWED_ORIGINS` CORS policy. |
| [`state_store.py`](./state_store.py) | `VectraStateStore`, `get_state_store`, `reset_state_store` | Hybrid Redis (`REDIS_URL`) + compact JSON (`packages/db/.vectra_runtime_state.json`) runtime state store with in-memory cache and atomic writes. |
| [`schemas.py`](./schemas.py) | `CopilotQueryRequest`, `CopilotStructuredResponse`, `CollectorScheduleUpdateRequest`, `CustomSignalIngestRequest` | Pydantic v2 request/response schemas and vertical/lens literals. |
| [`graph_service.py`](./graph_service.py) | `build_rls_graph_payload`, `build_safe_cypher_query`, `sync_consultant_note_and_wikilinks` | RLS graph serialization, injection-safe 3-tier RLS Apache AGE openCypher builder, and `[[Wikilink]]` edge upsertion. |
| [`llm_policy.py`](./llm_policy.py) | `LocalLLMConfig`, `validate_sovereign_local_policy`, `project_vector_to_1536` | Zero-commercial cloud LLM guardrail (`VECTRA_BLOCK_COMMERCIAL_LLMS=true`) and `1536-d` L2 vector projection. |
| [`llm_runtime.py`](./llm_runtime.py) | `probe_local_llm_status`, `embed_text_local_1536`, `generate_local_rag_synthesis` | Local execution engine (`ollama` default with automatic installed chat model resolution, `litellm_proxy`, `vllm`, `llamacpp`, `lmstudio`) with `httpx.Timeout(60.0, connect=2.0)`. |
| [`mcp_catalog.py`](./mcp_catalog.py) | `DEFAULT_MCP_SERVERS`, `MCP_TOOLS_CATALOG`, `verify_mcp_envelope`, `sanitize_mcp_output` | 4 internal MCP servers, 9 tool schemas, HMAC-SHA256 envelope signing, and KMS/token redaction. |
| [`mcp_jsonrpc.py`](./mcp_jsonrpc.py) | `dispatch_mcp_jsonrpc` | JSON-RPC 2.0 protocol handler (`initialize`, `tools/list`, `tools/call`, `resources/list`, `resources/read`, `prompts/list`). |
| [`mcp_gateway.py`](./mcp_gateway.py) | `MCPZeroTrustGateway` | Policy-enforced MCP broker blocking `stdio_unproxied`, `FORBIDDEN_MCP_TARGETS`, and unmediated DB access with persistent audit log. |
| [`mcp_tools.py`](./mcp_tools.py) | `mcp_gateway` + 9 `_mcp_tool_*` handlers | Binds RLS-scoped graph, citation, note, Cypher, embedding, collector, and manifest handlers. |
| [`routes_ingest_auth.py`](./routes_ingest_auth.py) | `router`, integration, PKCE & webhook routes | KMS Vault metadata, per-tenant HKDF credential rotation, live/simulated X OAuth 2.0 PKCE (`X_CLIENT_ID`, `X_CLIENT_SECRET`, `X_REDIRECT_URI`), and dynamic `intel+<user>@` newsletter webhook. |
| [`routes_collectors.py`](./routes_collectors.py) | `router`, collector pack & custom signal ingest routes | Curated/live collector pack schedules (`/api/collectors/*`) and custom field signal clustering (`/api/signals/ingest`). |
| [`routes_search.py`](./routes_search.py) | `router`, `search_knowledge_base`, `get_knowledge_timeline` | RLS-scoped hybrid semantic (`1536-d` cosine + lexical) Knowledge Base search and chronological (`published_at` DESC) citation timeline. |
| [`model_ecosystem.py`](./model_ecosystem.py) | `DEFAULT_MODEL_ECOSYSTEM`, `get_model_ecosystem`, `resolve_model_context_profiles`, `refresh_model_ecosystem_feeds` | Curated, tenant-configurable, keyless-refreshable Popular Business Models (GPT, Claude, Gemini) & Top 3 OSS Models (#1 Qwen, #2 DeepSeek, #3 Llama) contextualization registry. |
| [`routes_models.py`](./routes_models.py) | `router`, `get_model_ecosystem_endpoint`, `update_model_ecosystem_endpoint`, `refresh_model_ecosystem_endpoint` | Model Ecosystem API (`GET/PUT /api/models/ecosystem`, `POST /api/models/ecosystem/refresh`) scoped by tenant RLS/auth. |
| [`report_synthesis.py`](./report_synthesis.py) | `detect_report_scheme`, `rank_nodes_for_prompt`, `build_prompted_report_fallback`, `build_rag_synthesis_prompts` | Prompt-responsive report classifier, relevance ranker, and scheme + model-context RAG prompt builder (`executive_brief`, `claim_comparison`, `governance_audit`, `architecture_tco`, `execution_roadmap`, `custom`). |
| [`routes_briefs.py`](./routes_briefs.py) | `router`, `save_brief_to_history`, `list_copilot_brief_history`, `delete_copilot_brief_history_item` | Tenant-isolated persistent Agent Brief history (`GET /api/copilot/history`, `DELETE /api/copilot/history/{brief_id}`) backed by `VectraStateStore`. |
| [`routes_reports.py`](./routes_reports.py) | `router`, `list_saved_reports`, `create_saved_report`, `update_saved_report`, `delete_saved_report` | Saveable prompted reports CRUD (`GET/POST /api/reports`, `PATCH/DELETE /api/reports/{report_id}`) with on-demand regeneration. |
| [`routes_copilot_deliverables.py`](./routes_copilot_deliverables.py) | `router`, `query_subgraph_copilot`, `export_pptx_deck`, `export_executive_brief` | MCP-mediated Subgraph Co-Pilot RAG (auto-saved to Brief History), persistent Boardroom sessions, `.pptx` & `.md` deliverable generators. |
| [`pptx_generator.py`](./pptx_generator.py) | `build_subgraph_pptx()` | 5-slide 16:9 dark executive presentation builder (`python-pptx`) embedding report-specific `report_scheme`, `report_prompt`, `key_findings`, `risks`, dynamic Slide 5 `actions_90_day`, and tenant scope. |

---

## 2. REST, AuthN, Local LLM, MCP & Deliverable Endpoints

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service health, active RLS/KMS/auth-mode flags, and active Sovereign Local LLM configuration. |
| `POST` | `/api/auth/token` | Mint HMAC-SHA256 signed tenant Bearer tokens (open in `dev` mode; requires `VECTRA_AUTH_SECRET` in `strict` mode). |
| `GET` / `POST` | `/api/llm/status` • `/api/llm/config` • `/api/llm/embed` | Probe local LLM daemon, switch local runtime/model (`HTTP 400` on commercial cloud hosts/models), or compute `1536-d` embeddings. |
| `GET` / `POST` | `/api/mcp/status` • `/api/mcp/policy` • `/api/mcp/servers` • `/api/mcp/rpc` | Inspect/configure Zero-Trust MCP Gateway (with persistent audit log) and execute JSON-RPC 2.0 tool/resource calls. |
| `GET` | `/api/graph` • `/api/graph/cypher` | Fetch RLS-scoped Canonical Graph (`?vertical=`) or sanitized 3-tier RLS Apache AGE openCypher SQL (`?execute=true` optional live AGE execution). |
| `GET` | `/api/knowledge/search` • `/api/knowledge/timeline` | RLS-scoped hybrid semantic + lexical search (`?q=&vertical=&limit=8`) and chronological latest citation timeline (`?vertical=&limit=20`). |
| `PATCH` / `PUT` / `POST` | `/api/nodes/{id}/weight` • `/api/nodes/{id}/note` • `/api/edges` | Adjust Consultant Weight (`0.5x–5.0x`), sync Obsidian `[[Wikilink]]` notes, or create manual edges. |
| `GET` / `POST` | `/api/integrations` • `/api/integrations/{provider}/refresh` • `/api/auth/x/*` | Inspect masked `AES-256-GCM` envelopes, rotate credentials with per-tenant HKDF-SHA256 KEKs, or run live/simulated X OAuth 2.0 PKCE (`oauth_mode`). |
| `GET` / `POST` | `/api/collectors/packs` • `/api/collectors/schedule` • `/api/collectors/run` | Inspect curated collector packs, configure persisted polling intervals (`5m–1440m`), and trigger immediate runs. |
| `POST` | `/api/webhooks/inbound-email` • `/api/signals/ingest` | Cluster forwarded paid newsletters (`intel+<user>@ingest.vectra.ai`) or custom field signals (`cosine > 0.84`). |
| `GET` / `PUT` / `POST` | `/api/models/ecosystem` • `/api/models/ecosystem/refresh` | Inspect, customize, or keyless-refresh the Popular Business Models & Top 3 OSS Models contextualization catalog. |
| `GET` / `POST` / `PATCH` / `DELETE` | `/api/reports` • `/api/reports/{report_id}` | Save, list, edit, regenerate, and delete reusable prompted reports with tenant isolation and model context. |
| `POST` / `GET` / `DELETE` | `/api/copilot/query` • `/api/copilot/history` • `/api/copilot/history/{brief_id}` • `/api/present/session` • `/api/present/{id}` • `/api/export/pptx` • `/api/export/brief` | Run prompt-responsive MCP-mediated Subgraph Co-Pilot RAG, manage Brief History, launch Boardroom Mode, or download report-specific `.pptx` / `.md` deliverables. |

---

## 3. Signed Tenant AuthN, Strict CORS & Persistent Runtime State

- **HMAC-SHA256 Tenant Tokens ([`auth.py`](./auth.py))**: `resolve_tenant_context()` inspects `Authorization: Bearer <token>` first (verifying HMAC-SHA256 signature and expiration via `VECTRA_AUTH_SECRET` / `VECTRA_KMS_MASTER_KEY`). In `VECTRA_AUTH_MODE=strict`, missing or unsigned requests receive `HTTP 401` across all REST, LLM, MCP, collector, OAuth connect, and Boardroom routes (and `/api/webhooks/inbound-email` requires `X-Vectra-Webhook-Signature` HMAC or Bearer auth); in `VECTRA_AUTH_MODE=dev` (default), query params `tenant_user_id` / `tenant_org_id` allow frictionless local use with public libraries.
- **Explicit CORS Origins**: `CORSMiddleware` reads `VECTRA_ALLOWED_ORIGINS` (default `http://localhost:3000,http://127.0.0.1:3000`) instead of wildcard `*`.
- **Persistent State Store ([`state_store.py`](./state_store.py))**: Uses Redis when `REDIS_URL` is configured and reachable, otherwise persists compact JSON to `packages/db/.vectra_runtime_state.json` for PKCE state (verified with `HTTP 400` on unknown/expired state), tenant-owned Boardroom sessions (`HTTP 404` on foreign access), per-tenant global node weight overrides, Agent Brief history, Saved Reports, tenant-scoped MCP audit logs, and collector schedules.

---

## 4. Sovereign Local LLM Policy & Zero-Trust MCP Mediation

- **Commercial Cloud & SSRF Guardrail ([`llm_policy.py`](./llm_policy.py))**: Enforces server-side `VECTRA_BLOCK_COMMERCIAL_LLMS=true` (cannot be overridden by request payloads), restricts endpoints to loopback, RFC1918 private LAN (excluding cloud metadata), or local Docker service hostnames, and blocks commercial model prefixes (`gpt-*`, `claude-*`, `gemini-*`, `azure/*`, `bedrock/*`, `deepseek-api/*`, `xai/*`, `o1-*`, `o3-*`, `o4-*`).
- **Mandatory MCP Envelope ([`mcp_gateway.py`](./mcp_gateway.py))**: `update_policy()` forbids disabling mediation, direct-DB blocking, KMS redaction, or RLS binding; `sign_mcp_envelope()` binds `tenant_org_id` and a SHA-256 digest of `payload` into the HMAC; and `generate_local_rag_synthesis()` verifies the envelope and consumes only verified `mcp_envelope.payload` context.

---

## 5. Sanitized 3-Tier RLS OpenCypher & `[[Wikilink]]` Edge Sync

- `build_safe_cypher_query()` in [`graph_service.py`](./graph_service.py) strips injection characters and emits full `global` / `org_private` / `user_private` visibility predicates across source node `n`, target node `m`, and edge `r`. Calling `GET /api/graph/cypher?vertical=...&execute=true` executes live openCypher against the populated PostgreSQL 17 Apache AGE `vectra_knowledge_graph` (`execution_backend: "apache_age"`) under `vectra_app`, falling back cleanly to `relational_fallback` on SQLite.
- `sync_consultant_note_and_wikilinks()` parses `[[Target Node]]` links and upserts `user_private` `associative_edges`.

---

## 6. Running Locally (`mise` / `uv`)

```bash
mise run api           # Standalone FastAPI (:8000)
mise run start         # Full bootstrap DAG + concurrent API (:8000) & Web (:3000)
# or directly via uv:
uv run python scripts/vectra_cli.py api
uv run python scripts/vectra_cli.py dev
```
