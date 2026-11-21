import assert from "node:assert/strict";
import test from "node:test";
import {
  formatRelativeFreshness,
  getLatestSourceTimestamp,
  sortKnowledgeNodes,
} from "../src/lib/knowledgeSort.ts";
import type { CanonicalNodeItem, NodeSourceItem } from "../src/types/vectra.ts";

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
