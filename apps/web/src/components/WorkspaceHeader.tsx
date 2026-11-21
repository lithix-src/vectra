"use client";

import React from "react";
import {
  AlertTriangle,
  Briefcase,
  Cpu,
  Download,
  KeyRound,
  PlusCircle,
  Presentation,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import {
  CollectorPacksStatus,
  LocalLLMStatus,
  VariantLens,
} from "@/types/vectra";

interface WorkspaceHeaderProps {
  variantLens: VariantLens;
  onSelectLens: (lens: VariantLens, toastMsg: string) => void;
  llmStatus: LocalLLMStatus;
  collectorStatus: CollectorPacksStatus;
  pptxDownloading: boolean;
  hasSignedToken: boolean;
  onOpenAuthModal: () => void;
  onOpenMCPModal: () => void;
  onOpenLLMModal: () => void;
  onOpenCollectorModal: () => void;
  onOpenIngestModal: () => void;
  onOpenCmdk: () => void;
  onLaunchBoardroom: () => void;
  onDownloadPptx: () => void;
}

export default function WorkspaceHeader({
  variantLens,
  onSelectLens,
  llmStatus,
  collectorStatus,
  pptxDownloading,
  hasSignedToken,
  onOpenAuthModal,
  onOpenMCPModal,
  onOpenLLMModal,
  onOpenCollectorModal,
  onOpenIngestModal,
  onOpenCmdk,
  onLaunchBoardroom,
  onDownloadPptx,
}: WorkspaceHeaderProps) {
  const enabledPacks = collectorStatus.packs.filter((p) => p.schedule.enabled).length;

  return (
    <header className="sticky top-0 z-30 min-h-14 py-2 shrink-0 border-b border-slate-800/90 bg-[#0B101A]/95 backdrop-blur px-4 flex flex-wrap items-center justify-between gap-3">
      {/* Brand */}
      <div className="flex items-center gap-2.5 shrink-0">
        <div className="w-7 h-7 rounded-lg bg-sky-500/15 border border-sky-400/40 flex items-center justify-center font-mono font-bold text-sky-300 text-xs">
          V
        </div>
        <div>
          <h1 className="text-sm font-semibold tracking-wide text-slate-100 leading-none">
            VECTRA
          </h1>
          <span className="text-[11px] text-slate-400 block leading-tight mt-0.5">
            AI Knowledge Base
          </span>
        </div>
      </div>

      {/* Reading Perspective Switcher */}
      <div
        id="variant-lens-toggle-group"
        className="flex items-center bg-[#111927] p-0.5 rounded-lg border border-slate-800 shrink-0"
      >
        <button
          id="lens-btn-c_suite"
          type="button"
          title="Executive Lens: ROI, Capital Allocation & Regulatory Audit"
          onClick={() =>
            onSelectLens("c_suite", "Reading Perspective: Executive (ROI & Strategy)")
          }
          className={`px-3 py-1.5 rounded-md text-xs font-medium transition flex items-center gap-1.5 ${
            variantLens === "c_suite"
              ? "bg-sky-500 text-slate-950 font-semibold"
              : "text-slate-400 hover:text-slate-200"
          }`}
        >
          <Briefcase className="w-3.5 h-3.5" />
          <span>Executive</span>
        </button>
        <button
          id="lens-btn-cto"
          type="button"
          title="Architect Lens: Systems, p99 Latency & Data Topology"
          onClick={() =>
            onSelectLens("cto", "Reading Perspective: Architect (Systems & Latency)")
          }
          className={`px-3 py-1.5 rounded-md text-xs font-medium transition flex items-center gap-1.5 ${
            variantLens === "cto"
              ? "bg-emerald-500 text-slate-950 font-semibold"
              : "text-slate-400 hover:text-slate-200"
          }`}
        >
          <Cpu className="w-3.5 h-3.5" />
          <span>Architect</span>
        </button>
        <button
          id="lens-btn-contrarian"
          type="button"
          title="Skeptic Lens: Vendor Hype vs. Production Failure Modes"
          onClick={() =>
            onSelectLens("contrarian", "Reading Perspective: Skeptic (Risks & Counterpoints)")
          }
          className={`px-3 py-1.5 rounded-md text-xs font-medium transition flex items-center gap-1.5 ${
            variantLens === "contrarian"
              ? "bg-rose-500 text-slate-950 font-semibold"
              : "text-slate-400 hover:text-slate-200"
          }`}
        >
          <AlertTriangle className="w-3.5 h-3.5" />
          <span>Skeptic</span>
        </button>
      </div>

      {/* Primary Knowledge Actions + Quiet System Controls */}
      <div className="flex flex-wrap items-center gap-2 min-w-0">
        <button
          id="open-cmdk-palette-btn"
          type="button"
          onClick={onOpenCmdk}
          className="px-2.5 py-1.5 rounded-lg bg-[#111927] hover:bg-slate-800 border border-slate-800 text-xs text-slate-300 flex items-center gap-2 shrink-0 transition"
          title="Quick Search & Commands (⌘K)"
        >
          <Search className="w-3.5 h-3.5 text-slate-400" />
          <span className="hidden md:inline text-slate-400">Jump to…</span>
          <kbd className="text-[10px] font-mono text-slate-500">⌘K</kbd>
        </button>

        <button
          id="open-ingest-signal-modal-btn"
          type="button"
          onClick={onOpenIngestModal}
          className="px-3 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/40 text-sky-200 font-medium text-xs whitespace-nowrap flex items-center gap-1.5 transition shrink-0"
        >
          <PlusCircle className="w-3.5 h-3.5 text-sky-400" />
          <span>Add Knowledge</span>
        </button>

        <button
          id="launch-boardroom-mode-btn"
          type="button"
          onClick={onLaunchBoardroom}
          className="px-3 py-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 border border-slate-700 text-xs font-medium whitespace-nowrap text-slate-100 flex items-center gap-1.5 transition shrink-0"
          title="Open Boardroom Presentation View"
        >
          <Presentation className="w-3.5 h-3.5 text-sky-400" />
          <span>Present</span>
        </button>

        <button
          id="header-export-pptx-btn"
          type="button"
          disabled={pptxDownloading}
          onClick={onDownloadPptx}
          className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs whitespace-nowrap flex items-center gap-1.5 transition shrink-0"
          title="Export 5-Slide Executive Readout (.pptx)"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{pptxDownloading ? "Exporting..." : "Slides"}</span>
        </button>

        {/* Quiet System Utilities (Model, Feed Sync, Security) */}
        <div className="flex items-center gap-0.5 pl-2 border-l border-slate-800">
          <button
            id="open-local-llm-modal-btn"
            type="button"
            onClick={onOpenLLMModal}
            className="p-1.5 rounded-md hover:bg-slate-800 text-slate-400 hover:text-slate-100 flex items-center gap-1 transition"
            title={`Local AI Engine (${llmStatus.provider}: ${llmStatus.model})`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                llmStatus.daemon_online ? "bg-emerald-400" : "bg-amber-400"
              }`}
            />
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>

          <button
            id="open-collector-scheduler-modal-btn"
            type="button"
            onClick={onOpenCollectorModal}
            className="p-1.5 rounded-md hover:bg-slate-800 text-slate-400 hover:text-amber-300 transition"
            title={`Knowledge Feed Sync (${enabledPacks} active packs)`}
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>

          <button
            id="open-mcp-gateway-modal-btn"
            type="button"
            onClick={onOpenMCPModal}
            className="p-1.5 rounded-md hover:bg-slate-800 text-slate-400 hover:text-sky-300 transition"
            title="Zero-Trust MCP Security & Audit Log"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
          </button>

          <button
            id="open-auth-session-modal-btn"
            type="button"
            onClick={onOpenAuthModal}
            className="p-1.5 rounded-md hover:bg-slate-800 text-slate-400 hover:text-emerald-300 flex items-center gap-1 transition"
            title={
              hasSignedToken
                ? "Tenant Auth Session (Signed HMAC Bearer Active)"
                : "Tenant Auth Session (Dev Mode — Mint Signed Bearer Token)"
            }
          >
            {hasSignedToken && (
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            )}
            <KeyRound className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
}
