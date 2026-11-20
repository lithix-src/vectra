"use client";

import React, { useState } from "react";
import { Check, Code2, Copy, X } from "lucide-react";
import { CanonicalNodeItem } from "@/types/vectra";

export interface CypherMathModalProps {
  open: boolean;
  onClose: () => void;
  selectedNode: CanonicalNodeItem | null;
  activeVertical: string;
  cypherSql: string;
  cypherGraphName: string;
  cypherLoading: boolean;
  onTriggerToast: (msg: string) => void;
}

export function CypherMathModal({
  open,
  onClose,
  selectedNode,
  activeVertical,
  cypherSql,
  cypherGraphName,
  cypherLoading,
  onTriggerToast,
}: CypherMathModalProps) {
  const [copiedCypher, setCopiedCypher] = useState<boolean>(false);

  if (!open) return null;

  const handleCopyCypher = () => {
    navigator.clipboard?.writeText(cypherSql);
    setCopiedCypher(true);
    onTriggerToast("Copied Apache AGE OpenCypher SQL to clipboard");
    setTimeout(() => setCopiedCypher(false), 2000);
  };

  return (
    <div
      id="cypher-score-math-modal"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-[#101722] border border-sky-500/40 rounded-lg shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3 bg-[#0D131F]">
          <div className="flex items-center gap-2">
            <Code2 className="w-4 h-4 text-sky-400" />
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-100">
              Composite Signal Score Math & Apache AGE OpenCypher Inspector
            </h3>
          </div>
          <button
            id="close-cypher-math-modal-btn"
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-200 p-1 rounded bg-slate-800/80"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="p-4 space-y-4 text-xs">
          {selectedNode && (
            <div className="bg-[#090D14] border border-slate-800 rounded p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono uppercase text-amber-400">
                  Focused Canonical Node Mathematical Breakdown
                </span>
                <span className="font-mono text-xs text-sky-400 font-bold">
                  {selectedNode.title}
                </span>
              </div>

              <div className="grid grid-cols-5 gap-2 text-center font-mono">
                <div className="p-2 rounded bg-[#101722] border border-slate-800">
                  <div className="text-[10px] text-slate-400">0.35·Base</div>
                  <div className="text-sm font-bold text-slate-200 mt-0.5">
                    {selectedNode.score_breakdown?.base_signal_component ??
                      Math.round(selectedNode.base_signal_score * 35) / 100}
                  </div>
                </div>
                <div className="p-2 rounded bg-[#101722] border border-slate-800">
                  <div className="text-[10px] text-slate-400">S_auth</div>
                  <div
                    id="math-source-authority-val"
                    className="text-sm font-bold text-emerald-400 mt-0.5"
                  >
                    {selectedNode.score_breakdown?.source_authority_component ?? 80.0}
                  </div>
                </div>
                <div className="p-2 rounded bg-[#101722] border border-slate-800">
                  <div className="text-[10px] text-slate-400">G_centrality</div>
                  <div
                    id="math-graph-centrality-val"
                    className="text-sm font-bold text-sky-400 mt-0.5"
                  >
                    {selectedNode.score_breakdown?.graph_centrality_component ?? 75.0}
                  </div>
                </div>
                <div className="p-2 rounded bg-[#101722] border border-slate-800">
                  <div className="text-[10px] text-slate-400">W_consultant</div>
                  <div
                    id="math-consultant-weight-val"
                    className="text-sm font-bold text-amber-400 mt-0.5"
                  >
                    {selectedNode.score_breakdown?.consultant_weight ??
                      selectedNode.consultant_weight}
                    x
                  </div>
                </div>
                <div className="p-2 rounded bg-sky-500/15 border border-sky-500/40">
                  <div className="text-[10px] text-sky-300">Composite</div>
                  <div
                    id="math-composite-score-val"
                    className="text-sm font-bold text-slate-100 mt-0.5"
                  >
                    {selectedNode.score_breakdown?.composite_score ?? selectedNode.composite_score}
                  </div>
                </div>
              </div>

              <div className="text-[11px] font-mono text-slate-400 bg-[#101722] px-2.5 py-1.5 rounded border border-slate-800">
                Formula: Composite_Score = round((0.35 · Base_Signal + S_auth + G_centrality) ×
                clip(W_consultant, 0.5, 5.0), 1)
              </div>
            </div>
          )}

          <div className="bg-[#090D14] border border-slate-800 rounded p-3 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono uppercase text-emerald-400">
                  Live Apache AGE OpenCypher SQL ({cypherGraphName})
                </span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                  Vertical: {activeVertical}
                </span>
              </div>
              <button
                id="copy-cypher-query-btn"
                type="button"
                onClick={handleCopyCypher}
                className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-mono text-slate-200 flex items-center gap-1"
              >
                {copiedCypher ? (
                  <Check className="w-3 h-3 text-emerald-400" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
                {copiedCypher ? "Copied" : "Copy Cypher SQL"}
              </button>
            </div>

            <pre
              id="apache-age-cypher-code"
              className="p-2.5 rounded bg-[#101722] border border-slate-800 font-mono text-[11px] text-sky-300 whitespace-pre-wrap overflow-x-auto leading-relaxed"
            >
              {cypherLoading ? "Loading Apache AGE OpenCypher query..." : cypherSql}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}

export default CypherMathModal;
