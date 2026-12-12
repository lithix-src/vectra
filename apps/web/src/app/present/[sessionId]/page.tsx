"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { ArrowLeft, Download, Lock, Monitor, Radio, ShieldCheck } from "lucide-react";
import BoardroomReportSummary from "@/components/BoardroomReportSummary";
import { getErrorMessage, vectraFetch, vectraFetchBlob } from "@/lib/apiClient";
import { CanonicalNodeItem, PresentationSessionData, VariantLens } from "@/types/vectra";

interface BoardroomSyncMessage {
  sessionId: string;
  slideIdx?: number;
  lens?: VariantLens;
}

const LENS_LABELS: Record<VariantLens, string> = {
  c_suite: "Executive",
  cto: "Architect",
  contrarian: "Skeptic",
};

function BoardroomPresentationContent() {
  const params = useParams<{ sessionId: string }>();
  const searchParams = useSearchParams();
  const isPresenterWindow = searchParams.get("role") === "presenter";

  const [sessionData, setSessionData] = useState<PresentationSessionData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [exporting, setExporting] = useState<boolean>(false);
  const [activeLens, setActiveLens] = useState<VariantLens>("c_suite");
  const [activeSlideIdx, setActiveSlideIdx] = useState<number>(0);
  const channelRef = useRef<BroadcastChannel | null>(null);

  useEffect(() => {
    const loadSession = async () => {
      setLoadError(null);
      try {
        const data = await vectraFetch<PresentationSessionData>(`/api/present/${params.sessionId}`);
        setSessionData(data);
        if (data.variant_lens) setActiveLens(data.variant_lens);
      } catch (err) {
        setLoadError(getErrorMessage(err, "Unable to load Boardroom session."));
      }
    };
    loadSession();
  }, [params.sessionId]);

  useEffect(() => {
    if (typeof window === "undefined" || !("BroadcastChannel" in window)) return;
    const bc = new BroadcastChannel("vectra_boardroom_sync");
    channelRef.current = bc;
    bc.onmessage = (event: MessageEvent<BoardroomSyncMessage>) => {
      const msg = event.data;
      if (!msg || msg.sessionId !== params.sessionId) return;
      if (typeof msg.slideIdx === "number") setActiveSlideIdx(msg.slideIdx);
      if (msg.lens) setActiveLens(msg.lens);
    };
    return () => {
      bc.close();
      channelRef.current = null;
    };
  }, [params.sessionId]);

  const handleSelectSlide = useCallback(
    (idx: number) => {
      setActiveSlideIdx(idx);
      channelRef.current?.postMessage({
        sessionId: params.sessionId,
        slideIdx: idx,
      } satisfies BoardroomSyncMessage);
    },
    [params.sessionId]
  );

  const handleSelectLens = useCallback(
    (lens: VariantLens) => {
      setActiveLens(lens);
      channelRef.current?.postMessage({
        sessionId: params.sessionId,
        lens,
      } satisfies BoardroomSyncMessage);
    },
    [params.sessionId]
  );

  const nodes: CanonicalNodeItem[] = sessionData?.nodes || [];
  const focusedNode = nodes[activeSlideIdx] || nodes[0] || null;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (nodes.length === 0) return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        handleSelectSlide((activeSlideIdx + 1) % nodes.length);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        handleSelectSlide((activeSlideIdx - 1 + nodes.length) % nodes.length);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeSlideIdx, nodes.length, handleSelectSlide]);

  const openDualWindowPresenterConsole = () => {
    window.open(
      `/present/${params.sessionId}?role=presenter`,
      "VectraPresenterSpeakerView",
      "width=1100,height=780,menubar=no,toolbar=no,location=no,status=no"
    );
  };

  const handleExportPptx = async () => {
    if (!sessionData) return;
    setExporting(true);
    try {
      const blob = await vectraFetchBlob("/api/export/pptx", {
        method: "POST",
        json: {
          deck_title: sessionData.title || "VECTRA Boardroom Briefing",
          node_ids: (sessionData.nodes || []).map((n: CanonicalNodeItem) => n.id),
          variant_lens: activeLens,
          industry_vertical: sessionData.industry_vertical || "All Verticals",
          copilot_synthesis: sessionData.copilot_synthesis || null,
          report_scheme: sessionData.report_scheme || null,
          report_prompt: sessionData.report_prompt || null,
          key_findings: sessionData.key_findings || [],
          risks: sessionData.risks || [],
          actions_90_day: sessionData.actions_90_day || [],
          model_context: sessionData.model_context || [],
        },
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `VECTRA_Boardroom_${params.sessionId}.pptx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setLoadError(getErrorMessage(err, "Failed to export .pptx slides."));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#090D14] text-slate-100 flex flex-col p-4 sm:p-6">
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
              {sessionData?.title || "VECTRA Executive Boardroom Readout"}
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
                onClick={() => handleSelectLens(lens)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition ${
                  activeLens === lens
                    ? "bg-sky-500 text-slate-950 font-semibold"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {LENS_LABELS[lens]}
              </button>
            ))}
          </div>

          {!isPresenterWindow && (
            <button
              id="open-dual-window-presenter-btn"
              type="button"
              onClick={openDualWindowPresenterConsole}
              className="px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-medium text-amber-300 flex items-center gap-1.5"
            >
              <Monitor className="w-3.5 h-3.5" /> Speaker Window
            </button>
          )}

          <button
            id="boardroom-download-pptx-btn"
            type="button"
            disabled={exporting || !sessionData}
            onClick={handleExportPptx}
            className="px-3 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-semibold text-xs flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> {exporting ? "Exporting..." : "Slides (.pptx)"}
          </button>
        </div>
      </header>

      {loadError && (
        <div
          id="boardroom-error-banner"
          className="mb-4 p-3 rounded-lg bg-rose-950/50 border border-rose-500/40 text-xs text-rose-200"
        >
          {loadError}
        </div>
      )}

      <BoardroomReportSummary sessionData={sessionData} />

      <div className="flex items-center gap-2 overflow-x-auto pb-4 mb-4 border-b border-slate-800/80">
        {nodes.map((n, idx) => (
          <button
            key={n.id}
            id={`boardroom-slide-btn-${idx}`}
            type="button"
            onClick={() => handleSelectSlide(idx)}
            className={`px-3 py-2 rounded-lg border text-left shrink-0 transition ${
              idx === activeSlideIdx
                ? "bg-sky-500/20 border-sky-400 text-sky-200"
                : "bg-[#101722] border-slate-800 text-slate-400 hover:text-slate-200"
            }`}
          >
            <div className="font-mono text-[10px] uppercase">
              Slide {idx + 1} · Score {n.composite_score}
            </div>
            <div className="text-xs font-semibold truncate max-w-[220px]">{n.title}</div>
          </button>
        ))}
      </div>

      {focusedNode && (
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="col-span-1 lg:col-span-7 bg-[#101722] border border-slate-800 rounded-xl p-6 flex flex-col gap-5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-xs font-medium">
                {focusedNode.maturity_stage.replace(/_/g, " ")}
              </span>
              <span className="font-mono text-sm text-sky-400 font-semibold">
                Score {focusedNode.composite_score} ({focusedNode.consultant_weight}x)
              </span>
            </div>

            <h2 className="text-2xl font-semibold text-slate-100 leading-tight">
              {focusedNode.title}
            </h2>

            <div className="p-4 rounded-lg bg-[#090D14] border border-slate-800">
              <div className="text-xs font-semibold text-sky-400 mb-2">
                {LENS_LABELS[activeLens]} Readout
              </div>
              <p className="text-[15px] text-slate-100 leading-relaxed">
                {activeLens === "cto"
                  ? focusedNode.summary_technical
                  : activeLens === "contrarian"
                  ? focusedNode.summary_contrarian
                  : focusedNode.summary_executive}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-[#090D14] border border-amber-500/35">
                <div className="text-[11px] font-semibold text-amber-400 mb-1">Vendor Claim</div>
                <p className="text-slate-300 leading-relaxed">{focusedNode.claim_vendor}</p>
              </div>
              <div className="p-3 rounded-lg bg-[#090D14] border border-rose-500/35">
                <div className="text-[11px] font-semibold text-rose-400 mb-1">Builder Reality</div>
                <p className="text-slate-200 leading-relaxed">{focusedNode.claim_builder}</p>
              </div>
              <div className="p-3 rounded-lg bg-[#090D14] border border-emerald-500/35">
                <div className="text-[11px] font-semibold text-emerald-400 mb-1">
                  Production Proof
                </div>
                <p className="text-slate-100 leading-relaxed">{focusedNode.claim_production}</p>
              </div>
            </div>
          </div>

          <div className="col-span-1 lg:col-span-5 flex flex-col gap-4">
            {isPresenterWindow && (
              <div
                id="presenter-private-field-notes"
                className="bg-amber-950/25 border border-amber-500/50 rounded-xl p-5"
              >
                <div className="flex items-center gap-2 text-xs font-semibold text-amber-400 mb-2">
                  <Lock className="w-4 h-4" /> Private Speaker Field Notes (Hidden on Projection)
                </div>
                <pre className="whitespace-pre-wrap text-xs font-mono text-amber-100 leading-relaxed">
                  {focusedNode.consultant_note || "No private notes recorded for this topic."}
                </pre>
              </div>
            )}

            <div className="bg-[#101722] border border-slate-800 rounded-xl p-5 flex flex-col gap-3">
              <div className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400" /> Verified Primary Evidence
              </div>
              {focusedNode.sources.map((src) => (
                <div
                  key={src.id}
                  className="p-3 rounded-lg bg-[#090D14] border border-slate-800 flex flex-col gap-1.5"
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span
                      className={
                        src.provenance_license === "subscriber_licensed"
                          ? "text-amber-400 font-medium"
                          : "text-emerald-400 font-medium"
                      }
                    >
                      {src.provenance_license === "subscriber_licensed" ? "Subscriber" : "Public"}
                    </span>
                    <span className="font-mono text-slate-400">{src.author_handle}</span>
                  </div>
                  <div className="text-xs font-semibold text-slate-100">{src.source_name}</div>
                  <blockquote className="text-xs text-slate-300 italic border-l-2 border-sky-400 pl-2.5">
                    “{src.exact_quote}”
                  </blockquote>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function BoardroomPresentationPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#090D14] text-slate-400 text-xs flex items-center justify-center">
          Loading VECTRA Boardroom Session...
        </div>
      }
    >
      <BoardroomPresentationContent />
    </Suspense>
  );
}
