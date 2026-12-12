"use client";

import React from "react";
import { ExternalLink, ShieldCheck } from "lucide-react";
import { CopilotCitationRef } from "@/types/vectra";

interface CopilotCitationsDisclosureProps {
  citations: CopilotCitationRef[];
}

export default function CopilotCitationsDisclosure({
  citations,
}: CopilotCitationsDisclosureProps) {
  return (
    <details className="bg-[#111927] border border-slate-800/90 rounded-lg p-3 text-xs group">
      <summary className="cursor-pointer list-none flex items-center justify-between text-[11px] text-slate-300 font-medium">
        <span className="flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          <span>Verified Citations ({citations.length} Sources)</span>
        </span>
        <span className="text-[10px] font-mono text-sky-400 group-open:rotate-180 transition">
          ▾
        </span>
      </summary>
      <div className="mt-2 pt-2 border-t border-slate-800 space-y-1.5">
        {citations.map((cit) => (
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
  );
}
