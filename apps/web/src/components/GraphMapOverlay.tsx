"use client";

import React from "react";
import { Maximize2, Minus, Plus } from "lucide-react";
import { CanonicalNodeItem } from "@/types/vectra";

interface GraphMapOverlayProps {
  focusNode: CanonicalNodeItem | null;
  focusNeighborCount: number;
  neighborNodes: CanonicalNodeItem[];
  onZoomStep: (factor: number) => void;
  onFitGraph: () => void;
  onSelectNode: (nodeId: string) => void;
}

export default function GraphMapOverlay({
  focusNode,
  focusNeighborCount,
  neighborNodes,
  onZoomStep,
  onFitGraph,
  onSelectNode,
}: GraphMapOverlayProps) {
  return (
    <>
      {/* Focused/Hovered Node Signal Score Inspector Badge */}
      {focusNode && (
        <div
          id="map-node-inspector-badge"
          className="absolute top-2.5 left-2.5 z-10 max-w-sm bg-[#101722]/95 border border-slate-800 rounded-md px-3 py-2 shadow-lg pointer-events-none space-y-1"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-100 truncate">{focusNode.title}</span>
            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-sky-500/15 border border-sky-400/40 text-sky-300 shrink-0">
              Signal Score {Math.round(focusNode.composite_score)}
            </span>
          </div>
          <div className="text-[10px] text-slate-400 leading-snug">
            Score = Base + Verified Sources ({focusNode.sources.length}) + Links ({focusNeighborCount}) ×{" "}
            {focusNode.consultant_weight.toFixed(1)}x Priority Weight
          </div>
        </div>
      )}

      {/* Floating Map Zoom & Fit Controls */}
      <div className="absolute top-2.5 right-2.5 z-10 flex items-center gap-1 bg-[#101722]/95 border border-slate-800 rounded-md p-1 shadow-lg">
        <button
          type="button"
          onClick={() => onZoomStep(1.25)}
          className="p-1 rounded hover:bg-slate-800 text-slate-300 hover:text-white transition"
          title="Zoom In"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onZoomStep(0.8)}
          className="p-1 rounded hover:bg-slate-800 text-slate-300 hover:text-white transition"
          title="Zoom Out"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onFitGraph}
          className="px-1.5 py-1 rounded hover:bg-slate-800 text-[10px] font-medium text-sky-300 flex items-center gap-1 transition"
          title="Fit all topics in view"
        >
          <Maximize2 className="w-3 h-3" />
          <span>Fit</span>
        </button>
      </div>

      {/* Clean Bottom Connected Topics & Plain-English Legend */}
      <div className="absolute bottom-2 left-2.5 right-2.5 pointer-events-auto bg-[#101722]/95 border border-slate-800 rounded-md px-3 py-1.5 text-[11px] space-y-1">
        {neighborNodes.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <span className="text-[10px] font-medium text-sky-400 shrink-0">
              Connected ({neighborNodes.length}):
            </span>
            {neighborNodes.map((nb) => (
              <button
                key={nb.id}
                type="button"
                onClick={() => onSelectNode(nb.id)}
                className="px-2 py-0.5 rounded bg-[#090D14] hover:bg-sky-500/20 border border-slate-700/90 hover:border-sky-400 text-[11px] text-slate-200 truncate max-w-[185px] shrink-0 transition"
              >
                {nb.title.slice(0, 25)}… ↗
              </button>
            ))}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400">
          <div className="flex flex-wrap items-center gap-3">
            <span title="Composite Signal Score = Base Signal + Source Authority + Graph Centrality × Priority Weight">
              <strong className="text-sky-300">◎</strong> Number = Signal Score
            </span>
            <span><strong className="text-emerald-400">●</strong> Production</span>
            <span><strong className="text-sky-400">●</strong> Pilot</span>
            <span><strong className="text-sky-400">—</strong> Enables</span>
            <span><strong className="text-amber-400">—</strong> Regulates</span>
            <span><strong className="text-rose-400">—</strong> Conflicts</span>
          </div>
          <span>Click node to read in Topics • Drag border to resize Topics</span>
        </div>
      </div>
    </>
  );
}
