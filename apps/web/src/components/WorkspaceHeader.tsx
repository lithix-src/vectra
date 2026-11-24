"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Bot,
  Briefcase,
  ChevronDown,
  Cpu,
  Download,
  FileText,
  KeyRound,
  PlusCircle,
  Presentation,
  RefreshCw,
  Search,
  Settings,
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
  llmStatus: LocalLLMStatus | null;
  collectorStatus: CollectorPacksStatus | null;
  pptxDownloading: boolean;
  briefDownloading: boolean;
  hasSignedToken: boolean;
  agentDrawerOpen: boolean;
  hasBriefResponse: boolean;
  onToggleAgentDrawer: () => void;
  onOpenAuthModal: () => void;
  onOpenMCPModal: () => void;
  onOpenLLMModal: () => void;
  onOpenCollectorModal: () => void;
  onOpenIngestModal: () => void;
  onOpenCmdk: () => void;
  onLaunchBoardroom: () => void;
  onDownloadPptx: () => void;
  onDownloadBriefMarkdown: () => void;
}

export default function WorkspaceHeader({
  variantLens,
  onSelectLens,
  llmStatus,
  collectorStatus,
  pptxDownloading,
  briefDownloading,
  hasSignedToken,
  agentDrawerOpen,
  hasBriefResponse,
  onToggleAgentDrawer,
  onOpenAuthModal,
  onOpenMCPModal,
  onOpenLLMModal,
  onOpenCollectorModal,
  onOpenIngestModal,
  onOpenCmdk,
  onLaunchBoardroom,
  onDownloadPptx,
  onDownloadBriefMarkdown,
}: WorkspaceHeaderProps) {
  const [openMenu, setOpenMenu] = useState<"export" | "system" | null>(null);
  const menusRef = useRef<HTMLDivElement>(null);
  const enabledPacks = collectorStatus?.packs.filter((p) => p.schedule.enabled).length ?? 0;

  useEffect(() => {
    if (!openMenu) return;
    const onOutside = (e: MouseEvent) => {
      if (menusRef.current && !menusRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenMenu(null);
    };
    document.addEventListener("mousedown", onOutside);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      window.removeEventListener("keydown", onKey);
    };
  }, [openMenu]);

  const runMenuAction = (fn: () => void) => {
    setOpenMenu(null);
    fn();
  };

  return (
    <header className="sticky top-0 z-30 min-h-14 py-2 shrink-0 border-b border-slate-800/90 bg-[#0B101A]/95 backdrop-blur px-4 flex flex-wrap items-center justify-between gap-3">
      {/* 1. Brand */}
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

      {/* 2. Reading Perspective Switcher */}
      <div
        id="variant-lens-toggle-group"
        className="flex items-center bg-[#111927] p-0.5 rounded-lg border border-slate-800 shrink-0"
      >
        <button
          id="lens-btn-c_suite"
          type="button"
          title="Executive Lens: ROI, Capital Allocation & Regulatory Audit"
          onClick={() => onSelectLens("c_suite", "Reading Perspective: Executive")}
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
          title="Architect Lens: Systems, Latency & Data Topology"
          onClick={() => onSelectLens("cto", "Reading Perspective: Architect")}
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
          onClick={() => onSelectLens("contrarian", "Reading Perspective: Skeptic")}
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

      {/* 3. Focused Primary Actions + Progressive-Disclosure Menus */}
      <div ref={menusRef} className="flex items-center gap-2 shrink-0">
        <button
          id="open-ingest-signal-modal-btn"
          type="button"
          onClick={onOpenIngestModal}
          className="px-3 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/40 text-sky-200 font-medium text-xs whitespace-nowrap flex items-center gap-1.5 transition"
        >
          <PlusCircle className="w-3.5 h-3.5 text-sky-400" />
          <span>Add</span>
        </button>

        <button
          id="toggle-agent-brief-drawer-btn"
          type="button"
          onClick={onToggleAgentDrawer}
          className={`px-3 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap flex items-center gap-1.5 transition ${
            agentDrawerOpen
              ? "bg-emerald-500/20 border-emerald-400/60 text-emerald-200"
              : "bg-[#111927] hover:bg-slate-800 border-slate-700/90 text-slate-200"
          }`}
        >
          <Bot className="w-3.5 h-3.5 text-emerald-400" />
          <span>Agent Brief</span>
          {hasBriefResponse && !agentDrawerOpen && (
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
          )}
        </button>

        {/* Export Menu */}
        <div className="relative">
          <button
            id="open-export-menu-btn"
            type="button"
            onClick={() => setOpenMenu((m) => (m === "export" ? null : "export"))}
            className="px-2.5 py-1.5 rounded-lg bg-[#111927] hover:bg-slate-800 border border-slate-800 text-xs font-medium text-slate-300 flex items-center gap-1 transition"
          >
            <Download className="w-3.5 h-3.5 text-amber-400" />
            <span>Export</span>
            <ChevronDown className="w-3 h-3 text-slate-500" />
          </button>

          {openMenu === "export" && (
            <div className="absolute right-0 mt-1.5 w-52 rounded-lg bg-[#101722] border border-slate-700/90 shadow-2xl p-1.5 z-50 text-xs space-y-0.5">
              <button
                id="launch-boardroom-mode-btn"
                type="button"
                onClick={() => runMenuAction(onLaunchBoardroom)}
                className="w-full px-2.5 py-2 rounded-md hover:bg-slate-800 text-left text-slate-200 flex items-center gap-2 transition"
              >
                <Presentation className="w-3.5 h-3.5 text-sky-400" />
                <span>Present Boardroom</span>
              </button>
              <button
                id="header-export-pptx-btn"
                type="button"
                disabled={pptxDownloading}
                onClick={() => runMenuAction(onDownloadPptx)}
                className="w-full px-2.5 py-2 rounded-md hover:bg-slate-800 text-left text-slate-200 flex items-center gap-2 transition disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5 text-amber-400" />
                <span>{pptxDownloading ? "Exporting Slides..." : "Export Slides (.pptx)"}</span>
              </button>
              <button
                type="button"
                disabled={briefDownloading}
                onClick={() => runMenuAction(onDownloadBriefMarkdown)}
                className="w-full px-2.5 py-2 rounded-md hover:bg-slate-800 text-left text-slate-200 flex items-center gap-2 transition disabled:opacity-50"
              >
                <FileText className="w-3.5 h-3.5 text-emerald-400" />
                <span>{briefDownloading ? "Exporting Memo..." : "Export Memo (.md)"}</span>
              </button>
            </div>
          )}
        </div>

        {/* System & Settings Menu */}
        <div className="relative">
          <button
            id="open-system-menu-btn"
            type="button"
            onClick={() => setOpenMenu((m) => (m === "system" ? null : "system"))}
            title="Workspace Settings, Local AI, Feeds & Security"
            className="p-2 rounded-lg bg-[#111927] hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-slate-100 flex items-center gap-1 transition"
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                llmStatus?.daemon_online ? "bg-emerald-400" : "bg-amber-400"
              }`}
            />
            <Settings className="w-3.5 h-3.5" />
          </button>

          {openMenu === "system" && (
            <div className="absolute right-0 mt-1.5 w-64 rounded-lg bg-[#101722] border border-slate-700/90 shadow-2xl p-1.5 z-50 text-xs space-y-0.5">
              <button
                id="open-cmdk-palette-btn"
                type="button"
                onClick={() => runMenuAction(onOpenCmdk)}
                className="w-full px-2.5 py-2 rounded-md hover:bg-slate-800 text-left text-slate-200 flex items-center justify-between transition"
              >
                <span className="flex items-center gap-2">
                  <Search className="w-3.5 h-3.5 text-slate-400" />
                  <span>Quick Command Search</span>
                </span>
                <kbd className="text-[10px] font-mono text-slate-500">⌘K</kbd>
              </button>
              <div className="border-t border-slate-800 my-1" />
              <button
                id="open-local-llm-modal-btn"
                type="button"
                onClick={() => runMenuAction(onOpenLLMModal)}
                className="w-full px-2.5 py-2 rounded-md hover:bg-slate-800 text-left text-slate-200 flex items-center justify-between gap-2 transition"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="truncate">Local AI Engine</span>
                </span>
                <span className="text-[10px] font-mono text-slate-400 truncate max-w-[90px]">
                  {llmStatus?.provider || "syncing..."}
                </span>
              </button>
              <button
                id="open-collector-scheduler-modal-btn"
                type="button"
                onClick={() => runMenuAction(onOpenCollectorModal)}
                className="w-full px-2.5 py-2 rounded-md hover:bg-slate-800 text-left text-slate-200 flex items-center justify-between gap-2 transition"
              >
                <span className="flex items-center gap-2">
                  <RefreshCw className="w-3.5 h-3.5 text-amber-400" />
                  <span>Feed Sync & Schedules</span>
                </span>
                <span className="text-[10px] font-mono text-slate-400">{enabledPacks} active</span>
              </button>
              <button
                id="open-mcp-gateway-modal-btn"
                type="button"
                onClick={() => runMenuAction(onOpenMCPModal)}
                className="w-full px-2.5 py-2 rounded-md hover:bg-slate-800 text-left text-slate-200 flex items-center gap-2 transition"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-sky-400" />
                <span>Zero-Trust MCP Audit</span>
              </button>
              <button
                id="open-auth-session-modal-btn"
                type="button"
                onClick={() => runMenuAction(onOpenAuthModal)}
                className="w-full px-2.5 py-2 rounded-md hover:bg-slate-800 text-left text-slate-200 flex items-center justify-between gap-2 transition"
              >
                <span className="flex items-center gap-2">
                  <KeyRound className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Auth Session (HMAC)</span>
                </span>
                <span className="text-[10px] font-mono text-slate-400">
                  {hasSignedToken ? "Bearer" : "Dev"}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
