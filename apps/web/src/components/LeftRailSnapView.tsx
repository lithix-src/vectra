"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Filter, Search, X } from "lucide-react";
import LeftRailFiltersDrawer from "@/components/LeftRailFiltersDrawer";
import SavedReportsLibraryList from "@/components/SavedReportsLibraryList";
import TopicLibraryCard from "@/components/TopicLibraryCard";
import { NodeContextMatchResult } from "@/lib/contextMatcher";
import { KnowledgeSortMode, sortKnowledgeNodes } from "@/lib/knowledgeSort";
import {
  evaluateModelContextFit,
  ModelPresetId,
  resolveSelectedModels,
} from "@/lib/modelEcosystem";
import {
  CanonicalNodeItem,
  CollectorPacksStatus,
  ModelEcosystemResponse,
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
  widthPx: number;
  showOpenArticleAction: boolean;
  activeVertical: string;
  variantLens: VariantLens;
  contextQuery: string;
  modelEcosystem: ModelEcosystemResponse | null;
  activeModelContext: string[];
  activeModelPreset: ModelPresetId | "custom";
  modelContextLabel: string;
  modelRefreshing: boolean;
  integrations: UserIntegrationItem[];
  collectorStatus: CollectorPacksStatus | null;
  collectorBusyPackId: string | null;
  onSetLibraryMode: (mode: "topics" | "reports") => void;
  onChangeContextQuery: (q: string) => void;
  onSelectModelPreset: (preset: ModelPresetId) => void;
  onToggleModelId: (modelId: string) => void;
  onRefreshModelEcosystem: () => void;
  onSelectNode: (id: string) => void;
  onOpenArticle: () => void;
  onSelectReport: (report: SavedReportItem) => void;
  onDeleteReport: (reportId: string) => void;
  onVerticalChange: (vert: string) => void;
  onRunPublicCollectors: () => void;
  onOpenCollectorModal: () => void;
  onRefreshIntegration: (provider: string) => void;
  onTriggerToast: (msg: string) => void;
  getLensSummary: (node: CanonicalNodeItem | null) => string;
}

export default function LeftRailSnapView({
  nodes,
  totalNodeCount,
  nodeMatchMap,
  selectedNode,
  savedReports,
  activeReportId,
  libraryMode,
  widthPx,
  showOpenArticleAction,
  activeVertical,
  variantLens,
  contextQuery,
  modelEcosystem,
  activeModelContext,
  activeModelPreset,
  modelContextLabel,
  modelRefreshing,
  integrations,
  collectorStatus,
  collectorBusyPackId,
  onSetLibraryMode,
  onChangeContextQuery,
  onSelectModelPreset,
  onToggleModelId,
  onRefreshModelEcosystem,
  onSelectNode,
  onOpenArticle,
  onSelectReport,
  onDeleteReport,
  onVerticalChange,
  onRunPublicCollectors,
  onOpenCollectorModal,
  onRefreshIntegration,
  onTriggerToast,
  getLensSummary,
}: LeftRailSnapViewProps) {
  const [sortMode, setSortMode] = useState<KnowledgeSortMode>("ranked");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const listRef = useRef<HTMLDivElement | null>(null);
  const sortedNodes = useMemo(() => sortKnowledgeNodes(nodes, sortMode), [nodes, sortMode]);
  const selectedModels = useMemo(
    () => resolveSelectedModels(activeModelContext, modelEcosystem?.all_models || []),
    [activeModelContext, modelEcosystem]
  );
  const hasActiveFilter = activeVertical !== "All Verticals" || activeModelContext.length > 0;

  useEffect(() => {
    if (libraryMode !== "topics" || !selectedNode?.id || !listRef.current) return;
    const container = listRef.current;
    const card = document.getElementById(`snap-node-card-${selectedNode.id}`);
    if (!card || !container.contains(card)) return;
    const cRect = container.getBoundingClientRect();
    const cardRect = card.getBoundingClientRect();
    if (cardRect.top < cRect.top || cardRect.bottom > cRect.bottom) {
      const targetTop = container.scrollTop + (cardRect.top - cRect.top) - 8;
      container.scrollTo({ top: Math.max(0, targetTop), behavior: "smooth" });
    }
  }, [selectedNode?.id, libraryMode]);

  return (
    <aside
      id="left-rail-snap-view"
      style={{ "--left-rail-w": `${widthPx}px` } as React.CSSProperties}
      className="w-full lg:w-[var(--left-rail-w)] lg:shrink-0 border-b lg:border-b-0 lg:border-r border-slate-800/90 bg-[#0D131F] flex flex-col min-h-0 lg:overflow-hidden p-3 gap-3"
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
          {activeModelContext.length > 0 && (
            <button
              type="button"
              onClick={() => onSelectModelPreset("all")}
              title="Click to clear active Model Context filter"
              className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/35 hover:bg-emerald-500/25 truncate max-w-[140px]"
            >
              {modelContextLabel} ×
            </button>
          )}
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
          <LeftRailFiltersDrawer
            nodes={nodes}
            selectedNode={selectedNode}
            activeVertical={activeVertical}
            contextQuery={contextQuery}
            modelEcosystem={modelEcosystem}
            activeModelContext={activeModelContext}
            activeModelPreset={activeModelPreset}
            modelRefreshing={modelRefreshing}
            integrations={integrations}
            collectorStatus={collectorStatus}
            collectorBusyPackId={collectorBusyPackId}
            onChangeContextQuery={onChangeContextQuery}
            onSelectModelPreset={onSelectModelPreset}
            onToggleModelId={onToggleModelId}
            onRefreshModelEcosystem={onRefreshModelEcosystem}
            onSelectNode={onSelectNode}
            onVerticalChange={onVerticalChange}
            onRunPublicCollectors={onRunPublicCollectors}
            onOpenCollectorModal={onOpenCollectorModal}
            onRefreshIntegration={onRefreshIntegration}
            onTriggerToast={onTriggerToast}
          />
        )}
      </div>

      {/* 2. Clean, Uncluttered Topic or Saved Reports Feed */}
      <div
        ref={listRef}
        id="left-library-scroll-list"
        data-lens={variantLens}
        className="flex-1 min-h-[160px] max-h-[210px] lg:min-h-0 lg:max-h-none overflow-y-auto overscroll-contain space-y-2 pr-1"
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
          sortedNodes.map((node) => (
            <TopicLibraryCard
              key={node.id}
              node={node}
              isSelected={selectedNode?.id === node.id}
              match={nodeMatchMap[node.id]}
              contextQuery={contextQuery}
              showOpenArticleAction={showOpenArticleAction}
              matchedModelLabels={
                selectedModels.length > 0
                  ? evaluateModelContextFit(node, selectedModels).matchedLabels
                  : []
              }
              summaryText={getLensSummary(node)}
              onSelect={() => onSelectNode(node.id)}
              onOpenArticle={onOpenArticle}
            />
          ))
        )}
      </div>
    </aside>
  );
}
