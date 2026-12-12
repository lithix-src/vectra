import assert from "node:assert/strict";
import test from "node:test";
import {
  formatBriefLensTag,
  removeBriefFromHistory,
  summarizeBriefQuestion,
  upsertBriefHistory,
} from "../src/lib/briefHistory.ts";
import {
  formatRelativeFreshness,
  getLatestSourceTimestamp,
  sortKnowledgeNodes,
} from "../src/lib/knowledgeSort.ts";
import {
  applyModelPreset,
  detectActiveModelPreset,
  evaluateModelContextFit,
  formatModelContextLabel,
  resolveSelectedModels,
  toggleModelSelection,
} from "../src/lib/modelEcosystem.ts";
import {
  deriveReportTitle,
  filterSavedReports,
  removeSavedReport,
  upsertSavedReport,
} from "../src/lib/savedReports.ts";
import type {
  CanonicalNodeItem,
  ModelEcosystemProfile,
  NodeSourceItem,
  SavedBriefItem,
  SavedReportItem,
} from "../src/types/vectra.ts";

function makeSource(id: string, publishedAt: string): NodeSourceItem {
  return {
    id,
    node_id: "n",
    source_type: "newsletter",
    source_name: "Field Dispatch",
    author_handle: "@erik",
    authority_tier: 1,
    direct_url: "https://example.com/dispatch",
    exact_quote: "Verified production telemetry.",
    provenance_license: "public",
    visibility: "global",
    owner_user_id: "system",
    published_at: publishedAt,
  };
}

function makeNode(
  id: string,
  title: string,
  compositeScore: number,
  sourceDates: string[]
): CanonicalNodeItem {
  return {
    id,
    slug: id,
    title,
    summary_executive: "",
    summary_technical: "",
    summary_contrarian: "",
    claim_vendor: "",
    claim_builder: "",
    claim_production: "",
    industry_verticals: ["Financial Services"],
    maturity_stage: "production_scale",
    base_signal_score: 80,
    consultant_weight: 1.0,
    composite_score: compositeScore,
    score_breakdown: {
      source_authority_component: 20,
      graph_centrality_component: 10,
      consultant_weight: 1.0,
      composite_score: compositeScore,
    },
    adoption_velocity: 80,
    verified_roi_score: 80,
    visibility: "global",
    owner_org_id: "global",
    owner_user_id: "system",
    consultant_note: "",
    extracted_wikilinks: [],
    sources: sourceDates.map((d, idx) => makeSource(`${id}-s${idx}`, d)),
  };
}

test("getLatestSourceTimestamp: picks newest valid published_at across sources or 0", () => {
  const multi = makeNode("a", "Multi", 120, [
    "2026-11-12T08:00:00Z",
    "2026-11-20T16:30:00Z",
    "not-a-valid-date",
    "2026-11-18T10:00:00Z",
  ]);
  assert.equal(getLatestSourceTimestamp(multi), Date.parse("2026-11-20T16:30:00Z"));

  const empty = makeNode("b", "Empty", 100, []);
  assert.equal(getLatestSourceTimestamp(empty), 0);

  const invalidOnly = makeNode("c", "Invalid", 100, ["", "bad-timestamp"]);
  assert.equal(getLatestSourceTimestamp(invalidOnly), 0);
});

test("formatRelativeFreshness: formats relative bands, short UTC date, and empty fallbacks", () => {
  const now = Date.parse("2026-11-21T12:00:00Z");

  assert.equal(formatRelativeFreshness("2026-11-21T11:59:30Z", now), "Just now");
  assert.equal(formatRelativeFreshness("2026-11-21T12:05:00Z", now), "Just now");
  assert.equal(formatRelativeFreshness("2026-11-21T11:45:00Z", now), "15m ago");
  assert.equal(formatRelativeFreshness("2026-11-21T08:00:00Z", now), "4h ago");
  assert.equal(formatRelativeFreshness("2026-11-19T11:00:00Z", now), "2d ago");
  assert.equal(formatRelativeFreshness("2026-11-10T09:00:00Z", now), "Nov 10");
  assert.equal(formatRelativeFreshness(Date.parse("2026-11-18T12:00:00Z"), now), "3d ago");

  assert.equal(formatRelativeFreshness(0, now), "");
  assert.equal(formatRelativeFreshness(null, now), "");
  assert.equal(formatRelativeFreshness(undefined, now), "");
  assert.equal(formatRelativeFreshness("invalid-iso", now), "");
});

test("sortKnowledgeNodes: ranked vs latest ordering, tie-breaking, and non-mutation", () => {
  const olderHighScore = makeNode("n-high", "Older High Score", 210.5, ["2026-11-15T10:00:00Z"]);
  const newestLowScore = makeNode("n-new", "Newest Low Score", 140.0, ["2026-11-21T09:00:00Z"]);
  const tiedTimeHigherScore = makeNode("n-tie-hi", "Tied Newer High", 190.0, [
    "2026-11-20T12:00:00Z",
  ]);
  const tiedTimeLowerScore = makeNode("n-tie-lo", "Tied Newer Low", 160.0, [
    "2026-11-20T12:00:00Z",
  ]);
  const undatedNode = makeNode("n-none", "Undated Node", 175.0, []);

  const input = [
    newestLowScore,
    tiedTimeLowerScore,
    undatedNode,
    olderHighScore,
    tiedTimeHigherScore,
  ];
  const originalOrder = input.map((n) => n.id);

  const ranked = sortKnowledgeNodes(input, "ranked");
  assert.notEqual(ranked, input);
  assert.deepEqual(
    ranked.map((n) => n.id),
    ["n-high", "n-tie-hi", "n-none", "n-tie-lo", "n-new"]
  );

  const latest = sortKnowledgeNodes(input, "latest");
  assert.notEqual(latest, input);
  assert.deepEqual(
    latest.map((n) => n.id),
    ["n-new", "n-tie-hi", "n-tie-lo", "n-high", "n-none"]
  );

  // Verify input array was never mutated.
  assert.deepEqual(
    input.map((n) => n.id),
    originalOrder
  );
});

test("briefHistory: formats lens tags, summarizes questions, and upserts/removes non-mutatingly", () => {
  assert.equal(formatBriefLensTag("c_suite"), "Executive");
  assert.equal(formatBriefLensTag("cto"), "Architect");
  assert.equal(formatBriefLensTag("contrarian"), "Skeptic");
  assert.equal(summarizeBriefQuestion("   "), "Untitled synthesis");
  assert.equal(summarizeBriefQuestion("Short   prompt"), "Short prompt");
  const clipped = summarizeBriefQuestion("A".repeat(120), 24);
  assert.equal(clipped.length, 24);
  assert.ok(clipped.endsWith("…"));

  const mk = (id: string): SavedBriefItem => ({
    brief_id: id,
    question: `Question ${id}`,
    variant_lens: "c_suite",
    industry_vertical: "All Verticals",
    node_ids: ["node-jpm-agentic-kyc"],
    created_at: "2026-11-23T12:00:00Z",
    response: {
      executive_answer: "Verified synthesis.",
      architectural_implications: [],
      contrarian_risks: [],
      recommended_90_day_actions: [],
      citations_used: [],
      subgraph_node_count: 1,
      subgraph_edge_count: 0,
    },
  });

  const initial = [mk("b-1"), mk("b-2")];
  const updated = upsertBriefHistory(initial, mk("b-2"), 2);
  assert.deepEqual(
    updated.map((i) => i.brief_id),
    ["b-2", "b-1"]
  );
  const capped = upsertBriefHistory(updated, mk("b-3"), 2);
  assert.deepEqual(
    capped.map((i) => i.brief_id),
    ["b-3", "b-2"]
  );
  const pruned = removeBriefFromHistory(capped, "b-3");
  assert.deepEqual(
    pruned.map((i) => i.brief_id),
    ["b-2"]
  );
});

test("savedReports: derives titles, filters by query, and upserts/removes non-mutatingly", () => {
  assert.equal(deriveReportTitle("   "), "Untitled Intelligence Report");
  assert.equal(deriveReportTitle("Q4 Boardroom Audit"), "Q4 Boardroom Audit");
  assert.ok(deriveReportTitle("X".repeat(90), 30).endsWith("…"));

  const mkReport = (id: string, title: string, prompt: string): SavedReportItem => ({
    report_id: id,
    title,
    prompt,
    report_scheme: "governance_audit",
    variant_lens: "c_suite",
    industry_vertical: "Financial Services",
    node_ids: ["node-jpm-agentic-kyc"],
    created_at: "2026-11-23T12:00:00Z",
    updated_at: "2026-11-23T12:00:00Z",
    synthesis: {
      executive_answer: "Verified report.",
      architectural_implications: [],
      contrarian_risks: [],
      recommended_90_day_actions: [],
      citations_used: [],
      subgraph_node_count: 1,
      subgraph_edge_count: 0,
    },
  });

  const list = upsertSavedReport(
    [mkReport("r-1", "EU AI Act Audit", "Review Annex IV governance")],
    mkReport("r-2", "vLLM TCO Study", "Compare GPU KV-cache latency")
  );
  assert.deepEqual(
    list.map((r) => r.report_id),
    ["r-2", "r-1"]
  );
  assert.equal(filterSavedReports(list, "kv-cache").length, 1);
  assert.equal(filterSavedReports(list, "kv-cache")[0].report_id, "r-2");
  assert.deepEqual(
    removeSavedReport(list, "r-2").map((r) => r.report_id),
    ["r-1"]
  );
});

test("modelEcosystem: resolves Business + Top 3 OSS presets, labels, toggles, and node fit", () => {
  const mkProfile = (
    id: string,
    name: string,
    category: "business" | "oss_top3",
    rank: number,
    keywords: string[]
  ): ModelEcosystemProfile => ({
    id,
    name,
    vendor: "Vendor",
    category,
    rank,
    license: category === "business" ? "Commercial API" : "Apache 2.0",
    deployment_footprint: "Cloud / Local",
    enterprise_strengths: "Enterprise benchmark",
    governance_tradeoffs: "Governance review",
    cost_profile: "Competitive TCO",
    keywords,
    release_feed_url: "",
    latest_signal: "Verified",
    updated_at: "2026-12-01T00:00:00Z",
  });

  const catalog: ModelEcosystemProfile[] = [
    mkProfile("openai-gpt", "OpenAI GPT (GPT-4.1)", "business", 1, ["openai", "kyc"]),
    mkProfile("anthropic-claude", "Anthropic Claude (Sonnet 4)", "business", 2, ["claude", "mcp"]),
    mkProfile("google-gemini", "Google Gemini (2.5 Pro)", "business", 3, ["gemini", "rag"]),
    mkProfile("oss-qwen", "Qwen (Qwen3)", "oss_top3", 1, ["qwen", "vllm"]),
    mkProfile("oss-deepseek", "DeepSeek (R1)", "oss_top3", 2, ["deepseek", "kv-cache"]),
    mkProfile("oss-llama", "Meta Llama (Llama 4)", "oss_top3", 3, ["llama", "on-prem"]),
  ];

  const ossIds = applyModelPreset("oss_top3", catalog);
  assert.deepEqual(ossIds, ["oss-qwen", "oss-deepseek", "oss-llama"]);
  const ossSelected = resolveSelectedModels(ossIds, catalog);
  assert.equal(detectActiveModelPreset(ossSelected, catalog), "oss_top3");
  assert.equal(formatModelContextLabel(ossSelected, catalog), "Top 3 OSS");

  const toggled = toggleModelSelection(ossIds, "oss-llama");
  assert.deepEqual(toggled, ["oss-qwen", "oss-deepseek"]);
  assert.equal(
    formatModelContextLabel(resolveSelectedModels(toggled, catalog), catalog),
    "#1 Qwen + #2 DeepSeek"
  );

  const vllmNode = makeNode("n-vllm", "Disaggregated vLLM & KV-Cache Routing", 200, []);
  const fit = evaluateModelContextFit(vllmNode, ossSelected);
  assert.equal(fit.matches, true);
  assert.ok(fit.score >= 2);
  assert.ok(fit.matchedLabels.includes("#1 Qwen"));
});
