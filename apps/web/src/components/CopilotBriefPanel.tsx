"use client";

import React from "react";
import {
  AlertTriangle,
  Bot,
  CalendarCheck,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Layers,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  LENS_HUMAN_LABEL,
  PROMPT_TEMPLATES,
  splitLeadPhrase,
  splitReadableBlocks,
} from "@/lib/copilotFormatting";
import {
  CanonicalNodeItem,
  CopilotStructuredResponse,
  VariantLens,
} from "@/types/vectra";

interface CopilotBriefPanelProps {
  scopedNodes: CanonicalNodeItem[];
  variantLens: VariantLens;
  copilotLoading: boolean;
  copilotResponse: CopilotStructuredResponse | null;
  pptxDownloading: boolean;
  briefDownloading: boolean;
  onSelectNode: (id: string) => void;
  onRunPresetQuestion: (prompt: string) => void;
  onDownloadPptx: () => void;
  onDownloadBriefMarkdown: () => void;
}

export default function CopilotBriefPanel({
  scopedNodes,
  variantLens,
  copilotLoading,
  copilotResponse,
  pptxDownloading,
  briefDownloading,
  onSelectNode,
  onRunPresetQuestion,
  onDownloadPptx,
  onDownloadBriefMarkdown,
}: CopilotBriefPanelProps) {
  const parsedAnswer = copilotResponse
    ? splitReadableBlocks(copilotResponse.executive_answer)
    : null;

  return (
    <div id="subgraph-copilot-panel" className="flex flex-col gap-3">
      {/* Clean Brief Header & Export Actions */}
      <div className="flex items-center justify-between gap-2 flex-wrap bg-[#111927] border border-slate-800/90 rounded-lg px-3 py-2.5">
        <div>
          <h2 className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
            <Bot className="w-4 h-4 text-emerald-400" />
            <span>Agent Knowledge Brief</span>
          </h2>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Grounded in {scopedNodes.length} {scopedNodes.length === 1 ? "topic" : "topics"} •{" "}
            <span className="text-sky-300">{LENS_HUMAN_LABEL[variantLens]}</span>
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            id="copilot-export-pptx-btn"
            type="button"
            disabled={pptxDownloading}
            onClick={onDownloadPptx}
            className="py-1.5 px-2.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-medium flex items-center gap-1 transition"
            title="Export 5-slide PowerPoint briefing (.pptx)"
          >
            <Download className="w-3.5 h-3.5 text-amber-400" />
            <span>Slides</span>
          </button>
          <button
            id="export-markdown-brief-btn"
            type="button"
            disabled={briefDownloading}
            onClick={onDownloadBriefMarkdown}
            className="py-1.5 px-2.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-medium flex items-center gap-1 transition"
            title="Export Markdown Executive Memorandum (.md)"
          >
            <FileText className="w-3.5 h-3.5 text-sky-400" />
            <span>{briefDownloading ? "..." : "Memo"}</span>
          </button>
        </div>
      </div>

      {/* Empty State when no brief generated yet */}
      {!copilotResponse && !copilotLoading && (
        <div className="bg-[#111927] border border-slate-800/90 rounded-lg p-4 space-y-3">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-slate-100 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              <span>Start an Agentic Synthesis</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Use the <strong className="text-slate-200">Agent Workflow bar at the bottom</strong> to ask a question
              across your knowledge base, or launch a structured synthesis below:
            </p>
          </div>
          <div className="grid grid-cols-1 gap-1.5">
            {PROMPT_TEMPLATES.map((tpl) => (
              <button
                key={tpl.label}
                type="button"
                onClick={() => onRunPresetQuestion(tpl.prompt)}
                className="text-left p-2.5 rounded-md bg-[#090D14] hover:bg-slate-800/80 border border-slate-800 hover:border-sky-500/40 transition space-y-0.5"
              >
                <div className="text-xs font-semibold text-sky-300">{tpl.label}</div>
                <div className="text-[11px] text-slate-400 line-clamp-2">{tpl.prompt}</div>
              </button>
            ))}
          </div>
          {scopedNodes.length > 0 && (
            <div className="pt-2 border-t border-slate-800/80 flex flex-wrap gap-1">
              {scopedNodes.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => onSelectNode(n.id)}
                  className="text-[10.5px] px-2 py-0.5 rounded-full bg-[#090D14] border border-slate-800 text-slate-300 hover:text-sky-300 truncate max-w-[200px]"
                >
                  {n.title}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {copilotLoading && (
        <div className="bg-[#111927] border border-emerald-500/30 rounded-lg p-4 text-xs text-emerald-300 flex items-center gap-2">
          <Sparkles className="w-4 h-4 animate-pulse shrink-0" />
          <span>Synthesizing verified evidence across {scopedNodes.length} knowledge topics...</span>
        </div>
      )}

      {/* Structured Executive Brief Output */}
      {copilotResponse && parsedAnswer && (
        <div id="copilot-structured-response" className="flex flex-col gap-3 pb-2">
          <section className="bg-[#111927] border border-emerald-500/35 rounded-lg p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Bottom-Line Synthesis
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#090D14] border border-slate-800 text-slate-400">
                {copilotResponse.execution_mode === "local_llm"
                  ? `${copilotResponse.llm_model} • ${((copilotResponse.latency_ms ?? 0) / 1000).toFixed(1)}s`
                  : "Local Verified Synthesis"}
              </span>
            </div>

            <div className="space-y-2 text-[13px] text-slate-100 leading-relaxed">
              {parsedAnswer.paragraphs.map((para, idx) => (
                <p key={idx}>{para}</p>
              ))}
            </div>

            {parsedAnswer.bullets.length > 0 && (
              <ul className="space-y-1.5 pt-2 border-t border-slate-800/80 text-xs text-slate-200">
                {parsedAnswer.bullets.map((b, idx) => {
                  const { lead, rest } = splitLeadPhrase(b);
                  return (
                    <li key={idx} className="flex items-start gap-2 leading-relaxed">
                      <span className="text-emerald-400 mt-0.5">•</span>
                      <span>
                        {lead && <strong className="text-slate-100">{lead}: </strong>}
                        {rest}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {copilotResponse.architectural_implications.length > 0 && (
            <section className="bg-[#111927] border border-slate-800/90 rounded-lg p-3.5 space-y-2">
              <h3 className="text-[11px] font-semibold uppercase tracking-wide text-sky-400 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5" />
                Key Findings
              </h3>
              <div className="space-y-2">
                {copilotResponse.architectural_implications.map((item, idx) => {
                  const { lead, rest } = splitLeadPhrase(item);
                  return (
                    <div
                      key={idx}
                      className="bg-[#090D14] border border-slate-800/90 rounded-md p-2.5 text-xs leading-relaxed text-slate-200"
                    >
                      {lead && <div className="font-semibold text-sky-200 mb-0.5">{lead}</div>}
                      <div>{rest}</div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {copilotResponse.contrarian_risks.length > 0 && (
            <section className="bg-[#111927] border border-slate-800/90 rounded-lg p-3.5 space-y-2">
              <h3 className="text-[11px] font-semibold uppercase tracking-wide text-rose-400 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" />
                Risks & Counterpoints
              </h3>
              <ul className="space-y-1.5 text-xs text-slate-200">
                {copilotResponse.contrarian_risks.map((risk, idx) => {
                  const { lead, rest } = splitLeadPhrase(risk);
                  return (
                    <li
                      key={idx}
                      className="bg-[#090D14] border-l-2 border-rose-500/70 pl-2.5 pr-2 py-1.5 rounded-r leading-relaxed"
                    >
                      {lead && <strong className="text-rose-200">{lead}: </strong>}
                      <span>{rest}</span>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {copilotResponse.recommended_90_day_actions.length > 0 && (
            <section className="bg-[#111927] border border-slate-800/90 rounded-lg p-3.5 space-y-2">
              <h3 className="text-[11px] font-semibold uppercase tracking-wide text-amber-400 flex items-center gap-1.5">
                <CalendarCheck className="w-3.5 h-3.5" />
                90-Day Action Plan
              </h3>
              <ol className="space-y-1.5 text-xs text-slate-200">
                {copilotResponse.recommended_90_day_actions.map((act, idx) => {
                  const { lead, rest } = splitLeadPhrase(act);
                  return (
                    <li
                      key={idx}
                      className="bg-[#090D14] border border-slate-800/90 rounded-md p-2.5 leading-relaxed flex items-start gap-2"
                    >
                      <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 font-mono text-[10px] font-semibold shrink-0 mt-0.5">
                        {lead || `Step ${idx + 1}`}
                      </span>
                      <span>{rest}</span>
                    </li>
                  );
                })}
              </ol>
            </section>
          )}

          <details className="bg-[#111927] border border-slate-800/90 rounded-lg p-3 text-xs group">
            <summary className="cursor-pointer list-none flex items-center justify-between text-[11px] text-slate-300 font-medium">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>Verified Citations ({copilotResponse.citations_used.length} Sources)</span>
              </span>
              <span className="text-[10px] font-mono text-sky-400 group-open:rotate-180 transition">
                ▾
              </span>
            </summary>
            <div className="mt-2 pt-2 border-t border-slate-800 space-y-1.5">
              {copilotResponse.citations_used.map((cit) => (
                <div
                  key={cit.source_id}
                  className="bg-[#090D14] border border-slate-800 rounded p-2 flex items-start justify-between gap-2 text-[11px]"
                >
                  <div className="space-y-0.5">
                    <div className="font-medium text-slate-200">{cit.source_name}</div>
                    <div className="text-slate-400 line-clamp-2 italic">“{cit.exact_quote}”</div>
                  </div>
                  <a
                    href={cit.direct_url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sky-400 hover:text-sky-300 shrink-0 mt-0.5"
                    title="Open primary URL"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              ))}
            </div>
          </details>
        </div>
      )}
    </div>
  );
}
