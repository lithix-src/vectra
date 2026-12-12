"use client";

import React from "react";
import { AlertTriangle, CalendarCheck, CheckCircle2, Layers } from "lucide-react";
import { REPORT_SCHEME_META } from "@/lib/savedReports";
import { PresentationSessionData } from "@/types/vectra";

interface BoardroomReportSummaryProps {
  sessionData: PresentationSessionData | null;
}

export default function BoardroomReportSummary({ sessionData }: BoardroomReportSummaryProps) {
  if (!sessionData) return null;

  const synthesis = sessionData.copilot_synthesis?.trim() || "";
  const prompt = sessionData.report_prompt?.trim() || "";
  const findings = (sessionData.key_findings || []).filter(Boolean);
  const risks = (sessionData.risks || []).filter(Boolean);
  const actions = (sessionData.actions_90_day || []).filter(Boolean);

  if (!synthesis && !prompt && findings.length === 0 && risks.length === 0 && actions.length === 0) {
    return null;
  }

  const schemeInfo = sessionData.report_scheme
    ? REPORT_SCHEME_META[sessionData.report_scheme] || REPORT_SCHEME_META.custom
    : null;

  return (
    <section
      id="boardroom-report-synthesis"
      className="mb-5 bg-[#101722] border border-emerald-500/35 rounded-xl p-5 flex flex-col gap-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wide text-emerald-400 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" /> Report Executive Readout
          </span>
          {schemeInfo && (
            <span
              className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full border ${schemeInfo.badgeClass}`}
            >
              {schemeInfo.label}
            </span>
          )}
          {(sessionData.model_context_label || (sessionData.model_context && sessionData.model_context.length > 0)) && (
            <span
              id="boardroom-model-context-badge"
              className="text-[11px] font-medium px-2.5 py-0.5 rounded-full border bg-amber-500/15 text-amber-200 border-amber-500/35"
            >
              {sessionData.model_context_label || sessionData.model_context?.join(", ")}
            </span>
          )}
        </div>
        {prompt && (
          <span
            id="boardroom-report-prompt"
            className="text-xs text-amber-300/90 max-w-2xl truncate"
            title={prompt}
          >
            Prompt: {prompt}
          </span>
        )}
      </div>

      {synthesis && (
        <p
          id="boardroom-synthesis-text"
          className="text-sm sm:text-[15px] text-slate-100 leading-relaxed bg-[#090D14] border border-slate-800 rounded-lg p-3.5"
        >
          {synthesis}
        </p>
      )}

      {(findings.length > 0 || risks.length > 0 || actions.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 text-xs">
          {findings.length > 0 && (
            <div className="p-3.5 rounded-lg bg-[#090D14] border border-sky-500/30 space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-sky-400 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5" /> Key Findings
              </div>
              <ul className="space-y-1.5 text-slate-200 leading-relaxed">
                {findings.slice(0, 3).map((item, idx) => (
                  <li key={idx}>• {item}</li>
                ))}
              </ul>
            </div>
          )}

          {risks.length > 0 && (
            <div className="p-3.5 rounded-lg bg-[#090D14] border border-rose-500/30 space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-rose-400 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" /> Risks & Mitigations
              </div>
              <ul className="space-y-1.5 text-slate-200 leading-relaxed">
                {risks.slice(0, 3).map((item, idx) => (
                  <li key={idx}>• {item}</li>
                ))}
              </ul>
            </div>
          )}

          {actions.length > 0 && (
            <div className="p-3.5 rounded-lg bg-[#090D14] border border-emerald-500/30 space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-emerald-400 flex items-center gap-1.5">
                <CalendarCheck className="w-3.5 h-3.5" /> 90-Day Action Plan
              </div>
              <ul className="space-y-1.5 text-slate-200 leading-relaxed">
                {actions.slice(0, 3).map((item, idx) => (
                  <li key={idx}>• {item}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
