"use client";

import React from "react";
import {
  ArrowUp,
  BookOpen,
  CalendarCheck,
  Layers,
  Plus,
  PlusCircle,
  Scale,
  ShieldAlert,
  Sparkles,
  X,
} from "lucide-react";
import { LENS_HUMAN_LABEL } from "@/lib/copilotFormatting";
import { CanonicalNodeItem, LocalLLMStatus, VariantLens } from "@/types/vectra";

export interface AgenticWorkflowPreset {
  id: string;
  label: string;
  prompt: string;
  icon: "brief" | "compare" | "risk" | "roadmap";
}

const WORKFLOW_PRESETS: AgenticWorkflowPreset[] = [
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
    id: "risk",
    label: "Governance & Risk",
    icon: "risk",
    prompt:
      "Identify EU AI Act (Aug 2026), NIST AI 600-1, OCC SR 11-7, and MCP security failure modes across these topics and how to mitigate them.",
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
  variantLens: VariantLens;
  llmStatus: LocalLLMStatus;
  copilotQuestion: string;
  copilotLoading: boolean;
  onSetCopilotQuestion: (q: string) => void;
  onRunAgentQuery: (questionOverride?: string) => void;
  onToggleLassoNode: (id: string) => void;
  onQuickLassoSubgraph: () => void;
  onSelectNode: (id: string) => void;
  onOpenIngestModal: () => void;
  onOpenLLMModal: () => void;
}

export default function AgenticWorkflowBar({
  scopedNodes,
  selectedNode,
  lassoNodeIds,
  variantLens,
  llmStatus,
  copilotQuestion,
  copilotLoading,
  onSetCopilotQuestion,
  onRunAgentQuery,
  onToggleLassoNode,
  onQuickLassoSubgraph,
  onSelectNode,
  onOpenIngestModal,
  onOpenLLMModal,
}: AgenticWorkflowBarProps) {
  const selectedInScope = selectedNode
    ? scopedNodes.some((n) => n.id === selectedNode.id)
    : true;

  const renderPresetIcon = (kind: AgenticWorkflowPreset["icon"]) => {
    if (kind === "compare") return <Scale className="w-3 h-3 text-sky-400" />;
    if (kind === "risk") return <ShieldAlert className="w-3 h-3 text-rose-400" />;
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
      aria-label="Agentic Knowledge Workflow"
      className="sticky bottom-0 z-30 shrink-0 border-t border-slate-800/90 bg-[#0B101A]/95 backdrop-blur-md px-4 py-2.5 shadow-[0_-8px_30px_rgba(0,0,0,0.45)]"
    >
      <div className="max-w-[1680px] mx-auto flex flex-col gap-2">
        {/* Top Row: Structured Agentic Workflows + Active Knowledge Context */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5 mr-1">
              <BookOpen className="w-3.5 h-3.5 text-emerald-400" />
              <span>Agent Workflows:</span>
            </span>
            {WORKFLOW_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                disabled={copilotLoading}
                onClick={() => {
                  onSetCopilotQuestion(preset.prompt);
                  onRunAgentQuery(preset.prompt);
                }}
                className="px-2.5 py-1 rounded-full bg-[#111927] hover:bg-slate-800 border border-slate-700/80 hover:border-slate-600 text-slate-200 font-medium flex items-center gap-1.5 transition disabled:opacity-50"
              >
                {renderPresetIcon(preset.icon)}
                <span>{preset.label}</span>
              </button>
            ))}
            <button
              type="button"
              onClick={onOpenIngestModal}
              className="px-2.5 py-1 rounded-full bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/35 text-sky-300 font-medium flex items-center gap-1 transition"
            >
              <PlusCircle className="w-3 h-3" />
              <span>Add Knowledge</span>
            </button>
          </div>

          {/* Grounded Context Scope Indicator */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-slate-400 flex items-center gap-1">
              <Layers className="w-3 h-3 text-sky-400" />
              <span>Context ({scopedNodes.length}):</span>
            </span>
            {scopedNodes.slice(0, 3).map((n) => (
              <span
                key={n.id}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-800/80 border border-slate-700/80 text-slate-200 text-[10.5px] max-w-[175px]"
              >
                <button
                  type="button"
                  onClick={() => onSelectNode(n.id)}
                  className="truncate hover:text-sky-300"
                  title={n.title}
                >
                  {n.title}
                </button>
                {lassoNodeIds.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onToggleLassoNode(n.id)}
                    className="text-slate-400 hover:text-rose-300 shrink-0"
                    title="Remove topic from agent context"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                )}
              </span>
            ))}
            {scopedNodes.length > 3 && (
              <span className="text-[10.5px] text-slate-400 font-mono">
                +{scopedNodes.length - 3} more
              </span>
            )}
            {selectedNode && !selectedInScope && (
              <button
                type="button"
                onClick={() => onToggleLassoNode(selectedNode.id)}
                className="px-2 py-0.5 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 text-[10.5px] font-medium flex items-center gap-0.5"
              >
                <Plus className="w-2.5 h-2.5" />
                <span>Add Focused</span>
              </button>
            )}
            <button
              id="copilot-select-all-visible-btn"
              type="button"
              onClick={onQuickLassoSubgraph}
              className="text-[10.5px] text-sky-400 hover:text-sky-300 font-medium px-1"
              title="Scope agent context to top 4 visible knowledge topics"
            >
              Top 4
            </button>
          </div>
        </div>

        {/* Bottom Row: Clean Structured Prompt Input Bar */}
        <div className="flex items-end gap-2 bg-[#111927] border border-slate-700/90 focus-within:border-sky-400/80 rounded-xl px-3 py-2 transition shadow-inner">
          <div className="flex-1 min-w-0">
            <textarea
              id="copilot-question-input"
              rows={1}
              value={copilotQuestion}
              onChange={(e) => onSetCopilotQuestion(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask the knowledge agent to synthesize evidence, compare claims, or draft an advisory brief (Enter to run)..."
              className="w-full bg-transparent text-[13px] text-slate-100 placeholder:text-slate-500 focus:outline-none resize-none leading-relaxed max-h-24"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0 pb-0.5">
            <button
              type="button"
              onClick={onOpenLLMModal}
              className="hidden sm:inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-[#090D14] hover:bg-slate-800 border border-slate-800 text-[10.5px] text-slate-400 hover:text-slate-200 transition"
              title={`Active Lens: ${LENS_HUMAN_LABEL[variantLens]} • Local Model: ${llmStatus.model}`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  llmStatus.daemon_online ? "bg-emerald-400" : "bg-amber-400"
                }`}
              />
              <span>{LENS_HUMAN_LABEL[variantLens]}</span>
            </button>

            <button
              id="run-subgraph-copilot-btn"
              type="button"
              disabled={copilotLoading || !copilotQuestion.trim()}
              onClick={() => onRunAgentQuery()}
              className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-xs flex items-center gap-1.5 transition"
            >
              <span>{copilotLoading ? "Synthesizing..." : "Ask Agent"}</span>
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
