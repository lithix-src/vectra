"use client";

import React, { useMemo } from "react";
import {
  Background,
  Edge,
  MarkerType,
  Node,
  Position,
  ReactFlow,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { AlertTriangle, ExternalLink, ShieldCheck, Sparkles } from "lucide-react";
import { LENS_HUMAN_LABEL } from "@/lib/copilotFormatting";
import { CanonicalNodeItem, NodeSourceItem, VariantLens } from "@/types/vectra";

interface VariantDiffMatrixProps {
  nodes: CanonicalNodeItem[];
  selectedNode: CanonicalNodeItem | null;
  variantLens: VariantLens;
  onSelectNode: (nodeId: string) => void;
  onInspectSource: (source: NodeSourceItem) => void;
}

export default function VariantDiffMatrix({
  nodes,
  selectedNode,
  variantLens,
  onSelectNode,
  onInspectSource,
}: VariantDiffMatrixProps) {
  const focusNode = selectedNode || nodes[0] || null;

  const { flowNodes, flowEdges } = useMemo(() => {
    if (!focusNode) return { flowNodes: [], flowEdges: [] };

    const fNodes: Node[] = [
      {
        id: "claim-vendor",
        sourcePosition: Position.Right,
        targetPosition: Position.Left,
        position: { x: 16, y: 36 },
        data: {
          label: (
            <div className="text-left p-1">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-400 mb-1">
                1. Vendor Claim
              </div>
              <div className="text-xs text-slate-200 leading-snug">{focusNode.claim_vendor}</div>
            </div>
          ),
        },
        style: {
          background: "#101722",
          color: "#F8FAFC",
          border: "1px solid #F59E0B",
          borderRadius: "8px",
          width: 265,
        },
      },
      {
        id: "claim-builder",
        sourcePosition: Position.Right,
        targetPosition: Position.Left,
        position: { x: 350, y: 36 },
        data: {
          label: (
            <div className="text-left p-1">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-rose-400 mb-1">
                2. Builder Field Reality
              </div>
              <div className="text-xs text-slate-200 leading-snug">{focusNode.claim_builder}</div>
            </div>
          ),
        },
        style: {
          background: "#101722",
          color: "#F8FAFC",
          border: "1px solid #F43F5E",
          borderRadius: "8px",
          width: 280,
        },
      },
      {
        id: "claim-production",
        sourcePosition: Position.Right,
        targetPosition: Position.Left,
        position: { x: 700, y: 36 },
        data: {
          label: (
            <div className="text-left p-1">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400 mb-1">
                3. Production Proof
              </div>
              <div className="text-xs text-slate-200 leading-snug">
                {focusNode.claim_production}
              </div>
            </div>
          ),
        },
        style: {
          background: "#101722",
          color: "#F8FAFC",
          border: "1px solid #10B981",
          borderRadius: "8px",
          width: 280,
        },
      },
    ];

    const fEdges: Edge[] = [
      {
        id: "e-vendor-builder",
        source: "claim-vendor",
        target: "claim-builder",
        label: "Stress-tested",
        animated: true,
        style: { stroke: "#F43F5E", strokeWidth: 1.8 },
        labelStyle: { fill: "#FDA4AF", fontSize: 10, fontWeight: 600 },
        labelBgStyle: { fill: "#0B101B", fillOpacity: 0.94 },
        labelBgPadding: [6, 3],
        labelBgBorderRadius: 4,
        markerEnd: { type: MarkerType.ArrowClosed, color: "#F43F5E" },
      },
      {
        id: "e-builder-prod",
        source: "claim-builder",
        target: "claim-production",
        label: "Verified",
        animated: true,
        style: { stroke: "#10B981", strokeWidth: 1.8 },
        labelStyle: { fill: "#6EE7B7", fontSize: 10, fontWeight: 600 },
        labelBgStyle: { fill: "#0B101B", fillOpacity: 0.94 },
        labelBgPadding: [6, 3],
        labelBgBorderRadius: 4,
        markerEnd: { type: MarkerType.ArrowClosed, color: "#10B981" },
      },
    ];

    return { flowNodes: fNodes, flowEdges: fEdges };
  }, [focusNode]);

  return (
    <div
      id="variant-diff-matrix-view"
      className="flex flex-col w-full h-full bg-[#090D14] overflow-y-auto"
    >
      {/* Top 3-Stage Evidence Verification Flow */}
      <div className="h-52 min-h-[208px] w-full border-b border-slate-800 relative bg-[#0B101B]">
        <div className="absolute top-2.5 left-3 z-10 flex items-center gap-2 bg-[#101722]/95 border border-slate-800 px-2.5 py-1 rounded-md text-xs">
          <span className="text-[11px] font-semibold text-sky-400">Evidence Flow:</span>
          <span className="font-medium text-slate-200 truncate max-w-md">{focusNode?.title}</span>
        </div>
        <ReactFlow
          nodes={flowNodes}
          edges={flowEdges}
          fitView
          fitViewOptions={{ padding: 0.2 }}
          proOptions={{ hideAttribution: true }}
        >
          <Background color="#1E293B" gap={18} />
        </ReactFlow>
      </div>

      {/* Responsive Side-by-Side Comparison Matrix */}
      <div className="p-4 flex-1">
        <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
          <div>
            <h2 className="text-xs font-semibold text-slate-100">
              Evidence Matrix — Vendor Claim vs. Builder Reality vs. Production Proof
            </h2>
            <p className="text-[11px] text-slate-400">
              Select a row to focus the flow above, or click any source badge to read its verified quote.
            </p>
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-slate-900 border border-slate-700 text-[11px] text-sky-300 shrink-0">
            {LENS_HUMAN_LABEL[variantLens]}
          </span>
        </div>

        <div className="border border-slate-800 rounded-lg overflow-x-auto">
          <table className="w-full min-w-[720px] table-fixed text-left border-collapse text-[11.5px]">
            <thead>
              <tr className="bg-[#101722] border-b border-slate-800 text-[10.5px] font-semibold text-slate-400">
                <th className="p-2.5 w-[21%]">Topic & Score</th>
                <th className="p-2.5 w-[24%] text-amber-400">
                  <span className="inline-flex items-center gap-1">
                    <Sparkles className="w-3 h-3 shrink-0" /> Vendor Claim
                  </span>
                </th>
                <th className="p-2.5 w-[26%] text-rose-400">
                  <span className="inline-flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3 shrink-0" /> Builder Reality
                  </span>
                </th>
                <th className="p-2.5 w-[29%] text-emerald-400">
                  <span className="inline-flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3 shrink-0" /> Production Proof
                  </span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {nodes.map((node) => {
                const isSelected = focusNode?.id === node.id;
                return (
                  <tr
                    key={node.id}
                    onClick={() => onSelectNode(node.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? "bg-sky-950/30 border-l-2 border-l-sky-400"
                        : "hover:bg-[#101722]/70"
                    }`}
                  >
                    <td className="p-3 align-top">
                      <div className="font-semibold text-slate-100 leading-snug mb-1.5">
                        {node.title}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10.5px]">
                        <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30">
                          {node.composite_score}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                          {node.consultant_weight}x
                        </span>
                      </div>
                    </td>
                    <td className="p-3 align-top text-slate-300 leading-relaxed">
                      {node.claim_vendor}
                    </td>
                    <td className="p-3 align-top text-slate-200 leading-relaxed">
                      {node.claim_builder}
                    </td>
                    <td className="p-3 align-top">
                      <div className="text-slate-100 leading-relaxed mb-2">
                        {node.claim_production}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {node.sources.map((src) => (
                          <button
                            key={src.id}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectNode(node.id);
                              onInspectSource(src);
                            }}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium border transition ${
                              src.provenance_license === "subscriber_licensed"
                                ? "bg-amber-500/15 text-amber-300 border-amber-500/40 hover:bg-amber-500/25"
                                : "bg-emerald-500/15 text-emerald-300 border-emerald-500/40 hover:bg-emerald-500/25"
                            }`}
                          >
                            <span>
                              {src.provenance_license === "subscriber_licensed"
                                ? "Subscriber"
                                : "Public"}
                            </span>
                            <span className="font-mono opacity-80">{src.author_handle}</span>
                            <ExternalLink className="w-2.5 h-2.5" />
                          </button>
                        ))}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
