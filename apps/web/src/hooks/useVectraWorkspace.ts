"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useVectraDeliverables } from "@/hooks/useVectraDeliverables";
import { useVectraModelEcosystem } from "@/hooks/useVectraModelEcosystem";
import { useVectraReports } from "@/hooks/useVectraReports";
import { useVectraRuntimeActions } from "@/hooks/useVectraRuntimeActions";
import { getErrorMessage, vectraFetch } from "@/lib/apiClient";
import {
  evaluateNodeContextMatch,
  getNodeAssociations,
  NodeContextMatchResult,
} from "@/lib/contextMatcher";
import { evaluateModelContextFit } from "@/lib/modelEcosystem";
import {
  AssociativeEdgeItem,
  CanonicalNodeItem,
  RelationType,
  UserIntegrationItem,
  VariantLens,
} from "@/types/vectra";

export type RightInspectorTab = "associations" | "citations" | "notes" | "copilot";
export type CenterWorkspaceMode = "reader" | "graph" | "matrix";

interface GraphApiPayload {
  nodes?: CanonicalNodeItem[];
  edges?: AssociativeEdgeItem[];
}

interface IntegrationsApiPayload {
  integrations?: UserIntegrationItem[];
}

interface NoteSyncPayload {
  upserted_edges?: unknown[];
}

export function useVectraWorkspace() {
  const [nodes, setNodes] = useState<CanonicalNodeItem[]>([]);
  const [edges, setEdges] = useState<AssociativeEdgeItem[]>([]);
  const [integrations, setIntegrations] = useState<UserIntegrationItem[]>([]);
  const [activeVertical, setActiveVertical] = useState<string>("All Verticals");
  const [variantLens, setVariantLens] = useState<VariantLens>("c_suite");
  const [centerMode, setCenterMode] = useState<CenterWorkspaceMode>("reader");
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [rightTab, setRightTab] = useState<RightInspectorTab>("citations");
  const [agentDrawerOpen, setAgentDrawerOpen] = useState<boolean>(false);

  // Target Context Expression & Association Relation Filter
  const [contextQuery, setContextQuery] = useState<string>("");
  const [relationFilter, setRelationFilter] = useState<RelationType | "ALL">("ALL");

  const [lassoModeActive, setLassoModeActive] = useState<boolean>(false);
  const [lassoNodeIds, setLassoNodeIds] = useState<string[]>([]);
  const [connectModeSourceId, setConnectModeSourceId] = useState<string | null>(null);
  const [weightSliderValue, setWeightSliderValue] = useState<number>(1.5);

  const [cmdkOpen, setCmdkOpen] = useState<boolean>(false);
  const [statusToast, setStatusToast] = useState<string | null>(null);
  const [ingestModalOpen, setIngestModalOpen] = useState<boolean>(false);

  const triggerToast = useCallback((msg: string) => {
    setStatusToast(msg);
    setTimeout(() => setStatusToast((prev) => (prev === msg ? null : prev)), 4500);
  }, []);

  const modelCtx = useVectraModelEcosystem(triggerToast);

  const fetchWorkspaceData = useCallback(
    async (verticalOverride?: string, preserveSelection = true) => {
      const targetVert = verticalOverride ?? activeVertical;
      const [graphRes, integRes] = await Promise.allSettled([
        vectraFetch<GraphApiPayload>(`/api/graph?vertical=${encodeURIComponent(targetVert)}`),
        vectraFetch<IntegrationsApiPayload>("/api/integrations"),
      ]);

      if (graphRes.status === "fulfilled") {
        const nextNodes = graphRes.value.nodes || [];
        setNodes(nextNodes);
        setEdges(graphRes.value.edges || []);
        if (nextNodes.length > 0) {
          setSelectedNodeId((prev) =>
            preserveSelection && prev && nextNodes.some((n) => n.id === prev)
              ? prev
              : nextNodes[0].id
          );
        }
      } else {
        triggerToast(`Failed to load knowledge graph: ${getErrorMessage(graphRes.reason)}`);
      }

      if (integRes.status === "fulfilled") {
        setIntegrations(integRes.value.integrations || []);
      } else {
        triggerToast(`Failed to load integrations: ${getErrorMessage(integRes.reason)}`);
      }
    },
    [activeVertical, triggerToast]
  );

  const nodeMatchMap = useMemo(() => {
    const map: Record<string, NodeContextMatchResult> = {};
    for (const node of nodes) {
      map[node.id] = evaluateNodeContextMatch(node, edges, nodes, {
        query: contextQuery,
        activeVertical,
        variantLens,
        relationFilter,
      });
    }
    return map;
  }, [nodes, edges, contextQuery, activeVertical, variantLens, relationFilter]);

  const visibleNodes = useMemo(() => {
    const matched = nodes.filter((n) => nodeMatchMap[n.id]?.matchesExpression);
    const modelSelected = modelCtx.selectedModelProfiles;
    const pool =
      modelSelected.length > 0
        ? (() => {
            const fits = matched.filter((n) => evaluateModelContextFit(n, modelSelected).matches);
            return fits.length > 0 ? fits : matched;
          })()
        : matched;
    if (contextQuery.trim() || modelSelected.length > 0) {
      return [...pool].sort(
        (a, b) =>
          (nodeMatchMap[b.id]?.matchScore || 0) - (nodeMatchMap[a.id]?.matchScore || 0) ||
          evaluateModelContextFit(b, modelSelected).score -
            evaluateModelContextFit(a, modelSelected).score ||
          b.composite_score - a.composite_score
      );
    }
    return pool;
  }, [nodes, nodeMatchMap, contextQuery, modelCtx.selectedModelProfiles]);

  const visibleEdges = useMemo(() => {
    const idSet = new Set(visibleNodes.map((n) => n.id));
    return edges.filter(
      (e) =>
        idSet.has(e.source_node_id) &&
        idSet.has(e.target_node_id) &&
        (relationFilter === "ALL" || e.relation_type === relationFilter)
    );
  }, [edges, visibleNodes, relationFilter]);

  const selectedNode = useMemo(
    () =>
      visibleNodes.find((n) => n.id === selectedNodeId) ||
      nodes.find((n) => n.id === selectedNodeId) ||
      visibleNodes[0] ||
      nodes[0] ||
      null,
    [visibleNodes, nodes, selectedNodeId]
  );

  const runtime = useVectraRuntimeActions({
    activeVertical,
    variantLens,
    lassoNodeIds,
    defaultNodeId: selectedNode?.id ?? nodes[0]?.id ?? null,
    fetchWorkspaceData,
    triggerToast,
  });
  const reports = useVectraReports({
    activeVertical,
    variantLens,
    activeModelContext: modelCtx.activeModelContext,
    triggerToast,
  });
  const deliverables = useVectraDeliverables({
    nodes,
    visibleNodes,
    activeVertical,
    variantLens,
    activeModelContext: modelCtx.activeModelContext,
    lassoNodeIds,
    activeReport: reports.activeReport,
    setLassoNodeIds,
    fetchWorkspaceData,
    triggerToast,
  });

  const { setLLMModalOpen, setMCPModalOpen, setCollectorModalOpen } = runtime;
  const { setCypherModalOpen } = deliverables;

  useEffect(() => {
    fetchWorkspaceData("All Verticals", false);
    runtime.fetchLocalLLMStatus();
    runtime.fetchCollectorPacks();
    modelCtx.fetchModelEcosystem();
    deliverables.fetchBriefHistory();
    reports.fetchSavedReports();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setCmdkOpen((open) => !open);
      } else if (e.key === "Escape") {
        setCmdkOpen(false);
        setIngestModalOpen(false);
        setCypherModalOpen(false);
        setLLMModalOpen(false);
        setMCPModalOpen(false);
        setCollectorModalOpen(false);
        setConnectModeSourceId(null);
        setLassoModeActive(false);
      }
    };
    window.addEventListener("keydown", down, true);
    return () => window.removeEventListener("keydown", down, true);
  }, [setCypherModalOpen, setLLMModalOpen, setMCPModalOpen, setCollectorModalOpen]);

  useEffect(() => {
    if (selectedNode) setWeightSliderValue(selectedNode.consultant_weight);
  }, [selectedNode]);

  const handleVerticalChange = async (vertical: string) => {
    setActiveVertical(vertical);
    await fetchWorkspaceData(vertical, false);
    triggerToast(`Filtered Canonical Graph to: ${vertical}`);
  };

  const handleWeightCommit = async (newWeight: number) => {
    if (!selectedNode) return;
    setWeightSliderValue(newWeight);
    try {
      await vectraFetch(`/api/nodes/${selectedNode.id}/weight`, {
        method: "PATCH",
        json: { consultant_weight: newWeight },
      });
      await fetchWorkspaceData(activeVertical, true);
      triggerToast(`Updated Consultant Weight to ${newWeight.toFixed(1)}x — Recomputed Composite Score`);
    } catch (err) {
      triggerToast(`Failed to update weight: ${getErrorMessage(err)}`);
    }
  };

  const handleSaveNoteAndSyncWikilinks = async (
    nodeId: string,
    markdownContent: string,
    relationType: RelationType
  ) => {
    try {
      const payload = await vectraFetch<NoteSyncPayload>(`/api/nodes/${nodeId}/note`, {
        method: "PUT",
        json: { markdown_content: markdownContent, default_relation_type: relationType },
      });
      await fetchWorkspaceData(activeVertical, true);
      triggerToast(
        `Synced ${payload.upserted_edges?.length || 0} [[Wikilink]] associative edge(s) onto live WebGL graph`
      );
    } catch (err) {
      triggerToast(`Failed to save note & sync links: ${getErrorMessage(err)}`);
    }
  };

  const handleCreateEdgeBetween = async (
    sourceId: string,
    targetId: string,
    relationType: RelationType,
    rationaleNote?: string
  ) => {
    setConnectModeSourceId(null);
    try {
      await vectraFetch("/api/edges", {
        method: "POST",
        json: {
          source_node_id: sourceId,
          target_node_id: targetId,
          relation_type: relationType,
          weight: 2.5,
          consultant_note: rationaleNote || "Connected interactively on VECTRA Canvas",
        },
      });
      await fetchWorkspaceData(activeVertical, true);
      triggerToast(`Created ${relationType} association on Knowledge Graph`);
    } catch (err) {
      triggerToast(`Failed to create association: ${getErrorMessage(err)}`);
    }
  };

  const handleUpdateLassoNodes = (ids: string[]) => {
    setLassoNodeIds(ids);
    setLassoModeActive(false);
    setRightTab("copilot");
    setAgentDrawerOpen(true);
    triggerToast(`Scoped ${ids.length} topic(s) into Agent Brief`);
  };

  const handleToggleLassoNode = (nodeId: string) => {
    setLassoNodeIds((prev) =>
      prev.includes(nodeId) ? prev.filter((id) => id !== nodeId) : [...prev, nodeId]
    );
  };

  const handleScopeNeighborhood = (focalNodeId: string) => {
    const { neighborIds } = getNodeAssociations(focalNodeId, nodes, edges, relationFilter);
    const scoped = Array.from(new Set([focalNodeId, ...neighborIds]));
    setLassoNodeIds(scoped);
    setRightTab("copilot");
    setAgentDrawerOpen(true);
    triggerToast(`Scoped ${scoped.length} related topics into Agent Brief`);
  };

  const handleQuickLassoSubgraph = () => {
    const sourcePool = visibleNodes.length > 0 ? visibleNodes : nodes;
    const topIds = sourcePool.slice(0, Math.min(4, sourcePool.length)).map((n) => n.id);
    setLassoNodeIds(topIds);
    setRightTab("copilot");
    setAgentDrawerOpen(true);
    triggerToast(`Scoped top ${topIds.length} topics into Agent Brief`);
  };

  return {
    nodes, visibleNodes, edges, visibleEdges, nodeMatchMap, integrations,
    activeVertical, variantLens, setVariantLens,
    contextQuery, setContextQuery, relationFilter, setRelationFilter,
    centerMode, setCenterMode, selectedNode, setSelectedNodeId, rightTab, setRightTab,
    agentDrawerOpen, setAgentDrawerOpen,
    lassoModeActive, setLassoModeActive, lassoNodeIds, connectModeSourceId, setConnectModeSourceId,
    weightSliderValue, cmdkOpen, setCmdkOpen, statusToast, triggerToast,
    ingestModalOpen, setIngestModalOpen,
    fetchWorkspaceData, handleVerticalChange, handleWeightCommit,
    handleSaveNoteAndSyncWikilinks, handleCreateEdgeBetween, handleUpdateLassoNodes,
    handleToggleLassoNode, handleScopeNeighborhood, handleQuickLassoSubgraph,
    ...modelCtx,
    ...reports,
    ...deliverables,
    ...runtime,
  };
}
