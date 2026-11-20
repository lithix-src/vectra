"use client";

import React, { useState } from "react";
import { PlusCircle, X } from "lucide-react";
import { getErrorMessage, vectraFetch } from "@/lib/apiClient";
import { VERTICAL_LIST } from "@/lib/vectraDefaults";

export interface IngestSignalModalProps {
  open: boolean;
  onClose: () => void;
  onSignalIngested: (nodeId?: string, toastMsg?: string) => Promise<void>;
  onTriggerToast: (msg: string) => void;
}

interface IngestClusterResult {
  clustered_into_existing?: boolean;
  node_title?: string;
  cosine_similarity?: number;
  node_id?: string;
}

interface IngestSignalResponse extends IngestClusterResult {
  cluster_result?: IngestClusterResult;
}

export function IngestSignalModal({
  open,
  onClose,
  onSignalIngested,
  onTriggerToast,
}: IngestSignalModalProps) {
  const [ingestSubmitting, setIngestSubmitting] = useState<boolean>(false);
  const [ingestTitle, setIngestTitle] = useState<string>(
    "Deterministic Temporal DAGs & vLLM Grammar Masking in Tier-1 AML"
  );
  const [ingestQuote, setIngestQuote] = useState<string>(
    "Production audit across 14M wire settlements confirmed 61% manual review reduction with zero ungrounded tool invocations when combining Temporal state graphs with Outlines JSON-schema decoding."
  );
  const [ingestUrl, setIngestUrl] = useState<string>(
    "https://stratechery.com/2026/deterministic-banking-agents-audit/"
  );
  const [ingestSourceName, setIngestSourceName] = useState<string>(
    "Stratechery Executive Dispatch (Field Telemetry)"
  );
  const [ingestLicense, setIngestLicense] = useState<"subscriber_licensed" | "public">(
    "subscriber_licensed"
  );
  const [ingestVisibility, setIngestVisibility] = useState<
    "user_private" | "org_private" | "global"
  >("user_private");
  const [ingestVertical, setIngestVertical] = useState<string>("Financial Services");

  if (!open) return null;

  const handleIngestCustomSignal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ingestTitle.trim() || !ingestQuote.trim()) return;
    setIngestSubmitting(true);
    try {
      const data = await vectraFetch<IngestSignalResponse>("/api/signals/ingest", {
        method: "POST",
        json: {
          title: ingestTitle.trim(),
          exact_quote: ingestQuote.trim(),
          direct_url: ingestUrl.trim() || "https://sec.gov/edgar",
          source_type: ingestLicense === "subscriber_licensed" ? "newsletter" : "eng_blog",
          source_name: ingestSourceName.trim() || "VECTRA Field Dispatch",
          author_handle: "@erik_vectra_ai",
          authority_tier: 1,
          provenance_license: ingestLicense,
          visibility: ingestVisibility,
          industry_verticals: [ingestVertical],
        },
      });
      const clusterResult = data.cluster_result || data;
      const actionLabel = clusterResult?.clustered_into_existing
        ? `Clustered into existing Canonical Node "${clusterResult.node_title}" (cosine ${clusterResult.cosine_similarity})`
        : `Created new Canonical Node "${clusterResult?.node_title || ingestTitle}"`;
      await onSignalIngested(clusterResult?.node_id, `Ingested Signal: ${actionLabel}`);
      onClose();
    } catch (err) {
      onTriggerToast(`Failed to ingest signal: ${getErrorMessage(err)}`);
    } finally {
      setIngestSubmitting(false);
    }
  };

  return (
    <div
      id="ingest-signal-modal"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-[#101722] border border-sky-500/40 rounded-lg shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3 bg-[#0D131F]">
          <div className="flex items-center gap-2">
            <PlusCircle className="w-4 h-4 text-sky-400" />
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-100">
              Ingest Primary Intelligence Signal (14-Day Canonical Clustering)
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-200 p-1 rounded bg-slate-800/80"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <form onSubmit={handleIngestCustomSignal} className="p-4 space-y-3 text-xs">
          <div>
            <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">
              Signal / Topic Title
            </label>
            <input
              id="ingest-signal-title-input"
              type="text"
              required
              value={ingestTitle}
              onChange={(e) => setIngestTitle(e.target.value)}
              className="w-full bg-[#090D14] border border-slate-700 focus:border-sky-400 rounded px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">
              Verbatim Pull-Quote (`exact_quote`)
            </label>
            <textarea
              id="ingest-signal-quote-input"
              rows={3}
              required
              value={ingestQuote}
              onChange={(e) => setIngestQuote(e.target.value)}
              className="w-full bg-[#090D14] border border-slate-700 focus:border-sky-400 rounded px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none leading-relaxed"
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">
                Primary Source Name
              </label>
              <input
                id="ingest-signal-source-input"
                type="text"
                required
                value={ingestSourceName}
                onChange={(e) => setIngestSourceName(e.target.value)}
                className="w-full bg-[#090D14] border border-slate-700 focus:border-sky-400 rounded px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">
                Direct Verification URL
              </label>
              <input
                id="ingest-signal-url-input"
                type="url"
                required
                value={ingestUrl}
                onChange={(e) => setIngestUrl(e.target.value)}
                className="w-full bg-[#090D14] border border-slate-700 focus:border-sky-400 rounded px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">
                Provenance License
              </label>
              <select
                id="ingest-signal-license-select"
                value={ingestLicense}
                onChange={(e) =>
                  setIngestLicense(e.target.value as "subscriber_licensed" | "public")
                }
                className="w-full bg-[#090D14] border border-slate-700 rounded px-2 py-1.5 text-xs font-mono text-slate-100"
              >
                <option value="subscriber_licensed">subscriber_licensed</option>
                <option value="public">public</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">
                RLS Visibility Scope
              </label>
              <select
                id="ingest-signal-visibility-select"
                value={ingestVisibility}
                onChange={(e) =>
                  setIngestVisibility(e.target.value as "user_private" | "org_private" | "global")
                }
                className="w-full bg-[#090D14] border border-slate-700 rounded px-2 py-1.5 text-xs font-mono text-slate-100"
              >
                <option value="user_private">user_private</option>
                <option value="org_private">org_private</option>
                <option value="global">global</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">
                Industry Vertical
              </label>
              <select
                id="ingest-signal-vertical-select"
                value={ingestVertical}
                onChange={(e) => setIngestVertical(e.target.value)}
                className="w-full bg-[#090D14] border border-slate-700 rounded px-2 py-1.5 text-xs font-mono text-slate-100"
              >
                {VERTICAL_LIST.filter((v) => v !== "All Verticals").map((vert) => (
                  <option key={vert} value={vert}>
                    {vert}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-xs font-mono text-slate-300"
            >
              Cancel
            </button>
            <button
              id="submit-ingest-signal-btn"
              type="submit"
              disabled={ingestSubmitting}
              className="px-4 py-1.5 rounded bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs font-mono uppercase tracking-wider"
            >
              {ingestSubmitting ? "Clustering (Cosine > 0.84)..." : "Ingest & Cluster Signal"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default IngestSignalModal;
