# `@vectra/web` — Clean 2-Pane Knowledge Base, Slide-In Agent Brief & Boardroom UI (`/apps/web`)

`@vectra/web` is the Next.js 15 (App Router, React 19, strict TypeScript) frontend for **VECTRA**. It defaults to a calm, progressive-disclosure **2-pane Knowledge Reader** (Library + Topic Article/Evidence) with an opt-in **Knowledge Map**, a slide-in **Agent Brief** drawer, a compact single-row bottom prompt composer, and grouped `Export` / `System ⚙` menus. All components, hooks, and modals stay within the `<= 350 + 20%` (`420` LOC) modularity rule in [`../../AGENTS.md`](../../AGENTS.md) and are verified by **Gate 5** (`tsc --noEmit` + 15 DOM Test-IDs) in [`../../scripts/review_gates.py`](../../scripts/review_gates.py) plus Playwright E2E tests.

---

## Table of Contents
1. [Modular Component, Hook & Route Map](#1-modular-component-hook--route-map)
2. [Target Context Expression & Explainable Match Engine](#2-target-context-expression--explainable-match-engine)
3. [Data Association Navigator & 1-Hop Graph Highlighting](#3-data-association-navigator--1-hop-graph-highlighting)
4. [Interactive Modals & Enforced DOM Test-IDs](#4-interactive-modals--enforced-dom-test-ids)
5. [Boardroom Mode & Dual-Window `BroadcastChannel` Sync](#5-boardroom-mode--dual-window-broadcastchannel-sync)
6. [Frontend Commands (`mise` / `pnpm` / `vectra_cli.py`)](#6-frontend-commands-mise--pnpm--vectra_clipy)

---

## 1. Modular Component, Hook & Route Map

| File | Primary Export | Responsibility |
| :--- | :--- | :--- |
| [`src/app/page.tsx`](./src/app/page.tsx) | `VectraAdvisoryWorkspace` | Declarative composition of header, independently scrolling 2-pane reader + slide-in Agent Brief, workspace hooks, and [`WorkspaceModalsHost`](./src/components/WorkspaceModalsHost.tsx). |
| [`src/app/present/[sessionId]/page.tsx`](./src/app/present/%5BsessionId%5D/page.tsx) | `BoardroomPresentationPage` | Responsive dual-window `BroadcastChannel` Boardroom Projection & Private Speaker Console (`?role=presenter`) composing [`BoardroomHeaderBar`](./src/components/BoardroomHeaderBar.tsx) and [`BoardroomReportSummary`](./src/components/BoardroomReportSummary.tsx). |
| [`src/components/BoardroomReportSummary.tsx`](./src/components/BoardroomReportSummary.tsx) | `BoardroomReportSummary` | `#boardroom-report-synthesis`: Renders Saved Report scheme badge, prompt, bottom-line synthesis, key findings, risks, and 90-day actions inside Boardroom Mode. |
| [`src/lib/apiClient.ts`](./src/lib/apiClient.ts) | `vectraFetch`, `vectraFetchBlob`, `VectraApiError` | Centralized typed API client appending default tenant params (`tenant_user_id`, `tenant_org_id`), optional `Authorization: Bearer` header (`vectra_auth_token`), and structured error reporting. |
| [`src/lib/contextMatcher.ts`](./src/lib/contextMatcher.ts) | `evaluateNodeContextMatch`, `getNodeAssociations` | Multi-facet context expression matcher (Title, Lens Thesis, Claims, Citations, Notes, Edge Rationales, Verticals) & 1-hop association resolver. |
| [`src/lib/knowledgeSort.ts`](./src/lib/knowledgeSort.ts) | `getLatestSourceTimestamp`, `formatRelativeFreshness`, `sortKnowledgeNodes` | Pure non-mutating Knowledge Base sorting (`Ranked` by composite score vs. `Latest` by newest citation `published_at`) and relative freshness badge formatting. |
| [`src/lib/graphCanvasHelpers.ts`](./src/lib/graphCanvasHelpers.ts) | `installSpaciousGraphForces`, `paintGraphNode`, `paintGraphNodePointerArea`, `findGraphNodeAtPoint`, `paintGraphLinkLabel` | Elliptical label-aware collision physics, radial centering gravity, explicit `SCORE` + value node badges, full circle + title-pill pointer hit areas, geometric click fallback, and link rendering helpers. |
| [`src/lib/copilotFormatting.ts`](./src/lib/copilotFormatting.ts) | `PROMPT_TEMPLATES`, `splitReadableBlocks`, `splitLeadPhrase` | Executive brief paragraph/bullet formatting and suggested advisory prompt templates. |
| [`src/lib/vectraDefaults.ts`](./src/lib/vectraDefaults.ts) | `VERTICAL_LIST`, `LLM_PROVIDER_PRESETS` | Static UI sector list and Local LLM daemon endpoint presets (zero hardcoded mock backend payloads). |
| [`src/hooks/useResizableWidth.ts`](./src/hooks/useResizableWidth.ts) | `useResizableWidth` | Drag-and-keyboard pane width resizing (`260px–640px`, double-click reset) powering `#left-rail-resize-handle`. |
| [`src/hooks/useVectraWorkspace.ts`](./src/hooks/useVectraWorkspace.ts) | `useVectraWorkspace` | Graph state, context/relation filtering, weight/note/edge mutations, 1-hop Lasso scoping, and composition of reports, deliverables & runtime hooks. |
| [`src/hooks/useVectraDeliverables.ts`](./src/hooks/useVectraDeliverables.ts) | `useVectraDeliverables` | Subgraph Co-Pilot RAG synthesis, Brief History replay/deletion, report-specific `.pptx`/`.md` deliverable exports, Boardroom session launch, OpenCypher inspector fetch, and credential rotation. |
| [`src/hooks/useVectraRuntimeActions.ts`](./src/hooks/useVectraRuntimeActions.ts) | `useVectraRuntimeActions` | Strict `vectraFetch`-backed live Sovereign Local LLM status/config, Zero-Trust MCP RPC tester, and Collector Pack scheduler actions (surfaces API errors directly with zero mock fallbacks). |
| [`src/components/WorkspaceHeader.tsx`](./src/components/WorkspaceHeader.tsx) | `WorkspaceHeader` | Calm 5-control Knowledge Base header: Perspective switcher (`Executive` \| `Architect` \| `Skeptic`), `+ Add`, `Agent Brief` drawer toggle, `Export ▾` menu (`Present`, `Slides`, `Memo`), and `System ⚙` menu (`⌘K`, Local AI, Feed Sync, MCP Audit, Auth Session). |
| [`src/components/AgenticWorkflowBar.tsx`](./src/components/AgenticWorkflowBar.tsx) | `AgenticWorkflowBar` | Sticky single-row bottom prompt composer (`#agentic-workflow-dock`) with compact `N topics ▾` scope popover, Enter-to-run prompt bar, and 3 subtle 1-click starters (`Executive Brief`, `Compare Claims`, `90-Day Plan`). |
| [`src/components/LeftRailSnapView.tsx`](./src/components/LeftRailSnapView.tsx) | `LeftRailSnapView` | `#left-rail-snap-view`: Resizable Library switcher (`Topics` \| `Reports`), search (`#target-context-expression-input`), `Ranked` \| `Latest` sort toggle, collapsible [`LeftRailFiltersDrawer`](./src/components/LeftRailFiltersDrawer.tsx), and independently scrolling topic/report cards. |
| [`src/components/TopicLibraryCard.tsx`](./src/components/TopicLibraryCard.tsx) | `TopicLibraryCard` | Scannable topic card that expands inline when clicked to show the full active-lens summary, production proof, score/weight metadata, and `Open Article` shortcut. |
| [`src/components/TopicReaderView.tsx`](./src/components/TopicReaderView.tsx) | `TopicReaderView` | `#topic-reader-view`: Default editorial Knowledge Article canvas (`max-w-3xl`) displaying the active lens thesis, collapsible priority weight & relevance drivers, and clean `Evidence` (default), `Connections`, and `Notes` sub-tabs. |
| [`src/components/CenterWorkspacePane.tsx`](./src/components/CenterWorkspacePane.tsx) | `CenterWorkspacePane` | Main workspace switcher (`Article` \| `Knowledge Map` \| `Evidence Matrix`); graph/lasso/link/relation controls appear only when `Knowledge Map` is selected. |
| [`src/lib/briefHistory.ts`](./src/lib/briefHistory.ts) | `formatBriefLensTag`, `summarizeBriefQuestion`, `upsertBriefHistory`, `removeBriefFromHistory` | Pure non-mutating Agent Brief history formatting, deduplication, and deletion helpers. |
| [`src/lib/savedReports.ts`](./src/lib/savedReports.ts) | `REPORT_SCHEME_META`, `deriveReportTitle`, `filterSavedReports`, `upsertSavedReport`, `removeSavedReport` | Pure saved-report scheme metadata, title derivation, search filtering, and list mutation helpers. |
| [`src/lib/modelEcosystem.ts`](./src/lib/modelEcosystem.ts) | `resolveSelectedModels`, `applyModelPreset`, `evaluateModelContextFit`, `formatModelContextLabel` | Pure Popular Business Models + Top 3 OSS Models preset resolution, node fit scoring, and chip label formatting. |
| [`src/hooks/useVectraModelEcosystem.ts`](./src/hooks/useVectraModelEcosystem.ts) | `useVectraModelEcosystem` | Loads `/api/models/ecosystem`, persists active Business/OSS model context in `localStorage`, and triggers keyless public feed refreshes. |
| [`src/components/ModelContextSelector.tsx`](./src/components/ModelContextSelector.tsx) | `ModelContextSelector` | `#model-context-selector`: Compact Popular Business (GPT, Claude, Gemini) & Top 3 OSS (#1 Qwen, #2 DeepSeek, #3 Llama) selector shared by Library Filters and the Prompt Composer. |
| [`src/hooks/useVectraReports.ts`](./src/hooks/useVectraReports.ts) | `useVectraReports` | Manages tenant-scoped Saved Reports (`GET/POST/PATCH/DELETE /api/reports`), active report selection, model context, and regeneration. |
| [`src/components/SavedReportsLibraryList.tsx`](./src/components/SavedReportsLibraryList.tsx) | `SavedReportsLibraryList` | Left Library `Reports` tab listing saveable prompted reports with scheme badges, search filtering, and delete actions. |
| [`src/components/SavedReportView.tsx`](./src/components/SavedReportView.tsx) | `SavedReportView` | `#saved-report-view`: Full editorial report canvas displaying a saved report's editable title/prompt, regeneration trigger, full complex reporting scheme, and report-specific Present/Slides/Memo exports. |
| [`src/components/BriefHistoryList.tsx`](./src/components/BriefHistoryList.tsx) | `BriefHistoryList` | `#brief-history-panel`: Compact saved Agent Brief list inside the slide-in drawer supporting instant replay and single-brief deletion. |
| [`src/components/RightRailInspector.tsx`](./src/components/RightRailInspector.tsx) | `RightRailInspector` | `#right-rail-inspector`: Slide-in `Agent Brief` panel (closed by default for a calm 2-pane reading view) with collapsible `History (N)` drawer toggle. |
| [`src/components/CopilotBriefPanel.tsx`](./src/components/CopilotBriefPanel.tsx) | `CopilotBriefPanel` | `#subgraph-copilot-panel`: Spacious structured Agent Knowledge Brief canvas (Bottom-Line Synthesis, Key Findings, Risks, 90-Day Plan & [`CopilotCitationsDisclosure`](./src/components/CopilotCitationsDisclosure.tsx)) fed by `AgenticWorkflowBar`. |
| [`src/components/ContextMatchBanner.tsx`](./src/components/ContextMatchBanner.tsx) | `ContextMatchBanner` | `#context-match-rationale-card`: Plain-English relevance & score driver summary explaining *why* the topic matches active filters. |
| [`src/components/AssociationNavigator.tsx`](./src/components/AssociationNavigator.tsx) | `AssociationNavigator` | `#data-association-navigator`: Explores Outgoing & Incoming connections with plain-English direction badges, `Why connected` rationales, 1-click topic jumps, `Brief Group`, and inline link creation. |
| [`src/components/AssociativeGraphCanvas.tsx`](./src/components/AssociativeGraphCanvas.tsx) | `AssociativeGraphCanvas` | `react-force-graph-2d` map with elliptical collision physics, explicit `SCORE` node badges, [`GraphMapOverlay`](./src/components/GraphMapOverlay.tsx) (`#map-node-inspector-badge` & zoom/legend HUD), and 1-hop neighborhood highlighting. |
| [`src/components/VariantDiffMatrix.tsx`](./src/components/VariantDiffMatrix.tsx) | `VariantDiffMatrix` | `@xyflow/react` 3-stage verification flow + synchronized Vendor vs. Builder vs. Production table. |
| [`src/components/WikilinkNoteEditor.tsx`](./src/components/WikilinkNoteEditor.tsx) | `WikilinkNoteEditor` | `@tiptap/react` + Markdown `[[Wikilink]]` autocomplete editor syncing `associative_edges`. |
| [`src/components/modals/IngestSignalModal.tsx`](./src/components/modals/IngestSignalModal.tsx) | `IngestSignalModal` | `+ Ingest Signal` modal (`/api/signals/ingest`) using `vectraFetch` for 14-day canonical clustering. |
| [`src/components/modals/CypherMathModal.tsx`](./src/components/modals/CypherMathModal.tsx) | `CypherMathModal` | `Cypher & Score Math` modal (`/api/graph/cypher`) showing Composite Score breakdown & Apache AGE SQL. |
| [`src/components/modals/IngestAndCypherModals.tsx`](./src/components/modals/IngestAndCypherModals.tsx) | `IngestAndCypherModals` | Thin barrel & backward-compatible wrapper re-exporting `IngestSignalModal` and `CypherMathModal`. |
| [`src/components/modals/RuntimeAndGatewayModals.tsx`](./src/components/modals/RuntimeAndGatewayModals.tsx) | `RuntimeAndGatewayModals` | `#local-llm-config-modal` (`/api/llm/config`) & `#mcp-gateway-modal` (`/api/mcp/rpc`). |
| [`src/components/modals/AuthSessionModal.tsx`](./src/components/modals/AuthSessionModal.tsx) | `AuthSessionModal` | `#auth-session-modal`: Displays active tenant (`erik@vectra-advisory`), signed HMAC-SHA256 Bearer token status, `POST /api/auth/token` minting form, and Dev Mode token clearing. |
| [`src/components/modals/CollectorAndCmdkModals.tsx`](./src/components/modals/CollectorAndCmdkModals.tsx) | `CollectorAndCmdkModals` | `#collector-scheduler-modal` (`/api/collectors/packs` & `/api/collectors/schedule`) + `Cmd+K` palette. |
| [`src/types/vectra.ts`](./src/types/vectra.ts) | `CanonicalNodeItem`, `CollectorPacksStatus`, `PresentationSessionData` | Strict TypeScript contracts aligned with [`../api/schemas.py`](../api/schemas.py). |
| [`tests/graph_canvas.test.ts`](./tests/graph_canvas.test.ts), [`tests/kb_ux.test.ts`](./tests/kb_ux.test.ts) & [`tests/lib.test.ts`](./tests/lib.test.ts) | `node:test` unit suites | Native Node TypeScript unit coverage (`11/11` passing) for `graphCanvasHelpers`, `knowledgeSort`, `briefHistory`, `savedReports`, `modelEcosystem`, `contextMatcher`, `copilotFormatting`, and `apiClient`. |

---

## 2. Target Context Expression & Explainable Match Engine

- Typing into `#target-context-expression-input` (or clicking presets like `SR 11-7 / Audit`, `KV-Cache Latency`, `Zero-Trust MCP`, `Subscriber Exclusive`) evaluates every node across **7 semantic facets** (`Title`, `Active Lens Thesis`, `Variant Claims`, `Citation Evidence`, `[[Field Note]]`, `Edge Association`, `Vertical & Stage`).
- Both the Left Rail cards and `#context-match-rationale-card` surface the exact matched facet badges, relevance percentage, and verbatim excerpt explaining *why* that node matches the target context expression.

---

## 3. Data Association Navigator & 1-Hop Graph Highlighting

- Clicking `Links (N)` (`#right-tab-associations`) or any `N links` pill on a node card opens [`AssociationNavigator`](./src/components/AssociationNavigator.tsx), grouping edges into **Outgoing Impacts** and **Upstream Drivers & Governance Constraints**, displaying each edge's `consultant_note` rationale and shared verticals, and allowing 1-click hops across connected nodes or `Lasso 1-Hop` scoping into Co-Pilot.
- On [`AssociativeGraphCanvas`](./src/components/AssociativeGraphCanvas.tsx), selecting a node illuminates its 1-hop neighbor ring and incident edges while dimming non-incident links (`0.24` opacity) to eliminate visual hairball clutter.

---

## 4. Interactive Modals & Enforced DOM Test-IDs

Gate 5 in [`../../scripts/review_gates.py`](../../scripts/review_gates.py) verifies all **15** interactive DOM anchors across `src/**/*.tsx`:
- `#open-mcp-gateway-modal-btn` & `#mcp-gateway-modal`
- `#open-local-llm-modal-btn` & `#local-llm-config-modal`
- `#open-collector-scheduler-modal-btn` & `#collector-scheduler-modal`
- `#target-context-expression-input`, `#context-match-rationale-card`, `#right-tab-associations`, `#data-association-navigator`
- `#open-ingest-signal-modal-btn`, `#subgraph-copilot-panel`, `#launch-boardroom-mode-btn`, `#left-rail-snap-view`, `#right-rail-inspector`

---

## 5. Boardroom Mode & Dual-Window `BroadcastChannel` Sync

Launching `#launch-boardroom-mode-btn` (or `Present` inside a Saved Report) opens `/present/[sessionId]`, rendering [`BoardroomReportSummary`](./src/components/BoardroomReportSummary.tsx) (`#boardroom-report-synthesis`) when report synthesis is attached. **Speaker Window** (`?role=presenter`) synchronizes slides (`ArrowLeft`/`ArrowRight`) and Variant Lenses instantaneously over `BroadcastChannel("vectra_boardroom_sync")` while keeping `user_private` consultant notes isolated from the client projection window.

---

## 6. Frontend Commands (`mise` / `pnpm` / `vectra_cli.py`)

```bash
mise run start         # Full bootstrap DAG + concurrent API (:8000) & Web (:3000)
mise run lint:web      # Strict tsc --noEmit check
# or directly via uv / pnpm:
uv run python scripts/vectra_cli.py dev
uv run python scripts/vectra_cli.py review
```
