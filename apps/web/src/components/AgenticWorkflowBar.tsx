"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  CalendarCheck,
  ChevronUp,
  Cpu,
  Layers,
  Plus,
  Scale,
  Sparkles,
  X,
} from "lucide-react";
import ModelContextSelector from "@/components/ModelContextSelector";
import { ModelPresetId } from "@/lib/modelEcosystem";
import { CanonicalNodeItem, ModelEcosystemResponse } from "@/types/vectra";

interface AgentPromptPreset {
  id: string;
  label: string;
  prompt: string;
  icon: "brief" | "compare" | "roadmap";
}

const QUICK_PROMPTS: AgentPromptPreset[] = [
  {
    id: "synthesize",
    label: "Executive Brief",
    icon: "brief",
    prompt:
      "Synthesize the latest verified 2026 ROI benchmarks, production architecture takeaways, and strategic priorities across the scoped topics.",
  },
  {
    id: "compare",
    label: "Compare Claims",
    icon: "compare",
    prompt:
      "Compare vendor marketing claims against builder engineering reality and audited production proof across these topics.",
  },
  {
    id: "roadmap",
    label: "90-Day Plan",
    icon: "roadmap",
    prompt:
      "Build a concrete 90-day enterprise execution roadmap with clear Days 1-30, Days 31-60, and Days 61-90 milestones grounded in these topics.",
  },
];

interface AgenticWorkflowBarProps {
  scopedNodes: CanonicalNodeItem[];
  selectedNode: CanonicalNodeItem | null;
  lassoNodeIds: string[];
  copilotQuestion: string;
  copilotLoading: boolean;
  modelEcosystem: ModelEcosystemResponse | null;
  activeModelContext: string[];
  activeModelPreset: ModelPresetId | "custom";
  modelContextLabel: string;
  modelRefreshing: boolean;
  onSelectModelPreset: (preset: ModelPresetId) => void;
  onToggleModelId: (modelId: string) => void;
  onRefreshModelEcosystem: () => void;
  onSetCopilotQuestion: (q: string) => void;
  onRunAgentQuery: (questionOverride?: string) => void;
  onToggleLassoNode: (id: string) => void;
  onQuickLassoSubgraph: () => void;
  onSelectNode: (id: string) => void;
}

export default function AgenticWorkflowBar({
  scopedNodes,
  selectedNode,
  lassoNodeIds,
  copilotQuestion,
  copilotLoading,
  modelEcosystem,
  activeModelContext,
  activeModelPreset,
  modelContextLabel,
  modelRefreshing,
  onSelectModelPreset,
  onToggleModelId,
  onRefreshModelEcosystem,
  onSetCopilotQuestion,
  onRunAgentQuery,
  onToggleLassoNode,
  onQuickLassoSubgraph,
  onSelectNode,
}: AgenticWorkflowBarProps) {
  const [scopeOpen, setScopeOpen] = useState(false);
  const [modelOpen, setModelOpen] = useState(false);
  const scopeRef = useRef<HTMLDivElement>(null);
  const modelRef = useRef<HTMLDivElement>(null);

  const selectedInScope = selectedNode
    ? scopedNodes.some((n) => n.id === selectedNode.id)
    : true;

  useEffect(() => {
    if (!scopeOpen && !modelOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (scopeRef.current && !scopeRef.current.contains(e.target as Node)) setScopeOpen(false);
      if (modelRef.current && !modelRef.current.contains(e.target as Node)) setModelOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, [scopeOpen, modelOpen]);

  const renderPresetIcon = (kind: AgentPromptPreset["icon"]) => {
    if (kind === "compare") return <Scale className="w-3 h-3 text-sky-400" />;
    if (kind === "roadmap") return <CalendarCheck className="w-3 h-3 text-amber-400" />;
    return <Sparkles className="w-3 h-3 text-emerald-400" />;
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!copilotLoading && copilotQuestion.trim()) {
        onRunAgentQuery();
      }
    }
  };

  return (
    <section
      id="agentic-workflow-dock"
      aria-label="Agent Knowledge Composer"
      className="sticky bottom-0 z-30 shrink-0 border-t border-slate-800/90 bg-[#0B101A]/95 backdrop-blur-md px-4 py-2.5 shadow-[0_-8px_28px_rgba(0,0,0,0.4)]"
    >
      <div className="max-w-4xl mx-auto flex flex-col gap-2">
        {/* Sleek Single-Row Prompt Composer */}
        <div className="flex items-center gap-2 bg-[#111927] border border-slate-700/90 focus-within:border-sky-400/80 rounded-xl px-2.5 py-1.5 transition shadow-inner">
          {/* Compact Scope Popover Pill */}
          <div ref={scopeRef} className="relative shrink-0">
            <button
              id="agent-context-scope-btn"
              type="button"
              onClick={() => setScopeOpen((v) => !v)}
              className="px-2.5 py-1 rounded-lg bg-[#090D14] hover:bg-slate-800 border border-slate-800 text-[11px] font-medium text-slate-300 flex items-center gap-1.5 transition"
              title="Choose which knowledge topics ground the Agent"
            >
              <Layers className="w-3 h-3 text-sky-400" />
              <span>{scopedNodes.length} topics</span>
              <ChevronUp
                className={`w-3 h-3 text-slate-500 transition ${scopeOpen ? "rotate-180" : ""}`}
              />
            </button>

            {scopeOpen && (
              <div className="absolute bottom-full left-0 mb-2 w-72 rounded-lg bg-[#101722] border border-slate-700/90 shadow-2xl p-2.5 z-50 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-200">
                    Grounded Topics ({scopedNodes.length})
                  </span>
                  <button
                    id="copilot-select-all-visible-btn"
                    type="button"
                    onClick={() => {
                      onQuickLassoSubgraph();
                      setScopeOpen(false);
                    }}
                    className="text-[10.5px] text-sky-400 hover:text-sky-300 font-medium"
                  >
                    Use Top 4
                  </button>
                </div>

                <div className="space-y-1 max-h-44 overflow-y-auto">
                  {scopedNodes.map((n) => (
                    <div
                      key={n.id}
                      className="flex items-center justify-between gap-2 px-2 py-1 rounded bg-[#090D14] border border-slate-800 text-[11px]"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectNode(n.id);
                          setScopeOpen(false);
                        }}
                        className="truncate text-left text-slate-200 hover:text-sky-300"
                      >
                        {n.title}
                      </button>
                      {lassoNodeIds.length > 1 && (
                        <button
                          type="button"
                          onClick={() => onToggleLassoNode(n.id)}
                          className="text-slate-500 hover:text-rose-300 shrink-0"
                          title="Remove from scope"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {selectedNode && !selectedInScope && (
                  <button
                    type="button"
                    onClick={() => onToggleLassoNode(selectedNode.id)}
                    className="w-full py-1.5 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 text-[11px] font-medium flex items-center justify-center gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add “{selectedNode.title.slice(0, 26)}…”</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Compact Model Ecosystem Context Popover Pill */}
          <div ref={modelRef} className="relative shrink-0">
            <button
              id="agent-model-context-btn"
              type="button"
              onClick={() => {
                setModelOpen((v) => !v);
                setScopeOpen(false);
              }}
              className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium flex items-center gap-1.5 transition ${
                activeModelContext.length > 0
                  ? activeModelPreset === "oss_top3"
                    ? "bg-emerald-500/15 border-emerald-500/45 text-emerald-200"
                    : "bg-amber-500/15 border-amber-500/45 text-amber-200"
                  : "bg-[#090D14] hover:bg-slate-800 border-slate-800 text-slate-300"
              }`}
              title="Contextualize against Popular Business Models or Top 3 OSS Models"
            >
              <Cpu className="w-3 h-3 shrink-0" />
              <span className="max-w-[125px] truncate">{modelContextLabel}</span>
              <ChevronUp
                className={`w-3 h-3 text-slate-500 transition ${modelOpen ? "rotate-180" : ""}`}
              />
            </button>

            {modelOpen && (
              <div className="absolute bottom-full left-0 mb-2 w-80 rounded-lg bg-[#101722] border border-slate-700/90 shadow-2xl p-3 z-50">
                <ModelContextSelector
                  compact
                  ecosystem={modelEcosystem}
                  activeModelIds={activeModelContext}
                  activePreset={activeModelPreset}
                  refreshing={modelRefreshing}
                  onSelectPreset={onSelectModelPreset}
                  onToggleModel={onToggleModelId}
                  onRefresh={onRefreshModelEcosystem}
                />
              </div>
            )}
          </div>

          <textarea
            id="copilot-question-input"
            rows={1}
            value={copilotQuestion}
            onChange={(e) => onSetCopilotQuestion(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask VECTRA to synthesize evidence, compare claims, or build a plan..."
            className="flex-1 min-w-0 bg-transparent text-[13px] text-slate-100 placeholder:text-slate-500 focus:outline-none resize-none leading-relaxed max-h-24 py-1"
          />

          <button
            id="run-subgraph-copilot-btn"
            type="button"
            disabled={copilotLoading || !copilotQuestion.trim()}
            onClick={() => onRunAgentQuery()}
            className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 text-slate-950 font-semibold text-xs flex items-center gap-1.5 shrink-0 transition"
          >
            <span>{copilotLoading ? "Thinking..." : "Ask"}</span>
            <ArrowUp className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* 3 Quiet 1-Click Workflow Starters */}
        <div className="flex flex-wrap items-center justify-center gap-1.5 text-[11px]">
          {QUICK_PROMPTS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              disabled={copilotLoading}
              onClick={() => {
                onSetCopilotQuestion(preset.prompt);
                onRunAgentQuery(preset.prompt);
              }}
              className="px-2.5 py-0.5 rounded-full bg-transparent hover:bg-slate-800/80 border border-slate-800 hover:border-slate-700 text-slate-400 hover:text-slate-200 font-medium flex items-center gap-1.5 transition disabled:opacity-50"
            >
              {renderPresetIcon(preset.icon)}
              <span>{preset.label}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
