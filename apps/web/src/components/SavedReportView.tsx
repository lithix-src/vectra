"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarCheck,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Layers,
  Presentation,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { splitLeadPhrase, splitReadableBlocks } from "@/lib/copilotFormatting";
import { formatBriefLensTag } from "@/lib/briefHistory";
import { REPORT_SCHEME_META } from "@/lib/savedReports";
import { CanonicalNodeItem, SavedReportItem } from "@/types/vectra";

interface SavedReportViewProps {
  report: SavedReportItem;
  allNodes: CanonicalNodeItem[];
  regenerating: boolean;
  pptxDownloading: boolean;
  briefDownloading: boolean;
  onBackToTopics: () => void;
  onJumpToTopic: (nodeId: string) => void;
  onUpdateReport: (
    reportId: string,
    patch: { title?: string; prompt?: string; regenerate?: boolean }
  ) => Promise<unknown>;
  onDeleteReport: (reportId: string) => Promise<void>;
  onLaunchBoardroom: () => void;
  onDownloadPptx: () => void;
  onDownloadBriefMarkdown: () => void;
}

export default function SavedReportView({
  report,
  allNodes,
  regenerating,
  pptxDownloading,
  briefDownloading,
  onBackToTopics,
  onJumpToTopic,
  onUpdateReport,
  onDeleteReport,
  onLaunchBoardroom,
  onDownloadPptx,
  onDownloadBriefMarkdown,
}: SavedReportViewProps) {
  const [titleDraft, setTitleDraft] = useState(report.title);
  const [promptDraft, setPromptDraft] = useState(report.prompt);

  useEffect(() => {
    setTitleDraft(report.title);
    setPromptDraft(report.prompt);
  }, [report.report_id, report.title, report.prompt]);

  const parsedAnswer = splitReadableBlocks(report.synthesis.executive_answer);
  const schemeInfo = REPORT_SCHEME_META[report.report_scheme] || REPORT_SCHEME_META.custom;
  const scopedTopics = allNodes.filter((n) => report.node_ids.includes(n.id));
  const promptChanged =
    promptDraft.trim() !== report.prompt.trim() || titleDraft.trim() !== report.title.trim();

  return (
    <div
      id="saved-report-view"
      className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 py-5 sm:px-7 sm:py-6"
    >
      <div className="max-w-3xl mx-auto flex flex-col gap-5 pb-4">
        {/* Top Navigation & Report-Specific Deliverables */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
          <button
            id="back-to-topic-reader-btn"
            type="button"
            onClick={onBackToTopics}
            className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-slate-100 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Topic</span>
          </button>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              id="report-present-btn"
              type="button"
              onClick={onLaunchBoardroom}
              className="px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 flex items-center gap-1.5 transition"
            >
              <Presentation className="w-3.5 h-3.5 text-sky-400" />
              <span>Present</span>
            </button>
            <button
              id="report-export-pptx-btn"
              type="button"
              disabled={pptxDownloading}
              onClick={onDownloadPptx}
              className="px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 flex items-center gap-1.5 transition"
            >
              <Download className="w-3.5 h-3.5 text-amber-400" />
              <span>{pptxDownloading ? "Exporting..." : "Slides"}</span>
            </button>
            <button
              id="report-export-memo-btn"
              type="button"
              disabled={briefDownloading}
              onClick={onDownloadBriefMarkdown}
              className="px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 flex items-center gap-1.5 transition"
            >
              <FileText className="w-3.5 h-3.5 text-emerald-400" />
              <span>{briefDownloading ? "Exporting..." : "Memo"}</span>
            </button>
            <button
              id="delete-active-saved-report-btn"
              type="button"
              onClick={() => onDeleteReport(report.report_id)}
              title="Delete this saved report"
              className="p-1.5 rounded-md bg-slate-900 hover:bg-rose-950/60 border border-slate-800 hover:border-rose-500/40 text-slate-400 hover:text-rose-300 transition"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Editable Report Title, Scheme Badges & Prompt Bar */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full border ${schemeInfo.badgeClass}`}
            >
              {schemeInfo.label}
            </span>
            <span className="text-xs text-slate-400">
              {formatBriefLensTag(report.variant_lens)} Lens · {report.industry_vertical}
            </span>
            <span className="text-[11px] font-mono text-slate-500">
              {report.synthesis.citations_used.length} citations
            </span>
            {report.model_context && report.model_context.length > 0 && (
              <span
                id="saved-report-model-context-badge"
                className="text-[10.5px] font-medium px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-200 border border-amber-500/35"
              >
                Models: {report.model_context.join(", ")}
              </span>
            )}
          </div>

          <input
            id="saved-report-title-input"
            type="text"
            value={titleDraft}
            onChange={(e) => setTitleDraft(e.target.value)}
            onBlur={() => {
              if (titleDraft.trim() && titleDraft.trim() !== report.title) {
                onUpdateReport(report.report_id, { title: titleDraft.trim() });
              }
            }}
            className="w-full bg-transparent text-xl sm:text-2xl font-semibold text-slate-50 tracking-tight focus:outline-none focus:bg-[#101722] rounded px-1 -mx-1 py-0.5"
          />

          <div className="bg-[#101722] border border-slate-800/90 rounded-lg p-3 space-y-2">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-medium text-slate-400">Report Prompt</span>
              <button
                id="regenerate-saved-report-btn"
                type="button"
                disabled={regenerating || !promptDraft.trim()}
                onClick={() =>
                  onUpdateReport(report.report_id, {
                    title: titleDraft.trim() || report.title,
                    prompt: promptDraft.trim(),
                    regenerate: true,
                  })
                }
                className="px-2.5 py-1 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 font-medium flex items-center gap-1.5 transition disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${regenerating ? "animate-spin" : ""}`} />
                <span>
                  {regenerating
                    ? "Regenerating..."
                    : promptChanged
                    ? "Save & Regenerate"
                    : "Regenerate Report"}
                </span>
              </button>
            </div>
            <textarea
              id="saved-report-prompt-input"
              rows={2}
              value={promptDraft}
              onChange={(e) => setPromptDraft(e.target.value)}
              className="w-full bg-[#090D14] border border-slate-800 focus:border-sky-400 rounded-md px-3 py-2 text-xs text-slate-200 leading-relaxed focus:outline-none resize-none"
            />
            {scopedTopics.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[10.5px] text-slate-500">Scoped topics:</span>
                {scopedTopics.map((topic) => (
                  <button
                    key={topic.id}
                    type="button"
                    onClick={() => onJumpToTopic(topic.id)}
                    className="text-[10.5px] px-2 py-0.5 rounded-full bg-[#090D14] border border-slate-800 hover:border-sky-500/40 text-slate-300 hover:text-sky-300 truncate max-w-[230px] transition"
                  >
                    {topic.title}
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* 1. Executive Bottom-Line Synthesis */}
        <section
          id="saved-report-synthesis-section"
          className="bg-[#111927] border border-emerald-500/35 rounded-lg p-4 space-y-2.5"
        >
          <div className="text-[11px] font-semibold uppercase tracking-wide text-emerald-400 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Bottom-Line Synthesis</span>
          </div>
          <div className="space-y-2 text-[14px] text-slate-100 leading-relaxed">
            {parsedAnswer.paragraphs.map((p, idx) => (
              <p key={idx}>{p}</p>
            ))}
          </div>
        </section>

        {/* 2. Key Findings */}
        {report.synthesis.architectural_implications.length > 0 && (
          <section className="bg-[#111927] border border-slate-800/90 rounded-lg p-4 space-y-2.5">
            <h3 className="text-[11px] font-semibold uppercase tracking-wide text-sky-400 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5" />
              <span>Key Findings</span>
            </h3>
            <div className="space-y-2">
              {report.synthesis.architectural_implications.map((item, idx) => {
                const { lead, rest } = splitLeadPhrase(item);
                return (
                  <div
                    key={idx}
                    className="bg-[#090D14] border border-slate-800/90 rounded-md p-3 text-xs leading-relaxed text-slate-200"
                  >
                    {lead && <div className="font-semibold text-sky-200 mb-0.5">{lead}</div>}
                    <div>{rest}</div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* 3. Risks & Mitigations */}
        {report.synthesis.contrarian_risks.length > 0 && (
          <section className="bg-[#111927] border border-slate-800/90 rounded-lg p-4 space-y-2.5">
            <h3 className="text-[11px] font-semibold uppercase tracking-wide text-rose-400 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Risks & Counterpoints</span>
            </h3>
            <ul className="space-y-2 text-xs text-slate-200">
              {report.synthesis.contrarian_risks.map((risk, idx) => {
                const { lead, rest } = splitLeadPhrase(risk);
                return (
                  <li
                    key={idx}
                    className="bg-[#090D14] border-l-2 border-rose-500/70 pl-3 pr-2.5 py-2 rounded-r leading-relaxed"
                  >
                    {lead && <strong className="text-rose-200">{lead}: </strong>}
                    <span>{rest}</span>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {/* 4. 90-Day Execution Plan */}
        {report.synthesis.recommended_90_day_actions.length > 0 && (
          <section className="bg-[#111927] border border-slate-800/90 rounded-lg p-4 space-y-2.5">
            <h3 className="text-[11px] font-semibold uppercase tracking-wide text-amber-400 flex items-center gap-1.5">
              <CalendarCheck className="w-3.5 h-3.5" />
              <span>90-Day Execution Plan</span>
            </h3>
            <ol className="space-y-2 text-xs text-slate-200">
              {report.synthesis.recommended_90_day_actions.map((act, idx) => {
                const { lead, rest } = splitLeadPhrase(act);
                return (
                  <li
                    key={idx}
                    className="bg-[#090D14] border border-slate-800/90 rounded-md p-3 leading-relaxed flex items-start gap-2.5"
                  >
                    <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 font-mono text-[10px] font-semibold shrink-0 mt-0.5">
                      {lead || `Step ${idx + 1}`}
                    </span>
                    <span>{rest}</span>
                  </li>
                );
              })}
            </ol>
          </section>
        )}

        {/* 5. Verified Primary Citations */}
        <section className="bg-[#111927] border border-slate-800/90 rounded-lg p-4 space-y-2.5">
          <h3 className="text-[11px] font-semibold uppercase tracking-wide text-emerald-400 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Verified Primary Evidence ({report.synthesis.citations_used.length})</span>
          </h3>
          <div className="space-y-2">
            {report.synthesis.citations_used.map((cit) => (
              <div
                key={cit.source_id}
                className="bg-[#090D14] border border-slate-800 rounded-md p-3 flex items-start justify-between gap-3 text-xs"
              >
                <div className="space-y-1 min-w-0">
                  <div className="font-medium text-slate-100">{cit.source_name}</div>
                  <div className="text-slate-300 italic leading-relaxed">“{cit.exact_quote}”</div>
                </div>
                <a
                  href={cit.direct_url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sky-400 hover:text-sky-300 shrink-0 mt-0.5"
                  title="Open verified primary source"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
