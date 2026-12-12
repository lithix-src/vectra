import assert from "node:assert/strict";
import test from "node:test";
import {
  findGraphNodeAtPoint,
  getGraphNodeRadius,
  paintGraphNodePointerArea,
} from "../src/lib/graphCanvasHelpers.ts";

test("findGraphNodeAtPoint hits circle edge and title pill beneath node", () => {
  const nodes = [
    {
      id: "node-a",
      title: "Model Context Protocol (MCP) Zero-Trust Gateways",
      composite_score: 210,
      x: 100,
      y: 80,
    },
    {
      id: "node-b",
      title: "EU AI Act High-Risk Enforcement",
      composite_score: 180,
      x: 320,
      y: 80,
    },
  ];
  const radius = getGraphNodeRadius(nodes[0]);
  assert.ok(radius >= 15 && radius <= 22);

  // Dead center and outer rim of node circle
  assert.equal(findGraphNodeAtPoint(nodes, 100, 80, 1)?.id, "node-a");
  assert.equal(findGraphNodeAtPoint(nodes, 100 + radius + 4, 80, 1)?.id, "node-a");

  // Title pill directly below circle
  assert.equal(findGraphNodeAtPoint(nodes, 100, 80 + radius + 14, 1)?.id, "node-a");
  assert.equal(findGraphNodeAtPoint(nodes, 130, 80 + radius + 14, 1)?.id, "node-a");

  // Far empty background returns null
  assert.equal(findGraphNodeAtPoint(nodes, 210, 210, 1), null);
});

test("paintGraphNodePointerArea paints opaque circle and title pill with exact hit color", () => {
  const arcs: Array<{ x: number; y: number; r: number }> = [];
  const rects: Array<{ x: number; y: number; w: number; h: number }> = [];
  const mockCtx = {
    globalAlpha: 0.4,
    fillStyle: "",
    font: "",
    save() {},
    restore() {},
    beginPath() {},
    arc(x: number, y: number, r: number) {
      arcs.push({ x, y, r });
    },
    fill() {},
    measureText(text: string) {
      return { width: text.length * 6 };
    },
    fillRect(x: number, y: number, w: number, h: number) {
      rects.push({ x, y, w, h });
    },
  } as unknown as CanvasRenderingContext2D;

  const node = { id: "n1", title: "Disaggregated Prefill/Decode Serving", composite_score: 195, x: 50, y: 60 };
  paintGraphNodePointerArea(node, "#12ab34", mockCtx, 1.0);

  assert.equal(mockCtx.globalAlpha, 1);
  assert.equal(mockCtx.fillStyle, "#12ab34");
  assert.equal(arcs.length, 1);
  assert.ok(arcs[0].r >= getGraphNodeRadius(node) + 5);
  assert.equal(rects.length, 1);
  assert.ok(rects[0].w > 120 && rects[0].h >= 12);
});
