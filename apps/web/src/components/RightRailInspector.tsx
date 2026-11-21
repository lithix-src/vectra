"use client";

import React from "react";
import {
  Bot,
  ChevronDown,
  ExternalLink,
  FileEdit,
  GitBranch,
  ShieldCheck,
  Sliders,
} from "lucide-react";
import AssociationNavigator from "@/components/AssociationNavigator";
import ContextMatchBanner from "@/components/ContextMatchBanner";
import CopilotBriefPanel from "@/components/CopilotBriefPanel";
import WikilinkNoteEditor from "@/components/WikilinkNoteEditor";
import { RightInspectorTab } from "@/hooks/useVectraWorkspace";
import { NodeContextMatchResult } from "@/lib/contextMatcher";
import {
  AssociativeEdgeItem,
  CanonicalNodeItem,
  CopilotStructuredResponse,
  RelationType,
  VariantLens,
} from "@/types/vectra";

interface RightRailInspectorProps {
  nodes: CanonicalNodeItem[];
  edges: AssociativeEdgeItem[];
  nodeMatchMap: Record<string, NodeContextMatchResult>;
  selectedNode: CanonicalNodeItem | null;
  rightTab: RightInspectorTab;
  variantLens: VariantLens;
  activeVertical: string;
  contextQuery: string;
  relationFilter: RelationType | "ALL";
  lassoNodeIds: string[];
  weightSliderValue: number;
  copilotLoading: boolean;
  copilotResponse: CopilotStructuredResponse | null;
  pptxDownloading: boolean;
  briefDownloading: boolean;
  onSelectNode: (id: string) => void;
  onSetRightTab: (tab: RightInspectorTab) => void;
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
  onRunPresetQuestion: (prompt: string) => void;
  onDownloadPptx: () => void;
  onDownloadBriefMarkdown: () => void;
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

export default function RightRailInspector(props: RightRailInspectorProps) {
  const {
    nodes, edges, nodeMatchMap, selectedNode, rightTab, variantLens, activeVertical,
    contextQuery, relationFilter, lassoNodeIds, weightSliderValue, copilotLoading,
    copilotResponse, pptxDownloading, briefDownloading, onSelectNode, onSetRightTab,
    onWeightCommit, onSaveNote, onScopeNeighborhood, onToggleLassoNode, onCreateTypedEdge,
    onOpenCypherModal, onRunPresetQuestion, onDownloadPptx, onDownloadBriefMarkdown, getLensSummary,
  } = props;

  const scopedNodes =
    lassoNodeIds.length > 0 ? nodes.filter((n) => lassoNodeIds.includes(n.id)) : nodes.slice(0, 4);
  const selectedMatch = selectedNode ? nodeMatchMap[selectedNode.id] : undefined;
  const assocCount = selectedMatch?.associationCount ?? 0;
  const lensInfo = LENS_BADGE[variantLens];
  const hasFilterQuery = contextQuery.trim().length > 0 || relationFilter !== "ALL";

  const tabBtnClass = (tab: RightInspectorTab, activeStyle: string) =>
    `flex-1 py-1.5 px-2 rounded-md text-[11.5px] font-medium whitespace-nowrap transition flex items-center justify-center gap-1.5 ${
      rightTab === tab ? activeStyle : "text-slate-400 hover:text-slate-200"
    }`;

  return (
    <aside
      id="right-rail-inspector"
      className="col-span-1 lg:col-span-4 border-t lg:border-t-0 lg:border-l border-slate-800/90 bg-[#0D131F] flex flex-col min-h-0 lg:overflow-hidden"
    >
      {/* Clean Knowledge Reader Tabs */}
      <div className="min-h-12 py-1.5 shrink-0 border-b border-slate-800/90 bg-[#0E1522] px-2.5 flex items-center gap-1 overflow-x-auto">
        <button
          id="right-tab-associations"
          type="button"
          onClick={() => onSetRightTab("associations")}
          className={tabBtnClass("associations", "bg-sky-500/20 text-sky-200 border border-sky-500/40 font-semibold")}
        >
          <GitBranch className="w-3.5 h-3.5 shrink-0" />
          <span>Overview ({assocCount})</span>
        </button>
        <button
          id="right-tab-citations"
          type="button"
          onClick={() => onSetRightTab("citations")}
          className={tabBtnClass("citations", "bg-sky-500/20 text-sky-200 border border-sky-500/40 font-semibold")}
        >
          <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
          <span>Evidence ({selectedNode?.sources.length || 0})</span>
        </button>
        <button
          id="right-tab-notes"
          type="button"
          onClick={() => onSetRightTab("notes")}
          className={tabBtnClass("notes", "bg-amber-500/20 text-amber-200 border border-amber-500/40 font-semibold")}
        >
          <FileEdit className="w-3.5 h-3.5 shrink-0" />
          <span>Notes</span>
        </button>
        <button
          id="right-tab-copilot"
          type="button"
          onClick={() => onSetRightTab("copilot")}
          className={tabBtnClass("copilot", "bg-emerald-500/20 text-emerald-200 border border-emerald-500/40 font-semibold")}
        >
          <Bot className="w-3.5 h-3.5 shrink-0" />
          <span>Agent Brief</span>
        </button>
      </div>

      {/* Spacious Structured Knowledge Body */}
      <div className="flex-1 lg:overflow-y-auto p-3.5 flex flex-col gap-3.5">
        {selectedNode && rightTab !== "copilot" && (
          <article className="bg-[#111927] border border-slate-800/90 rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className={`text-[10.5px] font-medium px-2 py-0.5 rounded-full border ${lensInfo.style}`}>
                {lensInfo.label}
              </span>
              <span className="text-[11px] text-slate-400">
                {MATURITY_LABEL[selectedNode.maturity_stage] || selectedNode.maturity_stage} •{" "}
                <strong className="font-mono text-sky-300">Score {selectedNode.composite_score}</strong>
              </span>
            </div>

            <h2
              id="inspector-active-node-title"
              className="text-base font-semibold text-slate-100 leading-snug"
            >
              {selectedNode.title}
            </h2>

            <p
              id="inspector-active-lens-summary"
              className="text-[13px] text-slate-200 leading-relaxed"
            >
              {getLensSummary(selectedNode)}
            </p>

            {/* Collapsible Relevance & Priority Controls (tucked cleanly out of reading flow) */}
            <details open={hasFilterQuery} className="pt-2 border-t border-slate-800/80 group">
              <summary className="cursor-pointer list-none flex items-center justify-between text-[11px] text-slate-400 hover:text-slate-200 transition">
                <span className="flex items-center gap-1.5 font-medium">
                  <Sliders className="w-3 h-3 text-amber-400" />
                  <span>
                    Priority Weight ({weightSliderValue.toFixed(1)}x) & Relevance Drivers
                  </span>
                </span>
                <ChevronDown className="w-3.5 h-3.5 group-open:rotate-180 transition" />
              </summary>
              <div className="mt-2.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-[11px] bg-[#090D14] border border-slate-800 rounded-md px-2.5 py-2">
                  <label htmlFor="consultant-weight-slider" className="text-slate-300">
                    Advisory Weight: <strong className="font-mono text-amber-300">{weightSliderValue.toFixed(1)}x</strong>
                  </label>
                  <input
                    id="consultant-weight-slider"
                    type="range"
                    min={0.5}
                    max={5.0}
                    step={0.1}
                    value={weightSliderValue}
                    onChange={(e) => onWeightCommit(parseFloat(e.target.value))}
                    className="w-32 accent-amber-400 cursor-pointer"
                  />
                </div>
                <ContextMatchBanner
                  node={selectedNode}
                  match={selectedMatch}
                  contextQuery={contextQuery}
                  activeVertical={activeVertical}
                  variantLens={variantLens}
                  relationFilter={relationFilter}
                  onOpenAssociationsTab={() => onSetRightTab("associations")}
                  onOpenCypherModal={onOpenCypherModal}
                />
              </div>
            </details>
          </article>
        )}

        {rightTab === "associations" && selectedNode && (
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

        {rightTab === "citations" && selectedNode && (
          <div id="verified-citation-drawer" className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-200">Primary Evidence & Benchmarks</span>
              <span className="text-[11px] text-emerald-400">{selectedNode.sources.length} verified</span>
            </div>

            {selectedNode.sources.map((src) => (
              <div
                key={src.id}
                className="bg-[#111927] border border-slate-800/90 rounded-lg p-3.5 flex flex-col gap-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-[10.5px] font-medium px-2 py-0.5 rounded-full border ${
                      src.provenance_license === "subscriber_licensed"
                        ? "bg-amber-500/15 text-amber-300 border-amber-500/40"
                        : "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                    }`}
                  >
                    {src.provenance_license === "subscriber_licensed"
                      ? "Subscriber Exclusive"
                      : `Public Evidence • Tier ${src.authority_tier}`}
                  </span>
                  <span className="text-[11px] font-mono text-slate-400">{src.author_handle}</span>
                </div>
                <div className="text-xs font-semibold text-slate-100">{src.source_name}</div>
                <blockquote className="text-xs text-slate-200 italic border-l-2 border-sky-400 pl-3 py-1.5 bg-[#090D14] rounded-r leading-relaxed">
                  “{src.exact_quote}”
                </blockquote>
                <div className="flex items-center justify-between pt-0.5">
                  <span className="text-[10.5px] font-mono text-slate-500 uppercase">
                    {src.source_type}
                  </span>
                  <a
                    href={src.direct_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-400 hover:underline"
                  >
                    <span>Open Source</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}

        {rightTab === "notes" && selectedNode && (
          <div className="bg-[#111927] border border-slate-800/90 rounded-lg p-3.5">
            <WikilinkNoteEditor activeNode={selectedNode} allNodes={nodes} onSaveNote={onSaveNote} />
          </div>
        )}

        {rightTab === "copilot" && (
          <CopilotBriefPanel
            scopedNodes={scopedNodes}
            variantLens={variantLens}
            copilotLoading={copilotLoading}
            copilotResponse={copilotResponse}
            pptxDownloading={pptxDownloading}
            briefDownloading={briefDownloading}
            onSelectNode={onSelectNode}
            onRunPresetQuestion={onRunPresetQuestion}
            onDownloadPptx={onDownloadPptx}
            onDownloadBriefMarkdown={onDownloadBriefMarkdown}
          />
        )}
      </div>
    </aside>
  );
}
