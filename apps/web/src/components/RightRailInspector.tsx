"use client";

import React from "react";
import { Bot, X } from "lucide-react";
import CopilotBriefPanel from "@/components/CopilotBriefPanel";
import {
  CanonicalNodeItem,
  CopilotStructuredResponse,
  VariantLens,
} from "@/types/vectra";

interface RightRailInspectorProps {
  open: boolean;
  nodes: CanonicalNodeItem[];
  lassoNodeIds: string[];
  variantLens: VariantLens;
  copilotLoading: boolean;
  copilotResponse: CopilotStructuredResponse | null;
  pptxDownloading: boolean;
  briefDownloading: boolean;
  onClose: () => void;
  onSelectNode: (id: string) => void;
  onRunPresetQuestion: (prompt: string) => void;
  onDownloadPptx: () => void;
  onDownloadBriefMarkdown: () => void;
}

export default function RightRailInspector({
  open,
  nodes,
  lassoNodeIds,
  variantLens,
  copilotLoading,
  copilotResponse,
  pptxDownloading,
  briefDownloading,
  onClose,
  onSelectNode,
  onRunPresetQuestion,
  onDownloadPptx,
  onDownloadBriefMarkdown,
}: RightRailInspectorProps) {
  if (!open) return null;

  const scopedNodes =
    lassoNodeIds.length > 0 ? nodes.filter((n) => lassoNodeIds.includes(n.id)) : nodes.slice(0, 4);

  return (
    <aside
      id="right-rail-inspector"
      aria-label="Agent Brief Drawer"
      className="col-span-1 lg:col-span-4 border-t lg:border-t-0 lg:border-l border-slate-800/90 bg-[#0D131F] flex flex-col min-h-0 lg:overflow-hidden"
    >
      <div className="min-h-11 py-1.5 shrink-0 border-b border-slate-800/80 bg-[#0C121D] px-3.5 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
          <Bot className="w-3.5 h-3.5 text-emerald-400" />
          <span>Agent Brief</span>
        </span>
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

      <div className="flex-1 lg:overflow-y-auto p-3.5">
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
      </div>
    </aside>
  );
}
