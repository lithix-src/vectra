import assert from "node:assert/strict";
import test from "node:test";
import {
  buildVectraUrl,
  getErrorMessage,
  VectraApiError,
  vectraFetch,
} from "../src/lib/apiClient.ts";
import {
  evaluateNodeContextMatch,
  getNodeAssociations,
  tokenizeContextQuery,
} from "../src/lib/contextMatcher.ts";
import {
  splitLeadPhrase,
  splitReadableBlocks,
} from "../src/lib/copilotFormatting.ts";
import type { AssociativeEdgeItem, CanonicalNodeItem } from "../src/types/vectra.ts";

const MOCK_NODES: CanonicalNodeItem[] = [
  {
    id: "n1",
    slug: "agentic-kyc",
    title: "Agentic KYC & Real-Time Fraud Settlement Pipelines",
    summary_executive: "Banks deploy deterministic state graphs under OCC SR 11-7 governance.",
    summary_technical: "Temporal workflows with vLLM structured JSON outputs.",
    summary_contrarian: "Unbounded agent loops fail compliance examination.",
    claim_vendor: "Replaces 95% of analysts.",
    claim_builder: "Requires deterministic state machines.",
    claim_production: "JPMorgan scales thousands of governed AI use cases.",
    industry_verticals: ["Financial Services", "Cross-Industry Horizontal"],
    maturity_stage: "production_scale",
    base_signal_score: 89,
    consultant_weight: 1.6,
    composite_score: 180.5,
    score_breakdown: {
      base_signal_component: 31.15,
      source_authority_component: 22.4,
      graph_centrality_component: 9.6,
      consultant_weight: 1.6,
      composite_score: 180.5,
    },
    adoption_velocity: 88,
    verified_roi_score: 91,
    visibility: "global",
    owner_org_id: "global",
    owner_user_id: "system",
    consultant_note: "Prioritize [[Disaggregated Prefill/Decode]] for latency SLA.",
    extracted_wikilinks: ["Disaggregated Prefill/Decode"],
    sources: [
      {
        id: "s1",
        node_id: "n1",
        source_type: "newsletter",
        source_name: "Pragmatic Engineer",
        author_handle: "@GergelyOrosz",
        authority_tier: 2,
        direct_url: "https://newsletter.pragmaticengineer.com/",
        exact_quote: "[SUBSCRIBER EXCLUSIVE] Deterministic Temporal state graphs pass SR 11-7.",
        provenance_license: "subscriber_licensed",
        visibility: "user_private",
        owner_user_id: "erik",
        published_at: "2026-11-19T12:00:00Z",
      },
    ],
  },
  {
    id: "n2",
    slug: "vllm-dynamo",
    title: "Disaggregated Prefill/Decode & KV-Cache Routing at Scale",
    summary_executive: "NVIDIA Dynamo & SGLang cut TTFT 3x–4x and reduce TCO 30–40%.",
    summary_technical: "NIXL GPU-to-GPU KV-cache transfer over InfiniBand.",
    summary_contrarian: "Short prompts over TCP lose throughput.",
    claim_vendor: "5x drop-in speedup.",
    claim_builder: "Needs NVLink/RDMA fabric.",
    claim_production: "80%+ SLA violation reduction.",
    industry_verticals: ["Cross-Industry Horizontal"],
    maturity_stage: "production_scale",
    base_signal_score: 93,
    consultant_weight: 1.8,
    composite_score: 210.2,
    score_breakdown: {
      base_signal_component: 32.55,
      source_authority_component: 28.5,
      graph_centrality_component: 10.2,
      consultant_weight: 1.8,
      composite_score: 210.2,
    },
    adoption_velocity: 92,
    verified_roi_score: 90,
    visibility: "global",
    owner_org_id: "global",
    owner_user_id: "system",
    consultant_note: "",
    extracted_wikilinks: [],
    sources: [],
  },
];

const MOCK_EDGES: AssociativeEdgeItem[] = [
  {
    id: "e1",
    source: "n2",
    target: "n1",
    source_node_id: "n2",
    target_node_id: "n1",
    relation_type: "ENABLES",
    weight: 2.4,
    is_user_created: false,
    consultant_note: "Low-latency KYC verifiers rely on disaggregated KV caching.",
    visibility: "global",
    owner_user_id: "system",
  },
];

test("contextMatcher: tokenizes query, matches multi-facet AND terms, and resolves 1-hop links", () => {
  assert.deepEqual(tokenizeContextQuery("  SR 11-7   a  KV-cache "), ["sr", "11-7", "kv-cache"]);

  const hit = evaluateNodeContextMatch(MOCK_NODES[0], MOCK_EDGES, MOCK_NODES, {
    query: "SR 11-7 subscriber",
    activeVertical: "All Verticals",
    variantLens: "c_suite",
    relationFilter: "ALL",
  });
  assert.equal(hit.matchesExpression, true);
  assert.equal(hit.subscriberCitationCount, 1);
  assert.equal(hit.associationCount, 1);
  assert.ok(hit.matchedFacets.includes("Citation Evidence"));

  const miss = evaluateNodeContextMatch(MOCK_NODES[0], MOCK_EDGES, MOCK_NODES, {
    query: "SR 11-7 quantum-computing-xyz",
    activeVertical: "All Verticals",
    variantLens: "c_suite",
    relationFilter: "ALL",
  });
  assert.equal(miss.matchesExpression, false);

  const relBlocked = evaluateNodeContextMatch(MOCK_NODES[0], MOCK_EDGES, MOCK_NODES, {
    query: "",
    activeVertical: "All Verticals",
    variantLens: "c_suite",
    relationFilter: "CONFLICTS_WITH",
  });
  assert.equal(relBlocked.matchesExpression, false);

  const assocs = getNodeAssociations("n1", MOCK_NODES, MOCK_EDGES, "ENABLES");
  assert.equal(assocs.incoming.length, 1);
  assert.equal(assocs.outgoing.length, 0);
  assert.deepEqual(assocs.neighborIds, ["n2"]);
  assert.deepEqual(assocs.incoming[0].sharedVerticals, ["Cross-Industry Horizontal"]);
});

test("copilotFormatting: splits readable paragraphs, bullets, and lead phrases", () => {
  const blocks = splitReadableBlocks(
    "[Executive Brief] Verified ROI concentrates in deterministic workflows.\n- Governance: Enforce NIST AI 600-1.\n- Serving: Use NIXL KV-cache routing."
  );
  assert.equal(blocks.paragraphs.length, 1);
  assert.equal(blocks.bullets.length, 2);

  const prose = splitReadableBlocks(
    "First sentence. Second sentence. Third sentence. Fourth sentence."
  );
  assert.equal(prose.paragraphs.length, 2);
  assert.equal(prose.bullets.length, 0);

  const pair = splitLeadPhrase("Days 1-30 (Governance): Enforce immutable citation logs.");
  assert.equal(pair.lead, "Days 1-30 (Governance)");
  assert.equal(pair.rest, "Enforce immutable citation logs.");

  const generic = splitLeadPhrase("Finding: Generic prefix is stripped cleanly.");
  assert.equal(generic.lead, null);
  assert.equal(generic.rest, "Generic prefix is stripped cleanly.");

  const noLead = splitLeadPhrase("Plain takeaway without a colon delimiter.");
  assert.equal(noLead.lead, null);
  assert.equal(noLead.rest, "Plain takeaway without a colon delimiter.");
});

test("apiClient: appends tenant params cleanly and surfaces structured VectraApiError", async () => {
  assert.equal(
    buildVectraUrl("/api/graph"),
    "/api/graph?tenant_user_id=erik&tenant_org_id=vectra-advisory"
  );
  assert.equal(
    buildVectraUrl("/api/graph?vertical=Financial+Services"),
    "/api/graph?vertical=Financial+Services&tenant_user_id=erik&tenant_org_id=vectra-advisory"
  );
  assert.equal(buildVectraUrl("/api/health", false), "/api/health");

  assert.equal(getErrorMessage(new VectraApiError("Token expired", 401, "/api/graph")), "Token expired");
  assert.equal(getErrorMessage("non-error"), "API request failed");
  assert.equal(getErrorMessage("non-error", "Custom fallback"), "Custom fallback");

  const origFetch = globalThis.fetch;
  try {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ detail: "Commercial model blocked" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      })) as typeof fetch;

    await assert.rejects(
      () => vectraFetch("/api/llm/config", { method: "POST", json: { model: "gpt-4o" } }),
      (err: unknown) => err instanceof VectraApiError && err.status === 400 && err.message === "Commercial model blocked"
    );
  } finally {
    globalThis.fetch = origFetch;
  }
});
