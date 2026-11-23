"use client";

import React, { useState } from "react";
import {
  ChevronDown,
  ExternalLink,
  FileEdit,
  GitBranch,
  ShieldCheck,
  Sliders,
} from "lucide-react";
import AssociationNavigator from "@/components/AssociationNavigator";
import ContextMatchBanner from "@/components/ContextMatchBanner";
import WikilinkNoteEditor from "@/components/WikilinkNoteEditor";
import { NodeContextMatchResult } from "@/lib/contextMatcher";
import {
  AssociativeEdgeItem,
  CanonicalNodeItem,
  RelationType,
  VariantLens,
} from "@/types/vectra";

export type ReaderSubTab = "citations" | "associations" | "notes";

interface TopicReaderViewProps {
  nodes: CanonicalNodeItem[];
  edges: AssociativeEdgeItem[];
  nodeMatchMap: Record<string, NodeContextMatchResult>;
  selectedNode: CanonicalNodeItem | null;
  activeTab: ReaderSubTab;
  variantLens: VariantLens;
  activeVertical: string;
  contextQuery: string;
  relationFilter: RelationType | "ALL";
  lassoNodeIds: string[];
  weightSliderValue: number;
  onSetActiveTab: (tab: ReaderSubTab) => void;
  onSelectNode: (id: string) => void;
  onWeightCommit: (weight: number) => void;
  onSaveNote: (nodeId: string, markdown: string, rel: RelationType) => Promise<void>;
  onScopeNeighborhood: (nodeId: string) => void;
  onToggleLassoNode: (nodeId: string) => void;
  onCreateTypedEdge: (
    sourceId: string,
    targetId: string,
    relationType: RelationType,
    rationaleNote: string
  ) => Promise<void>;
  onOpenCypherModal: () => void;
  getLensSummary: (node: CanonicalNodeItem | null) => string;
}

const LENS_BADGE: Record<VariantLens, { label: string; style: string }> = {
  c_suite: { label: "Executive Summary", style: "bg-sky-500/15 text-sky-300 border-sky-500/30" },
  cto: { label: "Architecture View", style: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" },
  contrarian: { label: "Skeptic View", style: "bg-rose-500/15 text-rose-300 border-rose-500/30" },
};

const MATURITY_LABEL: Record<string, string> = {
  production_scale: "Production Scale",
  pilot: "Enterprise Pilot",
  research: "Emerging Research",
};

export default function TopicReaderView({
  nodes,
  edges,
  nodeMatchMap,
  selectedNode,
  activeTab,
  variantLens,
  activeVertical,
  contextQuery,
  relationFilter,
  lassoNodeIds,
  weightSliderValue,
  onSetActiveTab,
  onSelectNode,
  onWeightCommit,
  onSaveNote,
  onScopeNeighborhood,
  onToggleLassoNode,
  onCreateTypedEdge,
  onOpenCypherModal,
  getLensSummary,
}: TopicReaderViewProps) {
  const [tuningOpen, setTuningOpen] = useState(false);

  if (!selectedNode) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 text-sm text-slate-400">
        Select a topic from the library to read its briefing and verified evidence.
      </div>
    );
  }

  const selectedMatch = nodeMatchMap[selectedNode.id];
  const assocCount = selectedMatch?.associationCount ?? 0;
  const lensInfo = LENS_BADGE[variantLens];
  const showTuning = tuningOpen || contextQuery.trim().length > 0;

  const subTabClass = (tab: ReaderSubTab) =>
    `px-3 py-1.5 rounded-md text-xs font-medium transition flex items-center gap-1.5 ${
      activeTab === tab
        ? "bg-slate-800 text-slate-100 border border-slate-700"
        : "text-slate-400 hover:text-slate-200 border border-transparent"
    }`;

  return (
    <div
      id="topic-reader-view"
      className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 py-5 sm:px-7 sm:py-6"
    >
      <div className="max-w-3xl mx-auto flex flex-col gap-5">
        {/* Clean Editorial Topic Header */}
        <article className="space-y-3.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full border ${lensInfo.style}`}>
                {lensInfo.label}
              </span>
              <span className="text-xs text-slate-400">
                {MATURITY_LABEL[selectedNode.maturity_stage] || selectedNode.maturity_stage}
              </span>
              {selectedNode.industry_verticals[0] && (
                <span className="text-xs text-slate-500">
                  · {selectedNode.industry_verticals[0]}
                </span>
              )}
            </div>
            <span className="text-xs text-slate-400 font-mono">
              Score <strong className="text-sky-300">{selectedNode.composite_score}</strong>
            </span>
          </div>

          <h2
            id="inspector-active-node-title"
            className="text-xl sm:text-2xl font-semibold text-slate-50 tracking-tight leading-snug"
          >
            {selectedNode.title}
          </h2>

          <p
            id="inspector-active-lens-summary"
            className="text-[14.5px] text-slate-200 leading-relaxed"
          >
            {getLensSummary(selectedNode)}
          </p>

          {/* Quiet Progressive-Disclosure Priority & Match Details */}
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setTuningOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 text-[11.5px] text-slate-400 hover:text-slate-200 transition"
            >
              <Sliders className="w-3 h-3 text-amber-400" />
              <span>Priority weight ({weightSliderValue.toFixed(1)}x) & match drivers</span>
              <ChevronDown className={`w-3.5 h-3.5 transition ${showTuning ? "rotate-180" : ""}`} />
            </button>
            {showTuning && (
              <div className="mt-2.5 bg-[#101722] border border-slate-800/90 rounded-lg p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-3 text-xs">
                  <label htmlFor="consultant-weight-slider" className="text-slate-300">
                    Advisory Weight:{" "}
                    <strong className="font-mono text-amber-300">{weightSliderValue.toFixed(1)}x</strong>
                  </label>
                  <input
                    id="consultant-weight-slider"
                    type="range"
                    min={0.5}
                    max={5.0}
                    step={0.1}
                    value={weightSliderValue}
                    onChange={(e) => onWeightCommit(parseFloat(e.target.value))}
                    className="w-40 accent-amber-400 cursor-pointer"
                  />
                </div>
                <ContextMatchBanner
                  node={selectedNode}
                  match={selectedMatch}
                  contextQuery={contextQuery}
                  activeVertical={activeVertical}
                  variantLens={variantLens}
                  relationFilter={relationFilter}
                  onOpenAssociationsTab={() => onSetActiveTab("associations")}
                  onOpenCypherModal={onOpenCypherModal}
                />
              </div>
            )}
          </div>
        </article>

        {/* Clean Reader Sub-Navigation */}
        <div className="flex items-center gap-1.5 border-b border-slate-800/90 pb-2.5">
          <button
            id="right-tab-citations"
            type="button"
            onClick={() => onSetActiveTab("citations")}
            className={subTabClass("citations")}
          >
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>Evidence ({selectedNode.sources.length})</span>
          </button>
          <button
            id="right-tab-associations"
            type="button"
            onClick={() => onSetActiveTab("associations")}
            className={subTabClass("associations")}
          >
            <GitBranch className="w-3.5 h-3.5 text-sky-400" />
            <span>Connections ({assocCount})</span>
          </button>
          <button
            id="right-tab-notes"
            type="button"
            onClick={() => onSetActiveTab("notes")}
            className={subTabClass("notes")}
          >
            <FileEdit className="w-3.5 h-3.5 text-amber-400" />
            <span>Notes</span>
          </button>
        </div>

        {/* Evidence (Default Clean Reading Tab) */}
        {activeTab === "citations" && (
          <div id="verified-citation-drawer" className="flex flex-col gap-3">
            {selectedNode.sources.map((src) => (
              <div
                key={src.id}
                className="bg-[#0F1623] border border-slate-800/90 rounded-lg p-4 flex flex-col gap-2.5"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs font-semibold text-slate-100 truncate">
                      {src.source_name}
                    </span>
                    <span
                      className={`text-[10px] font-medium px-2 py-0.5 rounded-full border shrink-0 ${
                        src.provenance_license === "subscriber_licensed"
                          ? "bg-amber-500/10 text-amber-300 border-amber-500/35"
                          : "bg-emerald-500/10 text-emerald-300 border-emerald-500/35"
                      }`}
                    >
                      {src.provenance_license === "subscriber_licensed"
                        ? "Subscriber"
                        : `Tier ${src.authority_tier}`}
                    </span>
                  </div>
                  <a
                    href={src.direct_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-400 hover:underline shrink-0"
                  >
                    <span>Source</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
                <blockquote className="text-[13px] text-slate-200 border-l-2 border-sky-400/70 pl-3.5 py-0.5 leading-relaxed">
                  “{src.exact_quote}”
                </blockquote>
                <div className="text-[11px] text-slate-500 font-mono">
                  {src.author_handle} · {src.source_type}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Connections */}
        {activeTab === "associations" && (
          <AssociationNavigator
            activeNode={selectedNode}
            allNodes={nodes}
            edges={edges}
            lassoNodeIds={lassoNodeIds}
            relationFilter={relationFilter}
            onSelectNode={onSelectNode}
            onScopeNeighborhood={onScopeNeighborhood}
            onToggleLassoNode={onToggleLassoNode}
            onCreateTypedEdge={onCreateTypedEdge}
          />
        )}

        {/* Notes */}
        {activeTab === "notes" && (
          <div className="bg-[#0F1623] border border-slate-800/90 rounded-lg p-4">
            <WikilinkNoteEditor activeNode={selectedNode} allNodes={nodes} onSaveNote={onSaveNote} />
          </div>
        )}
      </div>
    </div>
  );
}
