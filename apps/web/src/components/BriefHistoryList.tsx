"use client";

import React from "react";
import { Clock, History, Trash2 } from "lucide-react";
import { formatBriefLensTag, summarizeBriefQuestion } from "@/lib/briefHistory";
import { formatRelativeFreshness } from "@/lib/knowledgeSort";
import { SavedBriefItem } from "@/types/vectra";

interface BriefHistoryListProps {
  items: SavedBriefItem[];
  activeBriefId: string | null;
  onSelectBrief: (item: SavedBriefItem) => void;
  onDeleteBrief: (briefId: string) => void;
}

export default function BriefHistoryList({
  items,
  activeBriefId,
  onSelectBrief,
  onDeleteBrief,
}: BriefHistoryListProps) {
  return (
    <div
      id="brief-history-panel"
      className="mb-3 bg-[#101722] border border-slate-800/90 rounded-lg p-2.5 space-y-2"
    >
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-semibold text-slate-200 flex items-center gap-1.5">
          <History className="w-3.5 h-3.5 text-sky-400" />
          <span>Saved Agent Briefs</span>
        </span>
        <span className="text-[10.5px] text-slate-500">{items.length} saved</span>
      </div>

      {items.length === 0 ? (
        <div className="text-[11px] text-slate-400 py-2 px-1">
          No saved briefs yet. Ask the Agent below to build your first synthesis.
        </div>
      ) : (
        <div className="space-y-1.5 max-h-52 overflow-y-auto pr-0.5">
          {items.map((item) => {
            const isActive = activeBriefId === item.brief_id;
            const parsedMs = Date.parse(item.created_at || "");
            const ageLabel = Number.isFinite(parsedMs) ? formatRelativeFreshness(parsedMs) : "";
            return (
              <div
                key={item.brief_id}
                id={`brief-history-item-${item.brief_id}`}
                className={`rounded-md border p-2 transition flex items-start justify-between gap-2 ${
                  isActive
                    ? "bg-sky-950/35 border-sky-400/60"
                    : "bg-[#090D14] border-slate-800 hover:border-slate-700"
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectBrief(item)}
                  className="flex-1 min-w-0 text-left space-y-1"
                >
                  <div className="text-[11.5px] font-medium text-slate-100 leading-snug">
                    {summarizeBriefQuestion(item.question)}
                  </div>
                  <div className="flex items-center gap-2 text-[10px] text-slate-400">
                    <span className="px-1.5 py-0.5 rounded bg-slate-800/90 text-sky-300">
                      {formatBriefLensTag(item.variant_lens)}
                    </span>
                    <span>{item.node_ids.length} topics</span>
                    {ageLabel && (
                      <span className="inline-flex items-center gap-0.5 font-mono text-slate-500">
                        <Clock className="w-2.5 h-2.5" />
                        <span>{ageLabel}</span>
                      </span>
                    )}
                  </div>
                </button>
                <button
                  id={`delete-brief-history-${item.brief_id}`}
                  type="button"
                  onClick={() => onDeleteBrief(item.brief_id)}
                  title="Delete saved brief"
                  className="p-1 rounded text-slate-500 hover:text-rose-300 hover:bg-slate-800 shrink-0 transition"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
