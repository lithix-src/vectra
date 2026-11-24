"use client";

import React, { useMemo, useState } from "react";
import { Clock, Filter, Search, X } from "lucide-react";
import LeftRailDrawers from "@/components/LeftRailDrawers";
import SavedReportsLibraryList from "@/components/SavedReportsLibraryList";
import { NodeContextMatchResult } from "@/lib/contextMatcher";
import {
  formatRelativeFreshness,
  getLatestSourceTimestamp,
  KnowledgeSortMode,
  sortKnowledgeNodes,
} from "@/lib/knowledgeSort";
import { VERTICAL_LIST } from "@/lib/vectraDefaults";
import {
  CanonicalNodeItem,
  CollectorPacksStatus,
  SavedReportItem,
  UserIntegrationItem,
  VariantLens,
} from "@/types/vectra";

interface LeftRailSnapViewProps {
  nodes: CanonicalNodeItem[];
  totalNodeCount: number;
  nodeMatchMap: Record<string, NodeContextMatchResult>;
  selectedNode: CanonicalNodeItem | null;
  savedReports: SavedReportItem[];
  activeReportId: string | null;
  libraryMode: "topics" | "reports";
  activeVertical: string;
  variantLens: VariantLens;
  contextQuery: string;
  integrations: UserIntegrationItem[];
  collectorStatus: CollectorPacksStatus;
  collectorBusyPackId: string | null;
  onSetLibraryMode: (mode: "topics" | "reports") => void;
  onChangeContextQuery: (q: string) => void;
  onSelectNode: (id: string) => void;
  onSelectReport: (report: SavedReportItem) => void;
  onDeleteReport: (reportId: string) => void;
  onVerticalChange: (vert: string) => void;
  onSimulateInboundNewsletter: () => void;
  onRunPublicCollectors: () => void;
  onOpenCollectorModal: () => void;
  onRefreshIntegration: (provider: string) => void;
  onTriggerToast: (msg: string) => void;
  getLensSummary: (node: CanonicalNodeItem | null) => string;
}

const CONTEXT_PRESETS = [
  { label: "SR 11-7 / Audit", query: "SR 11-7" },
  { label: "KV-Cache Latency", query: "KV-cache" },
  { label: "Zero-Trust MCP", query: "MCP" },
  { label: "Subscriber Exclusive", query: "subscriber" },
];

export default function LeftRailSnapView({
  nodes,
  totalNodeCount,
  nodeMatchMap,
  selectedNode,
  savedReports,
  activeReportId,
  libraryMode,
  activeVertical,
  variantLens,
  contextQuery,
  integrations,
  collectorStatus,
  collectorBusyPackId,
  onSetLibraryMode,
  onChangeContextQuery,
  onSelectNode,
  onSelectReport,
  onDeleteReport,
  onVerticalChange,
  onSimulateInboundNewsletter,
  onRunPublicCollectors,
  onOpenCollectorModal,
  onRefreshIntegration,
  onTriggerToast,
  getLensSummary,
}: LeftRailSnapViewProps) {
  const [sortMode, setSortMode] = useState<KnowledgeSortMode>("ranked");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const sortedNodes = useMemo(() => sortKnowledgeNodes(nodes, sortMode), [nodes, sortMode]);
  const hasActiveFilter = activeVertical !== "All Verticals";

  return (
    <aside
      id="left-rail-snap-view"
      className="col-span-1 lg:col-span-3 border-b lg:border-b-0 lg:border-r border-slate-800/90 bg-[#0D131F] flex flex-col min-h-0 lg:overflow-hidden p-3 gap-3"
    >
      {/* 1. Calm Library Switcher (Topics | Saved Reports) + Search */}
      <div className="shrink-0 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center bg-[#090D14] p-0.5 rounded-md border border-slate-800">
            <button
              id="library-mode-topics-btn"
              type="button"
              onClick={() => onSetLibraryMode("topics")}
              className={`px-2 py-0.5 rounded text-[11px] font-medium transition ${
                libraryMode === "topics"
                  ? "bg-slate-800 text-slate-100 font-semibold"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Topics ({totalNodeCount})
            </button>
            <button
              id="library-mode-reports-btn"
              type="button"
              onClick={() => onSetLibraryMode("reports")}
              className={`px-2 py-0.5 rounded text-[11px] font-medium transition ${
                libraryMode === "reports"
                  ? "bg-sky-500/20 text-sky-200 font-semibold"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Reports ({savedReports.length})
            </button>
          </div>
          {libraryMode === "topics" ? (
            <div className="flex items-center bg-[#090D14] p-0.5 rounded-md border border-slate-800 shrink-0">
              <button
                id="sort-mode-ranked-btn"
                type="button"
                onClick={() => setSortMode("ranked")}
                className={`px-2 py-0.5 rounded text-[10.5px] font-medium transition ${
                  sortMode === "ranked"
                    ? "bg-sky-500/20 text-sky-200 font-semibold"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                Ranked
              </button>
              <button
                id="sort-mode-latest-btn"
                type="button"
                onClick={() => setSortMode("latest")}
                className={`px-2 py-0.5 rounded text-[10.5px] font-medium transition ${
                  sortMode === "latest"
                    ? "bg-emerald-500/20 text-emerald-200 font-semibold"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                Latest
              </button>
            </div>
          ) : (
            <span className="text-[11px] text-slate-400">{savedReports.length} saved</span>
          )}
        </div>

        <div className="flex items-center justify-between text-[10.5px] text-slate-500 px-0.5">
          <span>
            {libraryMode === "reports"
              ? "Select a report to view & export its specific output"
              : contextQuery.trim()
              ? `${sortedNodes.length} matching topics`
              : `${nodes.length} of ${totalNodeCount} topics`}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="relative flex items-center flex-1 min-w-0">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
            <input
              id="target-context-expression-input"
              type="text"
              value={contextQuery}
              onChange={(e) => onChangeContextQuery(e.target.value)}
              placeholder="Search topics or quotes..."
              className="w-full bg-[#090D14] border border-slate-700/90 focus:border-sky-400 rounded-md pl-8 pr-7 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none"
            />
            {contextQuery && (
              <button
                type="button"
                onClick={() => onChangeContextQuery("")}
                className="absolute right-2 text-slate-400 hover:text-slate-200"
                title="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <button
            id="toggle-library-filters-btn"
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            title="Filter by sector, presets, or sync sources"
            className={`px-2.5 py-1.5 rounded-md border text-xs font-medium flex items-center gap-1 shrink-0 transition ${
              filtersOpen || hasActiveFilter
                ? "bg-sky-500/15 border-sky-400/50 text-sky-200"
                : "bg-[#090D14] border-slate-800 text-slate-400 hover:text-slate-200"
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            {hasActiveFilter && <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />}
          </button>
        </div>

        {/* Progressive-Disclosure Filters & Sync Drawer */}
        {filtersOpen && (
          <div
            id="library-filters-drawer"
            className="bg-[#111927] border border-slate-800 rounded-lg p-2.5 space-y-2.5 max-h-[46vh] overflow-y-auto"
          >
            <div>
              <div className="text-[10px] font-medium text-slate-400 mb-1">Quick Topics</div>
              <div className="flex flex-wrap gap-1">
                {CONTEXT_PRESETS.map((preset) => {
                  const active = contextQuery.toLowerCase() === preset.query.toLowerCase();
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => onChangeContextQuery(active ? "" : preset.query)}
                      className={`px-2 py-0.5 rounded text-[10px] font-medium border transition ${
                        active
                          ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/50"
                          : "bg-[#090D14] text-slate-400 border-slate-800 hover:text-slate-200"
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-2 border-t border-slate-800/80">
              <div className="text-[10px] font-medium text-slate-400 mb-1">Industry Sector</div>
              <div className="flex flex-wrap gap-1">
                {VERTICAL_LIST.map((vert) => {
                  const isActive = activeVertical === vert;
                  const slugId = vert.toLowerCase().replace(/[^a-z0-9]+/g, "-");
                  const shortLabel =
                    vert === "All Verticals"
                      ? "All"
                      : vert === "Cross-Industry Horizontal"
                      ? "Cross-Sector"
                      : vert.split(" ")[0].replace(/\/.*/, "");
                  return (
                    <button
                      key={vert}
                      id={`vertical-filter-${slugId}`}
                      type="button"
                      title={vert}
                      onClick={() => onVerticalChange(vert)}
                      className={`px-2 py-0.5 rounded text-[10px] font-medium transition border ${
                        isActive
                          ? "bg-sky-500/20 text-sky-200 border-sky-400/60"
                          : "bg-[#090D14] text-slate-400 border-slate-800 hover:text-slate-200"
                      }`}
                    >
                      {shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
              <LeftRailDrawers
                nodes={nodes}
                selectedNode={selectedNode}
                integrations={integrations}
                collectorStatus={collectorStatus}
                collectorBusyPackId={collectorBusyPackId}
                onSelectNode={onSelectNode}
                onSimulateInboundNewsletter={onSimulateInboundNewsletter}
                onRunPublicCollectors={onRunPublicCollectors}
                onOpenCollectorModal={onOpenCollectorModal}
                onRefreshIntegration={onRefreshIntegration}
                onTriggerToast={onTriggerToast}
              />
            </div>
          </div>
        )}
      </div>

      {/* 2. Clean, Uncluttered Topic or Saved Reports Feed */}
      <div
        id="left-library-scroll-list"
        data-lens={variantLens}
        className="flex-1 min-h-[260px] max-h-[460px] lg:min-h-0 lg:max-h-none overflow-y-auto overscroll-contain space-y-2 pr-1"
      >
        {libraryMode === "reports" ? (
          <SavedReportsLibraryList
            reports={savedReports}
            activeReportId={activeReportId}
            searchQuery={contextQuery}
            onSelectReport={onSelectReport}
            onDeleteReport={onDeleteReport}
          />
        ) : sortedNodes.length === 0 ? (
          <div className="p-3 rounded-lg bg-[#090D14] border border-slate-800 text-xs text-slate-400">
            No topics match “{contextQuery}” in {activeVertical}.
          </div>
        ) : (
          sortedNodes.map((node) => {
            const isSel = selectedNode?.id === node.id;
            const match = nodeMatchMap[node.id];
            const showQueryMatch = contextQuery.trim().length > 0 && match?.primarySnippet;
            const freshness = formatRelativeFreshness(getLatestSourceTimestamp(node));
            return (
              <button
                key={node.id}
                id={`snap-node-card-${node.slug}`}
                type="button"
                onClick={() => onSelectNode(node.id)}
                className={`w-full text-left p-3 rounded-lg border transition space-y-1.5 ${
                  isSel
                    ? "bg-sky-950/35 border-sky-400/70"
                    : "bg-[#090D14]/80 border-slate-800/80 hover:border-slate-700 hover:bg-[#101722]"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-[13px] font-semibold text-slate-100 leading-snug">
                    {node.title}
                  </span>
                  <span
                    className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-800/90 text-sky-300 shrink-0"
                    title="Composite Signal Score"
                  >
                    {Math.round(node.composite_score)}
                  </span>
                </div>

                <p className="text-[11.5px] text-slate-400 line-clamp-2 leading-relaxed">
                  {showQueryMatch ? (
                    <>
                      <strong className="text-emerald-400 mr-1">{match.primarySnippet!.facet}:</strong>
                      {match.primarySnippet!.excerpt}
                    </>
                  ) : (
                    getLensSummary(node)
                  )}
                </p>

                <div className="flex items-center justify-between gap-2 pt-0.5 text-[10.5px] text-slate-500">
                  <span className="truncate">{node.industry_verticals[0] || "Enterprise AI"}</span>
                  {freshness && (
                    <span className="inline-flex items-center gap-1 font-mono shrink-0">
                      <Clock className="w-2.5 h-2.5" />
                      <span>{freshness}</span>
                    </span>
                  )}
                </div>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}
