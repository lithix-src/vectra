"use client";

import React from "react";
import { Clock, FileBarChart2, Trash2 } from "lucide-react";
import { formatBriefLensTag } from "@/lib/briefHistory";
import { formatRelativeFreshness } from "@/lib/knowledgeSort";
import { filterSavedReports, REPORT_SCHEME_META } from "@/lib/savedReports";
import { SavedReportItem } from "@/types/vectra";

interface SavedReportsLibraryListProps {
  reports: SavedReportItem[];
  activeReportId: string | null;
  searchQuery: string;
  onSelectReport: (report: SavedReportItem) => void;
  onDeleteReport: (reportId: string) => void;
}

export default function SavedReportsLibraryList({
  reports,
  activeReportId,
  searchQuery,
  onSelectReport,
  onDeleteReport,
}: SavedReportsLibraryListProps) {
  const filtered = filterSavedReports(reports, searchQuery);

  if (filtered.length === 0) {
    return (
      <div
        id="saved-reports-empty-state"
        className="p-4 rounded-lg bg-[#090D14] border border-slate-800 text-xs text-slate-400 space-y-1.5 leading-relaxed"
      >
        <div className="font-semibold text-slate-200 flex items-center gap-1.5">
          <FileBarChart2 className="w-3.5 h-3.5 text-sky-400" />
          <span>{reports.length === 0 ? "No saved reports yet" : "No matching reports"}</span>
        </div>
        <p className="text-[11px] text-slate-400">
          {reports.length === 0
            ? "Prompt the Agent at the bottom, then click Save Report to keep a dedicated report you can review and export anytime."
            : `No saved reports match “${searchQuery}”.`}
        </p>
      </div>
    );
  }

  return (
    <div id="saved-reports-scroll-list" className="space-y-2">
      {filtered.map((report) => {
        const isSel = activeReportId === report.report_id;
        const scheme = REPORT_SCHEME_META[report.report_scheme] || REPORT_SCHEME_META.custom;
        const ts = Date.parse(report.updated_at || report.created_at || "");
        const age = Number.isFinite(ts) ? formatRelativeFreshness(ts) : "";
        return (
          <div
            key={report.report_id}
            id={`saved-report-card-${report.report_id}`}
            className={`rounded-lg border p-3 transition space-y-1.5 ${
              isSel
                ? "bg-sky-950/35 border-sky-400/70"
                : "bg-[#090D14]/80 border-slate-800/80 hover:border-slate-700 hover:bg-[#101722]"
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <button
                type="button"
                onClick={() => onSelectReport(report)}
                className="flex-1 min-w-0 text-left space-y-1"
              >
                <div className="text-[13px] font-semibold text-slate-100 leading-snug">
                  {report.title}
                </div>
                <p className="text-[11px] text-slate-400 line-clamp-2 leading-relaxed">
                  {report.prompt}
                </p>
              </button>
              <button
                id={`delete-saved-report-${report.report_id}`}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteReport(report.report_id);
                }}
                title="Delete saved report"
                className="p-1 rounded text-slate-500 hover:text-rose-300 hover:bg-slate-800 shrink-0 transition"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 pt-0.5 text-[10px]">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className={`px-1.5 py-0.5 rounded border truncate ${scheme.badgeClass}`}>
                  {scheme.label}
                </span>
                <span className="text-slate-400 shrink-0">
                  {formatBriefLensTag(report.variant_lens)}
                </span>
              </div>
              {age && (
                <span className="inline-flex items-center gap-1 font-mono text-slate-500 shrink-0">
                  <Clock className="w-2.5 h-2.5" />
                  <span>{age}</span>
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
