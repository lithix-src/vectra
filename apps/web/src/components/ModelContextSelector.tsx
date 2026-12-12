"use client";

import React from "react";
import { Building2, Cpu, RefreshCw, ShieldCheck } from "lucide-react";
import { ModelPresetId, shortModelLabel } from "@/lib/modelEcosystem";
import { ModelEcosystemResponse } from "@/types/vectra";

interface ModelContextSelectorProps {
  ecosystem: ModelEcosystemResponse | null;
  activeModelIds: string[];
  activePreset: ModelPresetId | "custom";
  refreshing: boolean;
  onSelectPreset: (preset: ModelPresetId) => void;
  onToggleModel: (modelId: string) => void;
  onRefresh: () => void;
  compact?: boolean;
}

export default function ModelContextSelector({
  ecosystem,
  activeModelIds,
  activePreset,
  refreshing,
  onSelectPreset,
  onToggleModel,
  onRefresh,
  compact = false,
}: ModelContextSelectorProps) {
  const businessModels = ecosystem?.business_models || [];
  const ossModels = ecosystem?.oss_top3_models || [];

  const presets: { id: ModelPresetId; label: string }[] = [
    { id: "all", label: "All Models" },
    { id: "business_popular", label: "Popular Business" },
    { id: "oss_top3", label: "Top 3 OSS" },
  ];

  return (
    <div id={compact ? "composer-model-context-selector" : "model-context-selector"} className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 flex items-center gap-1">
          <Cpu className="w-3 h-3 text-sky-400" /> Model Ecosystem Context
        </span>
        <button
          type="button"
          disabled={refreshing}
          onClick={onRefresh}
          title="Refresh public Business & Top 3 OSS release feeds (no API keys needed)"
          className="text-[10px] text-slate-400 hover:text-sky-300 flex items-center gap-1 disabled:opacity-50 transition"
        >
          <RefreshCw className={`w-2.5 h-2.5 ${refreshing ? "animate-spin" : ""}`} />
          <span>{refreshing ? "Syncing" : "Refresh"}</span>
        </button>
      </div>

      {/* Quick Ecosystem Presets */}
      <div className="flex flex-wrap gap-1">
        {presets.map((p) => {
          const isActive = activePreset === p.id;
          return (
            <button
              key={p.id}
              id={`${compact ? "composer-" : ""}model-preset-${p.id}`}
              type="button"
              onClick={() => onSelectPreset(p.id)}
              className={`px-2 py-0.5 rounded text-[10.5px] font-medium border transition ${
                isActive
                  ? p.id === "oss_top3"
                    ? "bg-emerald-500/20 text-emerald-200 border-emerald-400/60"
                    : p.id === "business_popular"
                    ? "bg-amber-500/20 text-amber-200 border-amber-400/60"
                    : "bg-sky-500/20 text-sky-200 border-sky-400/60"
                  : "bg-[#090D14] text-slate-400 border-slate-800 hover:text-slate-200"
              }`}
            >
              {p.label}
            </button>
          );
        })}
      </div>

      {/* Popular Business Models */}
      {businessModels.length > 0 && (
        <div className="space-y-1">
          <div className="text-[10px] text-amber-300/90 font-medium flex items-center gap-1">
            <Building2 className="w-3 h-3" /> Popular in Business
          </div>
          <div className="flex flex-wrap gap-1">
            {businessModels.map((m) => {
              const selected = activeModelIds.includes(m.id);
              return (
                <button
                  key={m.id}
                  id={`${compact ? "composer-" : ""}model-chip-${m.id}`}
                  type="button"
                  title={`${m.name} — ${m.enterprise_strengths}`}
                  onClick={() => onToggleModel(m.id)}
                  className={`px-2 py-0.5 rounded text-[10px] border transition ${
                    selected
                      ? "bg-amber-500/20 text-amber-200 border-amber-400/60 font-medium"
                      : "bg-[#090D14] text-slate-400 border-slate-800 hover:text-slate-200"
                  }`}
                >
                  {shortModelLabel(m)}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Top 3 OSS Models */}
      {ossModels.length > 0 && (
        <div className="space-y-1">
          <div className="text-[10px] text-emerald-300/90 font-medium flex items-center gap-1">
            <ShieldCheck className="w-3 h-3" /> Top 3 OSS (Self-Hostable)
          </div>
          <div className="flex flex-wrap gap-1">
            {ossModels.map((m) => {
              const selected = activeModelIds.includes(m.id);
              return (
                <button
                  key={m.id}
                  id={`${compact ? "composer-" : ""}model-chip-${m.id}`}
                  type="button"
                  title={`${m.name} (${m.license}) — ${m.enterprise_strengths}`}
                  onClick={() => onToggleModel(m.id)}
                  className={`px-2 py-0.5 rounded text-[10px] border transition ${
                    selected
                      ? "bg-emerald-500/20 text-emerald-200 border-emerald-400/60 font-medium"
                      : "bg-[#090D14] text-slate-400 border-slate-800 hover:text-slate-200"
                  }`}
                >
                  {shortModelLabel(m)} ·{" "}
                  {m.license.toLowerCase().includes("community")
                    ? "Community"
                    : m.license.split(" ")[0]}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <p className="text-[10px] text-slate-500 leading-snug">
        Contextualizes topics, briefs &amp; exports. Local OSS runtime stays 100% sovereign.
      </p>
    </div>
  );
}
