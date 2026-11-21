"use client";

import { Dispatch, SetStateAction, useState } from "react";
import { getErrorMessage, vectraFetch, vectraFetchBlob } from "@/lib/apiClient";
import {
  CanonicalNodeItem,
  CopilotStructuredResponse,
  VariantLens,
} from "@/types/vectra";

interface DeliverablesDeps {
  nodes: CanonicalNodeItem[];
  visibleNodes: CanonicalNodeItem[];
  activeVertical: string;
  variantLens: VariantLens;
  lassoNodeIds: string[];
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

const DEFAULT_COPILOT_QUESTION =
  "Synthesize the audited production ROI, p99 latency architecture, and SR 11-7 / EU AI Act governance risks across this lassoed subgraph.";

export function useVectraDeliverables({
  nodes,
  visibleNodes,
  activeVertical,
  variantLens,
  lassoNodeIds,
  setLassoNodeIds,
  fetchWorkspaceData,
  triggerToast,
}: DeliverablesDeps) {
  const [cypherModalOpen, setCypherModalOpen] = useState<boolean>(false);
  const [cypherSql, setCypherSql] = useState<string>("");
  const [cypherGraphName, setCypherGraphName] = useState<string>("vectra_knowledge_graph");
  const [cypherLoading, setCypherLoading] = useState<boolean>(false);

  const [copilotQuestion, setCopilotQuestion] = useState<string>(DEFAULT_COPILOT_QUESTION);
  const [copilotLoading, setCopilotLoading] = useState<boolean>(false);
  const [copilotResponse, setCopilotResponse] = useState<CopilotStructuredResponse | null>(null);
  const [pptxDownloading, setPptxDownloading] = useState<boolean>(false);
  const [briefDownloading, setBriefDownloading] = useState<boolean>(false);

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
    setBusy: (b: boolean) => void
  ) => {
    setBusy(true);
    try {
      const sourcePool = visibleNodes.length > 0 ? visibleNodes : nodes;
      const targetIds =
        lassoNodeIds.length > 0 ? lassoNodeIds : sourcePool.slice(0, 5).map((n) => n.id);
      const blob = await vectraFetchBlob(endpoint, {
        method: "POST",
        json: {
          deck_title: `VECTRA Executive Readout — ${activeVertical}`,
          node_ids: targetIds,
          variant_lens: variantLens,
          industry_vertical: activeVertical,
          copilot_synthesis: copilotResponse?.executive_answer || null,
        },
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      triggerToast(`Downloaded ${filename} (${(blob.size / 1024).toFixed(1)} KB)`);
    } catch (err) {
      triggerToast(`Failed to export ${filename}: ${getErrorMessage(err)}`);
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadPptx = () =>
    downloadDeliverable(
      "/api/export/pptx",
      `VECTRA_Executive_Readout_${variantLens.toUpperCase()}.pptx`,
      setPptxDownloading
    );

  const handleDownloadBriefMarkdown = () =>
    downloadDeliverable("/api/export/brief", "VECTRA_Executive_Brief.md", setBriefDownloading);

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

  const handleLaunchBoardroomMode = async () => {
    try {
      const sourcePool = visibleNodes.length > 0 ? visibleNodes : nodes;
      const targetIds = lassoNodeIds.length > 0 ? lassoNodeIds : sourcePool.map((n) => n.id);
      const session = await vectraFetch<PresentSessionPayload>("/api/present/session", {
        method: "POST",
        json: {
          title: `VECTRA Boardroom Briefing — ${activeVertical}`,
          node_ids: targetIds,
          variant_lens: variantLens,
          industry_vertical: activeVertical,
          copilot_synthesis: copilotResponse?.executive_answer || null,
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
    copilotLoading,
    copilotResponse,
    pptxDownloading,
    briefDownloading,
    handleRunCopilotQuery,
    handleDownloadPptx,
    handleDownloadBriefMarkdown,
    handleOpenCypherModal,
    handleLaunchBoardroomMode,
    handleRefreshIntegration,
    handleSimulateInboundNewsletter,
  };
}
