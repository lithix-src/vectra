"use client";

import React, { useState } from "react";
import { Bot, History, X } from "lucide-react";
import BriefHistoryList from "@/components/BriefHistoryList";
import CopilotBriefPanel from "@/components/CopilotBriefPanel";
import {
  CanonicalNodeItem,
  CopilotStructuredResponse,
  SavedBriefItem,
  VariantLens,
} from "@/types/vectra";

interface RightRailInspectorProps {
  open: boolean;
  nodes: CanonicalNodeItem[];
  lassoNodeIds: string[];
  variantLens: VariantLens;
  lastQuestion: string;
  copilotLoading: boolean;
  copilotResponse: CopilotStructuredResponse | null;
  reportSaving: boolean;
  briefHistory: SavedBriefItem[];
  activeBriefId: string | null;
  pptxDownloading: boolean;
  briefDownloading: boolean;
  onClose: () => void;
  onSelectNode: (id: string) => void;
  onSaveAsReport: (title: string) => Promise<void>;
  onSelectSavedBrief: (item: SavedBriefItem) => void;
  onDeleteSavedBrief: (briefId: string) => void;
  onRunPresetQuestion: (prompt: string) => void;
  onDownloadPptx: () => void;
  onDownloadBriefMarkdown: () => void;
}

export default function RightRailInspector({
  open,
  nodes,
  lassoNodeIds,
  variantLens,
  lastQuestion,
  copilotLoading,
  copilotResponse,
  reportSaving,
  briefHistory,
  activeBriefId,
  pptxDownloading,
  briefDownloading,
  onClose,
  onSelectNode,
  onSaveAsReport,
  onSelectSavedBrief,
  onDeleteSavedBrief,
  onRunPresetQuestion,
  onDownloadPptx,
  onDownloadBriefMarkdown,
}: RightRailInspectorProps) {
  const [historyOpen, setHistoryOpen] = useState(false);

  if (!open) return null;

  const scopedNodes =
    lassoNodeIds.length > 0 ? nodes.filter((n) => lassoNodeIds.includes(n.id)) : nodes.slice(0, 4);

  return (
    <aside
      id="right-rail-inspector"
      aria-label="Agent Brief Drawer"
      className="w-full lg:w-[380px] xl:w-[420px] lg:shrink-0 border-t lg:border-t-0 lg:border-l border-slate-800/90 bg-[#0D131F] flex flex-col min-h-0 lg:overflow-hidden"
    >
      <div className="min-h-11 py-1.5 shrink-0 border-b border-slate-800/80 bg-[#0C121D] px-3.5 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
          <Bot className="w-3.5 h-3.5 text-emerald-400" />
          <span>Agent Brief</span>
        </span>
        <div className="flex items-center gap-1.5">
          <button
            id="toggle-brief-history-btn"
            type="button"
            onClick={() => setHistoryOpen((v) => !v)}
            className={`px-2 py-1 rounded-md border text-[11px] font-medium flex items-center gap-1 transition ${
              historyOpen
                ? "bg-sky-500/15 border-sky-400/50 text-sky-200"
                : "bg-[#090D14] border-slate-800 text-slate-400 hover:text-slate-200"
            }`}
            title="View and replay saved Agent Briefs"
          >
            <History className="w-3 h-3" />
            <span>History{briefHistory.length > 0 ? ` (${briefHistory.length})` : ""}</span>
          </button>
          <button
            id="close-agent-brief-drawer-btn"
            type="button"
            onClick={onClose}
            title="Close Agent Brief panel"
            className="p-1 rounded-md text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 lg:overflow-y-auto overscroll-contain p-3.5">
        {historyOpen && (
          <BriefHistoryList
            items={briefHistory}
            activeBriefId={activeBriefId}
            onSelectBrief={(item) => {
              onSelectSavedBrief(item);
              setHistoryOpen(false);
            }}
            onDeleteBrief={onDeleteSavedBrief}
          />
        )}

        <CopilotBriefPanel
          scopedNodes={scopedNodes}
          variantLens={variantLens}
          lastQuestion={lastQuestion}
          copilotLoading={copilotLoading}
          copilotResponse={copilotResponse}
          reportSaving={reportSaving}
          pptxDownloading={pptxDownloading}
          briefDownloading={briefDownloading}
          onSelectNode={onSelectNode}
          onSaveAsReport={onSaveAsReport}
          onRunPresetQuestion={onRunPresetQuestion}
          onDownloadPptx={onDownloadPptx}
          onDownloadBriefMarkdown={onDownloadBriefMarkdown}
        />
      </div>
    </aside>
  );
}
