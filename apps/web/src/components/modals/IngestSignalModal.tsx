"use client";

import React, { useState } from "react";
import { PlusCircle, X } from "lucide-react";
import { DEFAULT_TENANT_USER_ID, getErrorMessage, vectraFetch } from "@/lib/apiClient";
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
  const [ingestTitle, setIngestTitle] = useState<string>("");
  const [ingestQuote, setIngestQuote] = useState<string>("");
  const [ingestUrl, setIngestUrl] = useState<string>("");
  const [ingestSourceName, setIngestSourceName] = useState<string>("");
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
    if (!ingestTitle.trim() || !ingestQuote.trim() || !ingestUrl.trim() || !ingestSourceName.trim()) {
      return;
    }
    setIngestSubmitting(true);
    try {
      const data = await vectraFetch<IngestSignalResponse>("/api/signals/ingest", {
        method: "POST",
        json: {
          title: ingestTitle.trim(),
          exact_quote: ingestQuote.trim(),
          direct_url: ingestUrl.trim(),
          source_type: ingestLicense === "subscriber_licensed" ? "newsletter" : "eng_blog",
          source_name: ingestSourceName.trim(),
          author_handle: `@${DEFAULT_TENANT_USER_ID}`,
          authority_tier: 1,
          provenance_license: ingestLicense,
          visibility: ingestVisibility,
          industry_verticals: [ingestVertical],
        },
      });
      const clusterResult = data.cluster_result || data;
      const actionLabel = clusterResult?.clustered_into_existing
        ? `Merged into "${clusterResult.node_title}" (similarity ${clusterResult.cosine_similarity})`
        : `Created topic "${clusterResult?.node_title || ingestTitle}"`;
      setIngestTitle("");
      setIngestQuote("");
      setIngestUrl("");
      setIngestSourceName("");
      await onSignalIngested(clusterResult?.node_id, `Knowledge added: ${actionLabel}`);
      onClose();
    } catch (err) {
      onTriggerToast(`Failed to add knowledge: ${getErrorMessage(err)}`);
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
        className="w-full max-w-xl bg-[#101722] border border-sky-500/40 rounded-xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5 bg-[#0D131F]">
          <div className="flex items-center gap-2">
            <PlusCircle className="w-4 h-4 text-sky-400" />
            <h3 className="text-sm font-semibold text-slate-100">Add Knowledge Entry</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-200 p-1 rounded-md hover:bg-slate-800 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleIngestCustomSignal} className="p-5 space-y-3.5 text-xs">
          <div>
            <label
              htmlFor="ingest-signal-title-input"
              className="block text-[11px] font-medium text-slate-300 mb-1"
            >
              Topic or Signal Title
            </label>
            <input
              id="ingest-signal-title-input"
              type="text"
              required
              value={ingestTitle}
              onChange={(e) => setIngestTitle(e.target.value)}
              placeholder="e.g. Disaggregated vLLM Prefill/Decode Production Benchmark"
              className="w-full bg-[#090D14] border border-slate-700 focus:border-sky-400 rounded-md px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="ingest-signal-quote-input"
              className="block text-[11px] font-medium text-slate-300 mb-1"
            >
              Key Quote or Finding
            </label>
            <textarea
              id="ingest-signal-quote-input"
              rows={3}
              required
              value={ingestQuote}
              onChange={(e) => setIngestQuote(e.target.value)}
              placeholder="Paste the verified verbatim quote, filing excerpt, or field metric..."
              className="w-full bg-[#090D14] border border-slate-700 focus:border-sky-400 rounded-md px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none leading-relaxed"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="ingest-signal-source-input"
                className="block text-[11px] font-medium text-slate-300 mb-1"
              >
                Source Publication
              </label>
              <input
                id="ingest-signal-source-input"
                type="text"
                required
                value={ingestSourceName}
                onChange={(e) => setIngestSourceName(e.target.value)}
                placeholder="e.g. SEC Form 8-K, Engineering Blog, Newsletter"
                className="w-full bg-[#090D14] border border-slate-700 focus:border-sky-400 rounded-md px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="ingest-signal-url-input"
                className="block text-[11px] font-medium text-slate-300 mb-1"
              >
                Source URL
              </label>
              <input
                id="ingest-signal-url-input"
                type="url"
                required
                value={ingestUrl}
                onChange={(e) => setIngestUrl(e.target.value)}
                placeholder="https://..."
                className="w-full bg-[#090D14] border border-slate-700 focus:border-sky-400 rounded-md px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="ingest-signal-license-select"
                className="block text-[11px] font-medium text-slate-300 mb-1"
              >
                Source Type
              </label>
              <select
                id="ingest-signal-license-select"
                value={ingestLicense}
                onChange={(e) =>
                  setIngestLicense(e.target.value as "subscriber_licensed" | "public")
                }
                className="w-full bg-[#090D14] border border-slate-700 rounded-md px-2.5 py-2 text-xs text-slate-100"
              >
                <option value="subscriber_licensed">Subscriber</option>
                <option value="public">Public</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="ingest-signal-visibility-select"
                className="block text-[11px] font-medium text-slate-300 mb-1"
              >
                Visibility
              </label>
              <select
                id="ingest-signal-visibility-select"
                value={ingestVisibility}
                onChange={(e) =>
                  setIngestVisibility(e.target.value as "user_private" | "org_private" | "global")
                }
                className="w-full bg-[#090D14] border border-slate-700 rounded-md px-2.5 py-2 text-xs text-slate-100"
              >
                <option value="user_private">Private (Only Me)</option>
                <option value="org_private">Organization</option>
                <option value="global">Global</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="ingest-signal-vertical-select"
                className="block text-[11px] font-medium text-slate-300 mb-1"
              >
                Sector
              </label>
              <select
                id="ingest-signal-vertical-select"
                value={ingestVertical}
                onChange={(e) => setIngestVertical(e.target.value)}
                className="w-full bg-[#090D14] border border-slate-700 rounded-md px-2.5 py-2 text-xs text-slate-100"
              >
                {VERTICAL_LIST.filter((v) => v !== "All Verticals").map((vert) => (
                  <option key={vert} value={vert}>
                    {vert}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-300 transition"
            >
              Cancel
            </button>
            <button
              id="submit-ingest-signal-btn"
              type="submit"
              disabled={ingestSubmitting}
              className="px-4 py-1.5 rounded-md bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-semibold text-xs transition"
            >
              {ingestSubmitting ? "Saving & Matching..." : "Save to Knowledge Base"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default IngestSignalModal;
