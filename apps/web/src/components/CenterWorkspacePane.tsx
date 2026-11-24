"use client";

import React from "react";
import {
  BookOpen,
  Calculator,
  Lasso,
  Layers,
  Link2,
  Network,
} from "lucide-react";
import AssociativeGraphCanvas from "@/components/AssociativeGraphCanvas";
import SavedReportView from "@/components/SavedReportView";
import TopicReaderView, { ReaderSubTab } from "@/components/TopicReaderView";
import VariantDiffMatrix from "@/components/VariantDiffMatrix";
import { CenterWorkspaceMode } from "@/hooks/useVectraWorkspace";
import { NodeContextMatchResult } from "@/lib/contextMatcher";
import {
  AssociativeEdgeItem,
  CanonicalNodeItem,
  RelationType,
  SavedReportItem,
  VariantLens,
} from "@/types/vectra";

interface CenterWorkspacePaneProps {
  nodes: CanonicalNodeItem[];
  allNodes: CanonicalNodeItem[];
  edges: AssociativeEdgeItem[];
  allEdges: AssociativeEdgeItem[];
  nodeMatchMap: Record<string, NodeContextMatchResult>;
  selectedNode: CanonicalNodeItem | null;
  activeReport: SavedReportItem | null;
  reportRegenerating: boolean;
  pptxDownloading: boolean;
  briefDownloading: boolean;
  centerMode: CenterWorkspaceMode;
  readerTab: ReaderSubTab;
  agentDrawerOpen: boolean;
  variantLens: VariantLens;
  activeVertical: string;
  contextQuery: string;
  relationFilter: RelationType | "ALL";
  lassoModeActive: boolean;
  lassoNodeIds: string[];
  connectModeSourceId: string | null;
  weightSliderValue: number;
  onSetCenterMode: (mode: CenterWorkspaceMode) => void;
  onSetReaderTab: (tab: ReaderSubTab) => void;
  onCloseActiveReport: () => void;
  onUpdateReport: (
    reportId: string,
    patch: { title?: string; prompt?: string; regenerate?: boolean }
  ) => Promise<unknown>;
  onDeleteReport: (reportId: string) => Promise<void>;
  onLaunchBoardroom: () => void;
  onDownloadPptx: () => void;
  onDownloadBriefMarkdown: () => void;
  onSetRelationFilter: (rel: RelationType | "ALL") => void;
  onToggleLassoMode: () => void;
  onQuickLassoSubgraph: () => void;
  onOpenCypherModal: () => void;
  onToggleConnectNode: () => void;
  onSelectNode: (id: string) => void;
  onWeightCommit: (weight: number) => void;
  onSaveNote: (nodeId: string, markdown: string, rel: RelationType) => Promise<void>;
  onScopeNeighborhood: (nodeId: string) => void;
  onToggleLassoNode: (nodeId: string) => void;
  onUpdateLassoNodes: (ids: string[]) => void;
  onCreateEdgeBetween: (
    sourceId: string,
    targetId: string,
    relationType: RelationType,
    rationaleNote?: string
  ) => Promise<void>;
  getLensSummary: (node: CanonicalNodeItem | null) => string;
}

const RELATION_CHIPS: { id: RelationType | "ALL"; label: string }[] = [
  { id: "ALL", label: "All" },
  { id: "ENABLES", label: "Enables" },
  { id: "CASE_STUDY_OF", label: "Case Study" },
  { id: "REGULATES", label: "Regulates" },
  { id: "CONFLICTS_WITH", label: "Conflicts" },
  { id: "REPLACES", label: "Replaces" },
];

export default function CenterWorkspacePane({
  nodes,
  allNodes,
  edges,
  allEdges,
  nodeMatchMap,
  selectedNode,
  activeReport,
  reportRegenerating,
  pptxDownloading,
  briefDownloading,
  centerMode,
  readerTab,
  agentDrawerOpen,
  variantLens,
  activeVertical,
  contextQuery,
  relationFilter,
  lassoModeActive,
  lassoNodeIds,
  connectModeSourceId,
  weightSliderValue,
  onSetCenterMode,
  onSetReaderTab,
  onCloseActiveReport,
  onUpdateReport,
  onDeleteReport,
  onLaunchBoardroom,
  onDownloadPptx,
  onDownloadBriefMarkdown,
  onSetRelationFilter,
  onToggleLassoMode,
  onQuickLassoSubgraph,
  onOpenCypherModal,
  onToggleConnectNode,
  onSelectNode,
  onWeightCommit,
  onSaveNote,
  onScopeNeighborhood,
  onToggleLassoNode,
  onUpdateLassoNodes,
  onCreateEdgeBetween,
  getLensSummary,
}: CenterWorkspacePaneProps) {
  const modeBtnClass = (mode: CenterWorkspaceMode) =>
    `px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap flex items-center gap-1.5 transition ${
      centerMode === mode
        ? "bg-sky-500/20 text-sky-200 border border-sky-500/40 font-semibold"
        : "text-slate-400 hover:text-slate-200 border border-transparent"
    }`;

  return (
    <main
      className={`col-span-1 ${
        agentDrawerOpen ? "lg:col-span-5" : "lg:col-span-9"
      } flex flex-col min-h-[520px] lg:min-h-0 lg:overflow-hidden border-b lg:border-b-0 border-slate-800/90 bg-[#090D14] relative`}
    >
      {/* Calm Single-Row View Switcher (Graph tools appear ONLY in Knowledge Map view) */}
      <div className="min-h-11 py-1.5 shrink-0 border-b border-slate-800/80 bg-[#0C121D] px-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 bg-[#090D14] p-0.5 rounded-lg border border-slate-800 shrink-0">
          <button
            id="mode-switch-reader-btn"
            type="button"
            onClick={() => onSetCenterMode("reader")}
            className={modeBtnClass("reader")}
          >
            <BookOpen className="w-3.5 h-3.5 shrink-0" />
            <span>Article</span>
          </button>
          <button
            id="mode-switch-graph-btn"
            type="button"
            onClick={() => onSetCenterMode("graph")}
            className={modeBtnClass("graph")}
          >
            <Network className="w-3.5 h-3.5 shrink-0" />
            <span>Knowledge Map</span>
          </button>
          <button
            id="mode-switch-matrix-btn"
            type="button"
            onClick={() => onSetCenterMode("matrix")}
            className={modeBtnClass("matrix")}
          >
            <Layers className="w-3.5 h-3.5 shrink-0" />
            <span>Evidence Matrix</span>
          </button>
        </div>

        {centerMode === "graph" && (
          <div id="graph-mode-tools" className="flex items-center gap-1.5 shrink-0">
            <button
              id="toggle-lasso-mode-btn"
              type="button"
              onClick={onToggleLassoMode}
              title="Drag a selection box on the map to scope topics for the Agent"
              className={`px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap flex items-center gap-1 border transition ${
                lassoModeActive
                  ? "bg-amber-500 text-slate-950 font-semibold border-amber-400"
                  : "bg-[#090D14] text-slate-300 border-slate-700/90 hover:border-amber-400/60"
              }`}
            >
              <Lasso className="w-3 h-3 shrink-0 text-amber-400" />
              <span>{lassoNodeIds.length > 0 ? `Scoped (${lassoNodeIds.length})` : "Select"}</span>
            </button>

            <button
              id="quick-lasso-subgraph-btn"
              type="button"
              onClick={onQuickLassoSubgraph}
              className="px-2 py-1 rounded-md bg-[#090D14] hover:bg-slate-800 border border-slate-700/90 text-xs font-medium whitespace-nowrap text-slate-300"
              title="Scope top 4 ranked topics into the Agent"
            >
              Top 4
            </button>

            {selectedNode && (
              <button
                id="connect-node-edge-btn"
                type="button"
                onClick={onToggleConnectNode}
                title="Click another topic on the map to link it to the focused topic"
                className={`px-2 py-1 rounded-md text-xs font-medium whitespace-nowrap border flex items-center gap-1 transition ${
                  connectModeSourceId
                    ? "bg-rose-500 text-slate-950 font-semibold border-rose-400"
                    : "bg-[#090D14] text-slate-300 border-slate-700/90 hover:border-sky-400"
                }`}
              >
                <Link2 className="w-3 h-3 shrink-0" />
                <span>{connectModeSourceId ? "Pick Target…" : "Link"}</span>
              </button>
            )}

            <button
              id="open-cypher-math-modal-btn"
              type="button"
              onClick={onOpenCypherModal}
              className="p-1.5 rounded-md bg-[#090D14] hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-sky-300 transition"
              title="Inspect Score Formula & Graph Query"
            >
              <Calculator className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Relationship Filter Bar (only visible in Knowledge Map mode) */}
      {centerMode === "graph" && (
        <div className="bg-[#0D131F] border-b border-slate-800 px-3 py-1.5 flex items-center gap-1.5 overflow-x-auto text-xs shrink-0">
          <span className="text-[11px] text-slate-400 font-medium shrink-0">Links:</span>
          <div className="flex items-center gap-1">
            {RELATION_CHIPS.map((chip) => {
              const active = relationFilter === chip.id;
              return (
                <button
                  key={chip.id}
                  id={`relation-filter-${chip.id.toLowerCase()}`}
                  type="button"
                  onClick={() => onSetRelationFilter(chip.id)}
                  className={`px-2 py-0.5 rounded text-[11px] font-medium whitespace-nowrap border transition ${
                    active
                      ? "bg-sky-500/20 text-sky-200 border-sky-400/60 font-semibold"
                      : "bg-[#090D14] text-slate-400 border-slate-800 hover:text-slate-200"
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Content Surface */}
      <div className="flex-1 min-h-[420px] lg:min-h-0 lg:overflow-hidden flex flex-col relative">
        {centerMode === "reader" && activeReport && (
          <SavedReportView
            report={activeReport}
            allNodes={allNodes}
            regenerating={reportRegenerating}
            pptxDownloading={pptxDownloading}
            briefDownloading={briefDownloading}
            onBackToTopics={onCloseActiveReport}
            onJumpToTopic={(id) => {
              onCloseActiveReport();
              onSelectNode(id);
            }}
            onUpdateReport={onUpdateReport}
            onDeleteReport={onDeleteReport}
            onLaunchBoardroom={onLaunchBoardroom}
            onDownloadPptx={onDownloadPptx}
            onDownloadBriefMarkdown={onDownloadBriefMarkdown}
          />
        )}

        {centerMode === "reader" && !activeReport && (
          <TopicReaderView
            nodes={allNodes}
            edges={allEdges}
            nodeMatchMap={nodeMatchMap}
            selectedNode={selectedNode}
            activeTab={readerTab}
            variantLens={variantLens}
            activeVertical={activeVertical}
            contextQuery={contextQuery}
            relationFilter={relationFilter}
            lassoNodeIds={lassoNodeIds}
            weightSliderValue={weightSliderValue}
            onSetActiveTab={onSetReaderTab}
            onSelectNode={onSelectNode}
            onWeightCommit={onWeightCommit}
            onSaveNote={onSaveNote}
            onScopeNeighborhood={onScopeNeighborhood}
            onToggleLassoNode={onToggleLassoNode}
            onCreateTypedEdge={(s, t, r, note) => onCreateEdgeBetween(s, t, r, note)}
            onOpenCypherModal={onOpenCypherModal}
            getLensSummary={getLensSummary}
          />
        )}

        {centerMode === "graph" && (
          <AssociativeGraphCanvas
            nodes={nodes}
            edges={edges}
            selectedNodeId={selectedNode?.id || null}
            lassoNodeIds={lassoNodeIds}
            variantLens={variantLens}
            lassoModeActive={lassoModeActive}
            connectModeSourceId={connectModeSourceId}
            activeRelationForLink={relationFilter === "ALL" ? "ENABLES" : relationFilter}
            onSelectNode={onSelectNode}
            onUpdateLassoNodes={onUpdateLassoNodes}
            onCreateEdgeBetween={onCreateEdgeBetween}
          />
        )}

        {centerMode === "matrix" && (
          <VariantDiffMatrix
            nodes={nodes}
            selectedNode={selectedNode}
            variantLens={variantLens}
            onSelectNode={onSelectNode}
            onInspectSource={() => {
              onSetReaderTab("citations");
              onSetCenterMode("reader");
            }}
          />
        )}
      </div>
    </main>
  );
}
