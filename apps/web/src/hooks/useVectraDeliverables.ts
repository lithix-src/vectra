"use client";

import { Dispatch, SetStateAction, useCallback, useState } from "react";
import { getErrorMessage, vectraFetch, vectraFetchBlob } from "@/lib/apiClient";
import { removeBriefFromHistory } from "@/lib/briefHistory";
import {
  CanonicalNodeItem,
  CopilotStructuredResponse,
  SavedBriefItem,
  SavedReportItem,
  VariantLens,
} from "@/types/vectra";

interface DeliverablesDeps {
  nodes: CanonicalNodeItem[];
  visibleNodes: CanonicalNodeItem[];
  activeVertical: string;
  variantLens: VariantLens;
  lassoNodeIds: string[];
  activeReport?: SavedReportItem | null;
  setLassoNodeIds: Dispatch<SetStateAction<string[]>>;
  fetchWorkspaceData: (verticalOverride?: string, preserveSelection?: boolean) => Promise<void>;
  triggerToast: (msg: string) => void;
}

interface CypherQueryPayload {
  open_cypher_sql?: string;
  graph_name?: string;
}

interface PresentSessionPayload {
  session_id: string;
}

interface BriefHistoryPayload {
  items?: SavedBriefItem[];
}

const DEFAULT_COPILOT_QUESTION = "";

export function useVectraDeliverables({
  nodes,
  visibleNodes,
  activeVertical,
  variantLens,
  lassoNodeIds,
  activeReport,
  setLassoNodeIds,
  fetchWorkspaceData,
  triggerToast,
}: DeliverablesDeps) {
  const [cypherModalOpen, setCypherModalOpen] = useState<boolean>(false);
  const [cypherSql, setCypherSql] = useState<string>("");
  const [cypherGraphName, setCypherGraphName] = useState<string>("vectra_knowledge_graph");
  const [cypherLoading, setCypherLoading] = useState<boolean>(false);

  const [copilotQuestion, setCopilotQuestion] = useState<string>(DEFAULT_COPILOT_QUESTION);
  const [lastExecutedQuestion, setLastExecutedQuestion] = useState<string>("");
  const [copilotLoading, setCopilotLoading] = useState<boolean>(false);
  const [copilotResponse, setCopilotResponse] = useState<CopilotStructuredResponse | null>(null);
  const [briefHistory, setBriefHistory] = useState<SavedBriefItem[]>([]);
  const [activeBriefId, setActiveBriefId] = useState<string | null>(null);
  const [pptxDownloading, setPptxDownloading] = useState<boolean>(false);
  const [briefDownloading, setBriefDownloading] = useState<boolean>(false);

  const fetchBriefHistory = useCallback(async () => {
    try {
      const payload = await vectraFetch<BriefHistoryPayload>("/api/copilot/history?limit=15");
      setBriefHistory(Array.isArray(payload.items) ? payload.items : []);
    } catch {
      /* History is non-blocking on initial workspace load */
    }
  }, []);

  const handleSelectSavedBrief = useCallback(
    (item: SavedBriefItem) => {
      setCopilotResponse(item.response);
      setActiveBriefId(item.brief_id);
      if (item.node_ids.length > 0) setLassoNodeIds(item.node_ids);
      triggerToast(`Loaded saved brief (${item.node_ids.length} topics)`);
    },
    [setLassoNodeIds, triggerToast]
  );

  const handleDeleteSavedBrief = useCallback(
    async (briefId: string) => {
      try {
        await vectraFetch(`/api/copilot/history/${encodeURIComponent(briefId)}`, {
          method: "DELETE",
        });
        setBriefHistory((prev) => removeBriefFromHistory(prev, briefId));
        setActiveBriefId((prev) => (prev === briefId ? null : prev));
        triggerToast("Removed brief from saved history");
      } catch (err) {
        triggerToast(`Failed to delete brief: ${getErrorMessage(err)}`);
      }
    },
    [triggerToast]
  );

  const handleRunCopilotQuery = async (questionOverride?: string) => {
    const activeQuestion = (questionOverride ?? copilotQuestion).trim();
    if (!activeQuestion) return;
    setCopilotLoading(true);
    try {
      const sourcePool = visibleNodes.length > 0 ? visibleNodes : nodes;
      const targetIds =
        lassoNodeIds.length > 0 ? lassoNodeIds : sourcePool.slice(0, 4).map((n) => n.id);
      if (lassoNodeIds.length === 0) setLassoNodeIds(targetIds);

      const data = await vectraFetch<CopilotStructuredResponse>("/api/copilot/query", {
        method: "POST",
        json: {
          node_ids: targetIds,
          question: activeQuestion,
          variant_lens: variantLens,
          industry_vertical: activeVertical,
        },
      });
      setCopilotResponse(data);
      setLastExecutedQuestion(activeQuestion);
      setActiveBriefId(null);
      await fetchBriefHistory();
      triggerToast(
        `Agent brief ready: ${data.subgraph_node_count} topics & ${data.citations_used.length} verified sources`
      );
    } catch (err) {
      triggerToast(`Agent synthesis failed: ${getErrorMessage(err)}`);
    } finally {
      setCopilotLoading(false);
    }
  };

  const downloadDeliverable = async (
    endpoint: string,
    filename: string,
    setBusy: (b: boolean) => void,
    reportOverride?: SavedReportItem | null
  ) => {
    setBusy(true);
    try {
      const report = reportOverride ?? activeReport ?? null;
      const sourcePool = visibleNodes.length > 0 ? visibleNodes : nodes;
      const targetIds =
        report && report.node_ids.length > 0
          ? report.node_ids
          : lassoNodeIds.length > 0
          ? lassoNodeIds
          : sourcePool.slice(0, 5).map((n) => n.id);
      const safeFile = report
        ? `${report.title.replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "").slice(0, 48) || "VECTRA_Report"}${
            filename.endsWith(".md") ? ".md" : ".pptx"
          }`
        : filename;
      const blob = await vectraFetchBlob(endpoint, {
        method: "POST",
        json: {
          deck_title: report ? report.title : `VECTRA Executive Readout — ${activeVertical}`,
          node_ids: targetIds,
          variant_lens: report ? report.variant_lens : variantLens,
          industry_vertical: report ? report.industry_vertical : activeVertical,
          copilot_synthesis: report
            ? report.synthesis.executive_answer
            : copilotResponse?.executive_answer || null,
          report_prompt: report ? report.prompt : lastExecutedQuestion || null,
          key_findings: report
            ? report.synthesis.architectural_implications
            : copilotResponse?.architectural_implications || [],
          risks: report
            ? report.synthesis.contrarian_risks
            : copilotResponse?.contrarian_risks || [],
          actions_90_day: report
            ? report.synthesis.recommended_90_day_actions
            : copilotResponse?.recommended_90_day_actions || [],
        },
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = safeFile;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      triggerToast(`Downloaded ${safeFile} (${(blob.size / 1024).toFixed(1)} KB)`);
    } catch (err) {
      triggerToast(`Failed to export ${filename}: ${getErrorMessage(err)}`);
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadPptx = (reportOverride?: SavedReportItem | null) =>
    downloadDeliverable(
      "/api/export/pptx",
      `VECTRA_Executive_Readout_${variantLens.toUpperCase()}.pptx`,
      setPptxDownloading,
      reportOverride
    );

  const handleDownloadBriefMarkdown = (reportOverride?: SavedReportItem | null) =>
    downloadDeliverable(
      "/api/export/brief",
      "VECTRA_Executive_Brief.md",
      setBriefDownloading,
      reportOverride
    );

  const handleOpenCypherModal = async () => {
    setCypherModalOpen(true);
    setCypherLoading(true);
    try {
      const data = await vectraFetch<CypherQueryPayload>(
        `/api/graph/cypher?vertical=${encodeURIComponent(activeVertical)}`
      );
      setCypherSql(data.open_cypher_sql || "");
      setCypherGraphName(data.graph_name || "vectra_knowledge_graph");
    } catch (err) {
      triggerToast(`Failed to load OpenCypher query: ${getErrorMessage(err)}`);
    } finally {
      setCypherLoading(false);
    }
  };

  const handleLaunchBoardroomMode = async (reportOverride?: SavedReportItem | null) => {
    try {
      const report = reportOverride ?? activeReport ?? null;
      const sourcePool = visibleNodes.length > 0 ? visibleNodes : nodes;
      const targetIds =
        report && report.node_ids.length > 0
          ? report.node_ids
          : lassoNodeIds.length > 0
          ? lassoNodeIds
          : sourcePool.map((n) => n.id);
      const session = await vectraFetch<PresentSessionPayload>("/api/present/session", {
        method: "POST",
        json: {
          title: report ? report.title : `VECTRA Boardroom Briefing — ${activeVertical}`,
          node_ids: targetIds,
          variant_lens: report ? report.variant_lens : variantLens,
          industry_vertical: report ? report.industry_vertical : activeVertical,
          copilot_synthesis: report
            ? report.synthesis.executive_answer
            : copilotResponse?.executive_answer || null,
        },
      });
      window.location.href = `/present/${session.session_id}`;
    } catch (err) {
      triggerToast(`Unable to launch Boardroom Mode: ${getErrorMessage(err)}`);
    }
  };

  const handleRefreshIntegration = async (provider: string) => {
    try {
      await vectraFetch(`/api/integrations/${provider}/refresh`, { method: "POST" });
      await fetchWorkspaceData(activeVertical, true);
      triggerToast(
        `Temporal Worker decrypted & rotated ${provider} credentials in-memory (Status: HEALTHY)`
      );
    } catch (err) {
      triggerToast(`Credential rotation failed for ${provider}: ${getErrorMessage(err)}`);
    }
  };

  const handleSimulateInboundNewsletter = async () => {
    try {
      await vectraFetch("/api/webhooks/inbound-email", {
        method: "POST",
        json: {
          recipient: "intel+erik@ingest.vectra.ai",
          sender_publication: "Stratechery Executive Dispatch",
          author_handle: "@benthompson",
          subject: "Agentic KYC & Real-Time Fraud Settlement Pipelines",
          direct_url: "https://stratechery.com/2026/deterministic-state-graphs-in-banking/",
          extracted_quote:
            "[LIVE WEBHOOK INGEST] Tier-1 compliance teams confirmed that coupling Temporal state graphs with grammar-masked vLLM verifiers cut manual AML escalations by an additional 19% in Q4.",
          industry_verticals: ["Financial Services", "Cross-Industry Horizontal"],
        },
      });
      await fetchWorkspaceData(activeVertical, true);
      triggerToast(
        "Ingested paid newsletter via intel+erik@ingest.vectra.ai & clustered onto Canonical Node (cosine > 0.84)"
      );
    } catch (err) {
      triggerToast(`Newsletter ingest failed: ${getErrorMessage(err)}`);
    }
  };

  return {
    cypherModalOpen,
    setCypherModalOpen,
    cypherSql,
    cypherGraphName,
    cypherLoading,
    copilotQuestion,
    setCopilotQuestion,
    lastExecutedQuestion,
    copilotLoading,
    copilotResponse,
    briefHistory,
    activeBriefId,
    pptxDownloading,
    briefDownloading,
    fetchBriefHistory,
    handleSelectSavedBrief,
    handleDeleteSavedBrief,
    handleRunCopilotQuery,
    handleDownloadPptx,
    handleDownloadBriefMarkdown,
    handleOpenCypherModal,
    handleLaunchBoardroomMode,
    handleRefreshIntegration,
    handleSimulateInboundNewsletter,
  };
}
