"use client";

import React, { useCallback, useState } from "react";
import { getErrorMessage, vectraFetch } from "@/lib/apiClient";
import { LLM_PROVIDER_PRESETS } from "@/lib/vectraDefaults";
import {
  CollectorPackItem,
  CollectorPacksStatus,
  LocalLLMProvider,
  LocalLLMStatus,
  MCPGatewayStatus,
  VariantLens,
} from "@/types/vectra";

interface RuntimeActionsDeps {
  activeVertical: string;
  variantLens: VariantLens;
  lassoNodeIds: string[];
  defaultNodeId?: string | null;
  fetchWorkspaceData: (verticalOverride?: string, preserveSelection?: boolean) => Promise<void>;
  triggerToast: (msg: string) => void;
}

interface CollectorRunPayload {
  items_processed?: number;
}

interface CollectorScheduleResponse {
  schedule?: { execution_mode?: string };
  run_result?: { items_processed?: number };
}

export function useVectraRuntimeActions({
  activeVertical,
  variantLens,
  lassoNodeIds,
  defaultNodeId,
  fetchWorkspaceData,
  triggerToast,
}: RuntimeActionsDeps) {
  const [llmModalOpen, setLLMModalOpen] = useState<boolean>(false);
  const [llmStatus, setLLMStatus] = useState<LocalLLMStatus | null>(null);
  const [llmProviderInput, setLLMProviderInput] = useState<LocalLLMProvider>("ollama");
  const [llmBaseUrlInput, setLLMBaseUrlInput] = useState<string>(LLM_PROVIDER_PRESETS.ollama.url);
  const [llmModelInput, setLLMModelInput] = useState<string>(LLM_PROVIDER_PRESETS.ollama.model);
  const [llmEmbedModelInput, setLLMEmbedModelInput] = useState<string>(
    LLM_PROVIDER_PRESETS.ollama.embed
  );
  const [llmSaving, setLLMSaving] = useState<boolean>(false);

  const [mcpModalOpen, setMCPModalOpen] = useState<boolean>(false);
  const [mcpStatus, setMCPStatus] = useState<MCPGatewayStatus | null>(null);
  const [mcpTestResult, setMCPTestResult] = useState<string>("");

  const [collectorModalOpen, setCollectorModalOpen] = useState<boolean>(false);
  const [collectorAllowLiveHttp, setCollectorAllowLiveHttp] = useState<boolean>(false);
  const [collectorBusyPackId, setCollectorBusyPackId] = useState<string | null>(null);
  const [collectorStatus, setCollectorStatus] = useState<CollectorPacksStatus | null>(null);

  const fetchCollectorPacks = useCallback(async () => {
    try {
      const data = await vectraFetch<CollectorPacksStatus>("/api/collectors/packs", {
        includeTenant: false,
      });
      if (data?.packs) setCollectorStatus(data);
    } catch (err) {
      triggerToast(`Unable to load collector schedules: ${getErrorMessage(err)}`);
    }
  }, [triggerToast]);

  const fetchMCPGatewayStatus = useCallback(async () => {
    try {
      const data = await vectraFetch<MCPGatewayStatus>("/api/mcp/status", {
        includeTenant: false,
      });
      setMCPStatus(data);
    } catch (err) {
      triggerToast(`Unable to load MCP Gateway status: ${getErrorMessage(err)}`);
    }
  }, [triggerToast]);

  const fetchLocalLLMStatus = useCallback(async () => {
    try {
      const data = await vectraFetch<LocalLLMStatus>("/api/llm/status", {
        includeTenant: false,
      });
      setLLMStatus(data);
      setLLMProviderInput(data.provider);
      setLLMBaseUrlInput(data.base_url);
      setLLMModelInput(data.model);
      setLLMEmbedModelInput(data.embedding_model);
    } catch (err) {
      triggerToast(`Unable to probe Local AI runtime: ${getErrorMessage(err)}`);
    }
  }, [triggerToast]);

  const handleRunPublicCollectors = async () => {
    setCollectorBusyPackId("all");
    try {
      const data = await vectraFetch<CollectorRunPayload>("/api/collectors/run", {
        method: "POST",
      });
      await Promise.all([fetchWorkspaceData(activeVertical, true), fetchCollectorPacks()]);
      triggerToast(
        `Public Collectors clustered ${data.items_processed ?? 0} primary signals (F500 Eng Blogs, SEC 8-K, NIST/EU AI Act)`
      );
    } catch (err) {
      triggerToast(`Feed sync failed: ${getErrorMessage(err)}`);
    } finally {
      setCollectorBusyPackId(null);
    }
  };

  const handleUpdateCollectorSchedule = async (
    pack: CollectorPackItem,
    opts: { interval_minutes?: number; enabled?: boolean; run_immediately?: boolean }
  ) => {
    const nextInterval = opts.interval_minutes ?? pack.schedule.interval_minutes;
    const nextEnabled = opts.enabled ?? pack.schedule.enabled;
    const runImmediately = Boolean(opts.run_immediately);
    setCollectorBusyPackId(pack.id);
    try {
      const payload = await vectraFetch<CollectorScheduleResponse>("/api/collectors/schedule", {
        method: "POST",
        json: {
          pack_id: pack.id,
          interval_minutes: nextInterval,
          enabled: nextEnabled,
          run_immediately: runImmediately,
          allow_live_http: collectorAllowLiveHttp,
        },
      });
      await fetchCollectorPacks();
      if (runImmediately) {
        await fetchWorkspaceData(activeVertical, true);
        const count = payload.run_result?.items_processed ?? 0;
        const mode =
          payload.schedule?.execution_mode === "live_rss_atom_feed"
            ? "Live RSS/Atom Feed"
            : "Curated Verified Dispatch";
        triggerToast(
          `Collector "${pack.id}" clustered ${count} signal(s) (${mode}, every ${nextInterval}m)`
        );
      } else {
        triggerToast(
          `Updated "${pack.id}" schedule: ${
            nextEnabled ? `ACTIVE (every ${nextInterval}m)` : "PAUSED"
          }`
        );
      }
    } catch (err) {
      triggerToast(`Failed to update collector schedule: ${getErrorMessage(err)}`);
    } finally {
      setCollectorBusyPackId(null);
    }
  };

  const handleSelectLLMProviderPreset = (prov: LocalLLMProvider) => {
    setLLMProviderInput(prov);
    const p = LLM_PROVIDER_PRESETS[prov];
    setLLMBaseUrlInput(p.url);
    setLLMModelInput(p.model);
    setLLMEmbedModelInput(p.embed);
  };

  const handleSaveLocalLLMConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setLLMSaving(true);
    try {
      const updated = await vectraFetch<LocalLLMStatus>("/api/llm/config", {
        method: "POST",
        includeTenant: false,
        json: {
          provider: llmProviderInput,
          base_url: llmBaseUrlInput,
          model: llmModelInput,
          embedding_model: llmEmbedModelInput,
          temperature: 0.15,
          timeout_seconds: 60.0,
          block_commercial_models: true,
        },
      });
      setLLMStatus(updated);
      setLLMModalOpen(false);
      triggerToast(
        `Configured Local LLM: ${updated.provider.toUpperCase()} (${updated.model}) — Zero Commercial Cloud`
      );
    } catch (err) {
      triggerToast(
        getErrorMessage(err, "Blocked: Commercial cloud models are forbidden by policy.")
      );
    } finally {
      setLLMSaving(false);
    }
  };

  const handleTestMCPToolCall = async (toolName: string) => {
    const activeNodeIds =
      lassoNodeIds.length > 0 ? lassoNodeIds : defaultNodeId ? [defaultNodeId] : [];
    const defaultPackId = collectorStatus?.packs[0]?.id || "sec_edgar_8k";
    try {
      const payload = await vectraFetch<unknown>("/api/mcp/rpc", {
        method: "POST",
        json: {
          jsonrpc: "2.0",
          id: `ui-test-${Date.now()}`,
          method: "tools/call",
          params: {
            name: toolName,
            arguments: {
              node_ids: activeNodeIds,
              vertical: activeVertical,
              variant_lens: variantLens,
              pack_id: defaultPackId,
              markdown_content:
                "Preview link to [[Model Context Protocol (MCP) Zero-Trust Enterprise Gateways]]",
              text: "Zero-Trust MCP Gateway verification vector",
            },
          },
        },
      });
      setMCPTestResult(JSON.stringify(payload, null, 2));
      await fetchMCPGatewayStatus();
      if (toolName === "vectra_run_collector_pack") {
        await fetchCollectorPacks();
        await fetchWorkspaceData(activeVertical, true);
      }
      triggerToast(`Executed MCP JSON-RPC 2.0 tools/call -> ${toolName}`);
    } catch (err) {
      const msg = getErrorMessage(err);
      setMCPTestResult(JSON.stringify({ error: msg }, null, 2));
      triggerToast(`MCP tool call failed: ${msg}`);
    }
  };

  return {
    llmModalOpen,
    setLLMModalOpen,
    llmStatus,
    llmProviderInput,
    llmBaseUrlInput,
    setLLMBaseUrlInput,
    llmModelInput,
    setLLMModelInput,
    llmEmbedModelInput,
    setLLMEmbedModelInput,
    llmSaving,
    mcpModalOpen,
    setMCPModalOpen,
    mcpStatus,
    mcpTestResult,
    collectorModalOpen,
    setCollectorModalOpen,
    collectorAllowLiveHttp,
    setCollectorAllowLiveHttp,
    collectorBusyPackId,
    collectorStatus,
    fetchCollectorPacks,
    fetchMCPGatewayStatus,
    fetchLocalLLMStatus,
    handleRunPublicCollectors,
    handleUpdateCollectorSchedule,
    handleSelectLLMProviderPreset,
    handleSaveLocalLLMConfig,
    handleTestMCPToolCall,
  };
}
