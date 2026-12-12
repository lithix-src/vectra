"use client";

import { useCallback, useMemo, useState } from "react";
import { getErrorMessage, vectraFetch } from "@/lib/apiClient";
import { deriveReportTitle, removeSavedReport, upsertSavedReport } from "@/lib/savedReports";
import {
  CopilotStructuredResponse,
  ReportScheme,
  SavedReportItem,
  VariantLens,
} from "@/types/vectra";

interface ReportsHookDeps {
  activeVertical: string;
  variantLens: VariantLens;
  activeModelContext: string[];
  triggerToast: (msg: string) => void;
}

interface ReportsListPayload {
  items?: SavedReportItem[];
}

export function useVectraReports({
  activeVertical,
  variantLens,
  activeModelContext,
  triggerToast,
}: ReportsHookDeps) {
  const [savedReports, setSavedReports] = useState<SavedReportItem[]>([]);
  const [activeReportId, setActiveReportId] = useState<string | null>(null);
  const [reportSaving, setReportSaving] = useState<boolean>(false);
  const [reportRegenerating, setReportRegenerating] = useState<boolean>(false);

  const activeReport = useMemo(
    () => savedReports.find((r) => r.report_id === activeReportId) || null,
    [savedReports, activeReportId]
  );

  const fetchSavedReports = useCallback(async () => {
    try {
      const payload = await vectraFetch<ReportsListPayload>("/api/reports?limit=30");
      setSavedReports(Array.isArray(payload.items) ? payload.items : []);
    } catch {
      /* Non-blocking on initial workspace load */
    }
  }, []);

  const handleSaveReport = useCallback(
    async (opts: {
      title?: string;
      prompt: string;
      nodeIds: string[];
      reportScheme?: ReportScheme;
      modelContext?: string[];
      synthesis?: CopilotStructuredResponse | null;
    }): Promise<SavedReportItem | null> => {
      const prompt = opts.prompt.trim();
      if (!prompt) return null;
      setReportSaving(true);
      try {
        const created = await vectraFetch<SavedReportItem>("/api/reports", {
          method: "POST",
          json: {
            title: (opts.title || "").trim() || deriveReportTitle(prompt),
            prompt,
            report_scheme: opts.reportScheme || "custom",
            variant_lens: variantLens,
            industry_vertical: activeVertical,
            node_ids: opts.nodeIds,
            model_context: opts.modelContext ?? activeModelContext,
            synthesis: opts.synthesis || null,
          },
        });
        setSavedReports((prev) => upsertSavedReport(prev, created));
        setActiveReportId(created.report_id);
        triggerToast(`Saved report "${created.title}"`);
        return created;
      } catch (err) {
        triggerToast(`Failed to save report: ${getErrorMessage(err)}`);
        return null;
      } finally {
        setReportSaving(false);
      }
    },
    [activeVertical, variantLens, activeModelContext, triggerToast]
  );

  const handleUpdateReport = useCallback(
    async (
      reportId: string,
      patch: {
        title?: string;
        prompt?: string;
        reportScheme?: ReportScheme;
        variantLens?: VariantLens;
        nodeIds?: string[];
        modelContext?: string[];
        regenerate?: boolean;
      }
    ): Promise<SavedReportItem | null> => {
      const isRegen = Boolean(patch.regenerate);
      if (isRegen) setReportRegenerating(true);
      else setReportSaving(true);
      try {
        const updated = await vectraFetch<SavedReportItem>(
          `/api/reports/${encodeURIComponent(reportId)}`,
          {
            method: "PATCH",
            json: {
              title: patch.title,
              prompt: patch.prompt,
              report_scheme: patch.reportScheme,
              variant_lens: patch.variantLens,
              node_ids: patch.nodeIds,
              model_context: patch.modelContext,
              regenerate: isRegen,
            },
          }
        );
        setSavedReports((prev) => upsertSavedReport(prev, updated));
        setActiveReportId(updated.report_id);
        triggerToast(
          isRegen
            ? `Regenerated report "${updated.title}" with latest knowledge`
            : `Updated report "${updated.title}"`
        );
        return updated;
      } catch (err) {
        triggerToast(`Failed to update report: ${getErrorMessage(err)}`);
        return null;
      } finally {
        setReportSaving(false);
        setReportRegenerating(false);
      }
    },
    [triggerToast]
  );

  const handleDeleteSavedReport = useCallback(
    async (reportId: string) => {
      try {
        await vectraFetch(`/api/reports/${encodeURIComponent(reportId)}`, {
          method: "DELETE",
        });
        setSavedReports((prev) => removeSavedReport(prev, reportId));
        setActiveReportId((prev) => (prev === reportId ? null : prev));
        triggerToast("Deleted saved report");
      } catch (err) {
        triggerToast(`Failed to delete report: ${getErrorMessage(err)}`);
      }
    },
    [triggerToast]
  );

  return {
    savedReports,
    activeReportId,
    setActiveReportId,
    activeReport,
    reportSaving,
    reportRegenerating,
    fetchSavedReports,
    handleSaveReport,
    handleUpdateReport,
    handleDeleteSavedReport,
  };
}
