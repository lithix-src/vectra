"use client";

import React from "react";
import { ArrowLeft, Download, Monitor, Radio } from "lucide-react";
import { VariantLens } from "@/types/vectra";

export const BOARDROOM_LENS_LABELS: Record<VariantLens, string> = {
  c_suite: "Executive",
  cto: "Architect",
  contrarian: "Skeptic",
};

interface BoardroomHeaderBarProps {
  title?: string;
  isPresenterWindow: boolean;
  activeLens: VariantLens;
  exporting: boolean;
  hasSessionData: boolean;
  onSelectLens: (lens: VariantLens) => void;
  onOpenPresenterWindow: () => void;
  onExportPptx: () => void;
}

export default function BoardroomHeaderBar({
  title,
  isPresenterWindow,
  activeLens,
  exporting,
  hasSessionData,
  onSelectLens,
  onOpenPresenterWindow,
  onExportPptx,
}: BoardroomHeaderBarProps) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4 mb-5">
      <div className="flex flex-wrap items-center gap-3 min-w-0">
        <a
          href="/"
          className="px-2.5 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-300 flex items-center gap-1.5 shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Library
        </a>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] uppercase px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-500/40">
              {isPresenterWindow
                ? "SPEAKER CONSOLE (PRIVATE NOTES)"
                : "BOARDROOM PROJECTION VIEW"}
            </span>
            <span className="text-[11px] px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
              <Radio className="w-3 h-3" /> Live Sync (← / →)
            </span>
          </div>
          <h1 className="text-lg sm:text-xl font-semibold text-slate-100 mt-1 truncate">
            {title || "VECTRA Executive Boardroom Readout"}
          </h1>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        <div className="flex bg-[#101722] p-0.5 rounded-lg border border-slate-800">
          {(["c_suite", "cto", "contrarian"] as VariantLens[]).map((lens) => (
            <button
              key={lens}
              id={`boardroom-lens-${lens}`}
              type="button"
              onClick={() => onSelectLens(lens)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition ${
                activeLens === lens
                  ? "bg-sky-500 text-slate-950 font-semibold"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {BOARDROOM_LENS_LABELS[lens]}
            </button>
          ))}
        </div>

        {!isPresenterWindow && (
          <button
            id="open-dual-window-presenter-btn"
            type="button"
            onClick={onOpenPresenterWindow}
            className="px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-medium text-amber-300 flex items-center gap-1.5"
          >
            <Monitor className="w-3.5 h-3.5" /> Speaker Window
          </button>
        )}

        <button
          id="boardroom-download-pptx-btn"
          type="button"
          disabled={exporting || !hasSessionData}
          onClick={onExportPptx}
          className="px-3 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-semibold text-xs flex items-center gap-1.5"
        >
          <Download className="w-3.5 h-3.5" /> {exporting ? "Exporting..." : "Slides (.pptx)"}
        </button>
      </div>
    </header>
  );
}
