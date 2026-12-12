"use client";

import React from "react";
import LeftRailDrawers from "@/components/LeftRailDrawers";
import ModelContextSelector from "@/components/ModelContextSelector";
import { ModelPresetId } from "@/lib/modelEcosystem";
import { VERTICAL_LIST } from "@/lib/vectraDefaults";
import {
  CanonicalNodeItem,
  CollectorPacksStatus,
  ModelEcosystemResponse,
  UserIntegrationItem,
} from "@/types/vectra";

const CONTEXT_PRESETS = [
  { label: "SR 11-7 / Audit", query: "SR 11-7" },
  { label: "KV-Cache Latency", query: "KV-cache" },
  { label: "Zero-Trust MCP", query: "MCP" },
  { label: "Subscriber Exclusive", query: "subscriber" },
];

interface LeftRailFiltersDrawerProps {
  nodes: CanonicalNodeItem[];
  selectedNode: CanonicalNodeItem | null;
  activeVertical: string;
  contextQuery: string;
  modelEcosystem: ModelEcosystemResponse | null;
  activeModelContext: string[];
  activeModelPreset: ModelPresetId | "custom";
  modelRefreshing: boolean;
  integrations: UserIntegrationItem[];
  collectorStatus: CollectorPacksStatus | null;
  collectorBusyPackId: string | null;
  onChangeContextQuery: (q: string) => void;
  onSelectModelPreset: (preset: ModelPresetId) => void;
  onToggleModelId: (modelId: string) => void;
  onRefreshModelEcosystem: () => void;
  onSelectNode: (id: string) => void;
  onVerticalChange: (vert: string) => void;
  onRunPublicCollectors: () => void;
  onOpenCollectorModal: () => void;
  onRefreshIntegration: (provider: string) => void;
  onTriggerToast: (msg: string) => void;
}

export default function LeftRailFiltersDrawer({
  nodes,
  selectedNode,
  activeVertical,
  contextQuery,
  modelEcosystem,
  activeModelContext,
  activeModelPreset,
  modelRefreshing,
  integrations,
  collectorStatus,
  collectorBusyPackId,
  onChangeContextQuery,
  onSelectModelPreset,
  onToggleModelId,
  onRefreshModelEcosystem,
  onSelectNode,
  onVerticalChange,
  onRunPublicCollectors,
  onOpenCollectorModal,
  onRefreshIntegration,
  onTriggerToast,
}: LeftRailFiltersDrawerProps) {
  return (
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
        <ModelContextSelector
          ecosystem={modelEcosystem}
          activeModelIds={activeModelContext}
          activePreset={activeModelPreset}
          refreshing={modelRefreshing}
          onSelectPreset={onSelectModelPreset}
          onToggleModel={onToggleModelId}
          onRefresh={onRefreshModelEcosystem}
        />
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
          onRunPublicCollectors={onRunPublicCollectors}
          onOpenCollectorModal={onOpenCollectorModal}
          onRefreshIntegration={onRefreshIntegration}
          onTriggerToast={onTriggerToast}
        />
      </div>
    </div>
  );
}
