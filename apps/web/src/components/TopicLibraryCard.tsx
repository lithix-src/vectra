"use client";

import React, { useEffect, useRef, useState } from "react";
import { BookOpen, ChevronDown, Clock, ShieldCheck } from "lucide-react";
import { NodeContextMatchResult } from "@/lib/contextMatcher";
import { formatRelativeFreshness, getLatestSourceTimestamp } from "@/lib/knowledgeSort";
import { CanonicalNodeItem } from "@/types/vectra";

interface TopicLibraryCardProps {
  node: CanonicalNodeItem;
  isSelected: boolean;
  match?: NodeContextMatchResult;
  contextQuery: string;
  showOpenArticleAction: boolean;
  matchedModelLabels?: string[];
  summaryText: string;
  onSelect: () => void;
  onOpenArticle?: () => void;
}

const MATURITY_BADGE: Record<string, { label: string; cls: string }> = {
  production_scale: {
    label: "Production",
    cls: "bg-emerald-500/15 text-emerald-300 border-emerald-500/35",
  },
  pilot: {
    label: "Pilot",
    cls: "bg-sky-500/15 text-sky-300 border-sky-500/35",
  },
  research: {
    label: "Research",
    cls: "bg-amber-500/15 text-amber-300 border-amber-500/35",
  },
};

export default function TopicLibraryCard({
  node,
  isSelected,
  match,
  contextQuery,
  showOpenArticleAction,
  matchedModelLabels = [],
  summaryText,
  onSelect,
  onOpenArticle,
}: TopicLibraryCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [manualExpand, setManualExpand] = useState(false);
  const isExpanded = isSelected && (showOpenArticleAction || manualExpand);
  const showQueryMatch = contextQuery.trim().length > 0 && match?.primarySnippet;
  const freshness = formatRelativeFreshness(getLatestSourceTimestamp(node));
  const maturity = MATURITY_BADGE[node.maturity_stage] || MATURITY_BADGE.pilot;

  useEffect(() => {
    if (!isSelected) setManualExpand(false);
    if (isSelected && cardRef.current) {
      cardRef.current.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }, [isSelected]);

  return (
    <div
      ref={cardRef}
      id={`snap-node-card-${node.slug}`}
      role="button"
      tabIndex={0}
      aria-expanded={isExpanded}
      data-expanded={isExpanded ? "true" : "false"}
      onClick={onSelect}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect();
        }
      }}
      className={`w-full text-left p-3 rounded-lg border transition space-y-2 cursor-pointer focus:outline-none focus:ring-1 focus:ring-sky-400/70 ${
        isSelected
          ? "bg-sky-950/35 border-sky-400/75 shadow-sm"
          : "bg-[#090D14]/80 border-slate-800/80 hover:border-slate-700 hover:bg-[#101722]"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-[13px] font-semibold text-slate-100 leading-snug">
          {node.title}
        </span>
        <span
          className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-800/90 text-sky-300 shrink-0 whitespace-nowrap"
          title="Composite Signal Score (Base Signal + Verified Source Authority + Graph Centrality × Priority Weight)"
        >
          {isSelected ? `Score ${Math.round(node.composite_score)}` : Math.round(node.composite_score)}
        </span>
      </div>

      {isExpanded ? (
        <div id={`expanded-topic-body-${node.slug}`} className="space-y-2.5 pt-0.5">
          <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
            <span className={`px-1.5 py-0.5 rounded border font-medium ${maturity.cls}`}>
              {maturity.label}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-[#090D14] border border-slate-800 text-slate-300 font-mono">
              {node.consultant_weight.toFixed(1)}x weight
            </span>
            <span className="inline-flex items-center gap-1 text-slate-400">
              <ShieldCheck className="w-3 h-3 text-emerald-400" />
              {node.sources.length} sources
            </span>
          </div>

          <p className="text-xs text-slate-200 leading-relaxed whitespace-normal">
            {summaryText}
          </p>

          {showQueryMatch && match?.primarySnippet && (
            <div className="rounded bg-emerald-950/30 border border-emerald-500/30 px-2.5 py-1.5 text-[11px] text-slate-200 leading-relaxed">
              <strong className="text-emerald-300 mr-1">{match.primarySnippet.facet}:</strong>
              {match.primarySnippet.excerpt}
            </div>
          )}

          {node.claim_production && (
            <div className="rounded bg-[#090D14] border border-slate-800/90 px-2.5 py-2 space-y-0.5">
              <div className="text-[10px] font-semibold uppercase tracking-wide text-emerald-400">
                Production Proof
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed whitespace-normal">
                {node.claim_production}
              </p>
            </div>
          )}

          {node.industry_verticals.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {node.industry_verticals.map((vert) => (
                <span
                  key={vert}
                  className="text-[10px] px-1.5 py-0.5 rounded bg-[#090D14] border border-slate-800 text-slate-400"
                >
                  {vert}
                </span>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800/80 text-[10.5px] text-slate-400">
            {freshness ? (
              <span className="inline-flex items-center gap-1 font-mono">
                <Clock className="w-2.5 h-2.5" />
                <span>Updated {freshness}</span>
              </span>
            ) : (
              <span />
            )}
            {showOpenArticleAction && onOpenArticle && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenArticle();
                }}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/40 text-sky-200 font-medium transition"
              >
                <BookOpen className="w-3 h-3" />
                <span>Open Article</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          <p className="text-[11.5px] text-slate-400 line-clamp-2 leading-relaxed">
            {showQueryMatch ? (
              <>
                <strong className="text-emerald-400 mr-1">{match.primarySnippet!.facet}:</strong>
                {match.primarySnippet!.excerpt}
              </>
            ) : (
              summaryText
            )}
          </p>

          <div className="flex items-center justify-between gap-2 pt-0.5 text-[10.5px] text-slate-500">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="truncate">{node.industry_verticals[0] || "Enterprise AI"}</span>
              {matchedModelLabels.length > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-[9.5px] text-emerald-300 truncate max-w-[125px]">
                  {matchedModelLabels.slice(0, 2).join(" · ")}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {isSelected && !showOpenArticleAction && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setManualExpand(true);
                  }}
                  className="inline-flex items-center gap-0.5 text-[10px] text-sky-400 hover:text-sky-300"
                >
                  <span>Preview</span>
                  <ChevronDown className="w-2.5 h-2.5" />
                </button>
              )}
              {freshness && (
                <span className="inline-flex items-center gap-1 font-mono">
                  <Clock className="w-2.5 h-2.5" />
                  <span>{freshness}</span>
                </span>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
