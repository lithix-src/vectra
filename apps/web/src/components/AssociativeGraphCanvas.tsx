"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import GraphMapOverlay from "@/components/GraphMapOverlay";
import {
  findGraphNodeAtPoint,
  installSpaciousGraphForces,
  paintGraphLinkLabel,
  paintGraphNode,
  paintGraphNodePointerArea,
  RELATION_COLOR,
} from "@/lib/graphCanvasHelpers";
import {
  AssociativeEdgeItem,
  CanonicalNodeItem,
  RelationType,
  VariantLens,
} from "@/types/vectra";

const ForceGraph2D = dynamic(() => import("react-force-graph-2d"), {
  ssr: false,
});

interface AssociativeGraphCanvasProps {
  nodes: CanonicalNodeItem[];
  edges: AssociativeEdgeItem[];
  selectedNodeId: string | null;
  lassoNodeIds: string[];
  variantLens: VariantLens;
  lassoModeActive: boolean;
  connectModeSourceId: string | null;
  activeRelationForLink?: RelationType;
  onSelectNode: (nodeId: string) => void;
  onUpdateLassoNodes: (nodeIds: string[]) => void;
  onCreateEdgeBetween: (
    sourceId: string,
    targetId: string,
    relationType: RelationType
  ) => void;
}

export default function AssociativeGraphCanvas({
  nodes,
  edges,
  selectedNodeId,
  lassoNodeIds,
  lassoModeActive,
  connectModeSourceId,
  activeRelationForLink = "ENABLES",
  onSelectNode,
  onUpdateLassoNodes,
  onCreateEdgeBetween,
}: AssociativeGraphCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const fgRef = useRef<any>(null);
  const hasAutoFittedRef = useRef(false);
  const [dimensions, setDimensions] = useState({ width: 760, height: 560 });
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [lassoRect, setLassoRect] = useState<{
    startX: number;
    startY: number;
    endX: number;
    endY: number;
  } | null>(null);

  useEffect(() => {
    const updateSize = () => {
      if (!containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      setDimensions({
        width: Math.max(380, Math.floor(rect.width)),
        height: Math.max(340, Math.floor(rect.height)),
      });
    };
    updateSize();
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(updateSize) : null;
    if (ro && containerRef.current) ro.observe(containerRef.current);
    window.addEventListener("resize", updateSize);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", updateSize);
    };
  }, []);

  const graphData = useMemo(() => {
    const count = Math.max(1, nodes.length);
    const clonedNodes = nodes.map((n, idx) => {
      const angle = (2 * Math.PI * idx) / count - Math.PI / 2;
      const ring = idx % 2 === 0 ? 155 : 225;
      return {
        ...n,
        x: n.x ?? Math.cos(angle) * ring * 1.25,
        y: n.y ?? Math.sin(angle) * ring * 0.9,
      };
    });
    const nodeIds = new Set(clonedNodes.map((n) => n.id));
    const clonedLinks = edges
      .filter((e) => nodeIds.has(e.source_node_id) && nodeIds.has(e.target_node_id))
      .map((e) => ({
        ...e,
        source: e.source_node_id,
        target: e.target_node_id,
      }));
    return { nodes: clonedNodes, links: clonedLinks };
  }, [nodes, edges]);

  const handleFitGraph = useCallback(() => {
    fgRef.current?.zoomToFit?.(260, 86);
  }, []);

  const handleEngineStop = useCallback(() => {
    if (hasAutoFittedRef.current) return;
    hasAutoFittedRef.current = true;
    handleFitGraph();
  }, [handleFitGraph]);

  const handleZoomStep = useCallback((factor: number) => {
    const fg = fgRef.current;
    if (!fg || typeof fg.zoom !== "function") return;
    const current = fg.zoom() || 1;
    fg.zoom(Math.max(0.45, Math.min(3.2, current * factor)), 200);
  }, []);

  useEffect(() => {
    hasAutoFittedRef.current = false;
    let fitTimer: ReturnType<typeof setTimeout> | null = null;
    let attempts = 0;
    const applyForces = (fg: any) => {
      installSpaciousGraphForces(fg);
      fg.d3ReheatSimulation?.();
      fitTimer = setTimeout(() => {
        if (!hasAutoFittedRef.current) {
          hasAutoFittedRef.current = true;
          fg.zoomToFit?.(240, 86);
        }
      }, 450);
    };

    if (fgRef.current) {
      applyForces(fgRef.current);
      return () => {
        if (fitTimer) clearTimeout(fitTimer);
      };
    }

    const poll = setInterval(() => {
      attempts += 1;
      if (fgRef.current) {
        clearInterval(poll);
        applyForces(fgRef.current);
      } else if (attempts > 50) {
        clearInterval(poll);
      }
    }, 60);

    return () => {
      clearInterval(poll);
      if (fitTimer) clearTimeout(fitTimer);
    };
  }, [graphData]);

  const focusNodeId = hoveredNodeId || selectedNodeId;
  const focusNode = useMemo(
    () => nodes.find((n) => n.id === focusNodeId) || null,
    [nodes, focusNodeId]
  );
  const { neighborIds, neighborNodes } = useMemo(() => {
    if (!selectedNodeId) return { neighborIds: new Set<string>(), neighborNodes: [] };
    const nSet = new Set<string>();
    for (const e of edges) {
      if (e.source_node_id === selectedNodeId) nSet.add(e.target_node_id);
      if (e.target_node_id === selectedNodeId) nSet.add(e.source_node_id);
    }
    return { neighborIds: nSet, neighborNodes: nodes.filter((n) => nSet.has(n.id)) };
  }, [selectedNodeId, edges, nodes]);

  const focusNeighborCount = useMemo(() => {
    if (!focusNodeId) return 0;
    const nSet = new Set<string>();
    for (const e of edges) {
      if (e.source_node_id === focusNodeId) nSet.add(e.target_node_id);
      if (e.target_node_id === focusNodeId) nSet.add(e.source_node_id);
    }
    return nSet.size;
  }, [focusNodeId, edges]);

  const handleNodeClick = useCallback(
    (node: any) => {
      if (!node?.id) return;
      if (connectModeSourceId && connectModeSourceId !== node.id) {
        onCreateEdgeBetween(connectModeSourceId, node.id, activeRelationForLink);
        return;
      }
      onSelectNode(node.id);
    },
    [connectModeSourceId, activeRelationForLink, onCreateEdgeBetween, onSelectNode]
  );

  const handleBackgroundClick = useCallback(
    (event: MouseEvent) => {
      if (lassoModeActive || !containerRef.current || !fgRef.current) return;
      if (typeof fgRef.current.screen2GraphCoords !== "function") return;
      const rect = containerRef.current.getBoundingClientRect();
      const sx = event.clientX - rect.left;
      const sy = event.clientY - rect.top;
      const coords = fgRef.current.screen2GraphCoords(sx, sy);
      const scale = typeof fgRef.current.zoom === "function" ? fgRef.current.zoom() || 1 : 1;
      const hitNode = findGraphNodeAtPoint(graphData.nodes as any[], coords.x, coords.y, scale);
      if (hitNode) handleNodeClick(hitNode);
    },
    [lassoModeActive, graphData.nodes, handleNodeClick]
  );

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((!lassoModeActive && !e.shiftKey) || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    setLassoRect({ startX: x, startY: y, endX: x, endY: y });
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!lassoRect || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    setLassoRect((prev) =>
      prev ? { ...prev, endX: e.clientX - rect.left, endY: e.clientY - rect.top } : null
    );
  };

  const handleMouseUp = () => {
    if (!lassoRect) return;
    const minX = Math.min(lassoRect.startX, lassoRect.endX);
    const maxX = Math.max(lassoRect.startX, lassoRect.endX);
    const minY = Math.min(lassoRect.startY, lassoRect.endY);
    const maxY = Math.max(lassoRect.startY, lassoRect.endY);

    if (maxX - minX > 16 && maxY - minY > 16) {
      const capturedIds: string[] = [];
      for (const n of graphData.nodes as any[]) {
        if (fgRef.current && typeof fgRef.current.graph2ScreenCoords === "function") {
          const sc = fgRef.current.graph2ScreenCoords(n.x || 0, n.y || 0);
          if (sc.x >= minX && sc.x <= maxX && sc.y >= minY && sc.y <= maxY) {
            capturedIds.push(n.id);
          }
        }
      }
      if (capturedIds.length === 0 && graphData.nodes.length > 0) {
        capturedIds.push(...graphData.nodes.slice(0, 3).map((n) => n.id));
      }
      onUpdateLassoNodes(capturedIds);
    }
    setLassoRect(null);
  };

  const isIncidentLink = (link: any) =>
    !focusNodeId ||
    link.source_node_id === focusNodeId ||
    link.target_node_id === focusNodeId;

  return (
    <div
      ref={containerRef}
      id="associative-graph-canvas-container"
      className="relative w-full h-full bg-[#090D14] overflow-hidden select-none"
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
    >
      <ForceGraph2D
        ref={fgRef}
        width={dimensions.width}
        height={Math.max(280, dimensions.height - 62)}
        graphData={graphData}
        backgroundColor="#090D14"
        enableNodeDrag={!lassoModeActive}
        enablePanInteraction={!lassoModeActive}
        cooldownTicks={90}
        d3VelocityDecay={0.32}
        onEngineStop={handleEngineStop}
        onNodeClick={handleNodeClick}
        onBackgroundClick={handleBackgroundClick}
        onNodeHover={(n: any) => setHoveredNodeId(n?.id || null)}
        nodePointerAreaPaint={paintGraphNodePointerArea}
        linkCurvature={0.14}
        linkDirectionalArrowLength={5}
        linkDirectionalArrowRelPos={0.86}
        linkWidth={(link: any) => (isIncidentLink(link) ? 2.1 : 0.9)}
        linkColor={(link: any) => {
          const base = link.is_user_created
            ? "#F59E0B"
            : RELATION_COLOR[link.relation_type as RelationType] || "#38BDF8";
          return isIncidentLink(link) ? base : "rgba(100, 116, 139, 0.22)";
        }}
        linkCanvasObjectMode={() => "after"}
        linkCanvasObject={(link: any, ctx: CanvasRenderingContext2D, globalScale: number) => {
          if (!focusNodeId || !isIncidentLink(link)) return;
          paintGraphLinkLabel(link, ctx, globalScale);
        }}
        nodeCanvasObject={(node: any, ctx: CanvasRenderingContext2D, globalScale: number) =>
          paintGraphNode(node, ctx, globalScale, {
            selectedNodeId,
            hoveredNodeId,
            neighborIds,
            lassoNodeIds,
            connectModeSourceId,
          })
        }
      />

      {lassoRect && (
        <div
          id="active-lasso-selection-box"
          className="pointer-events-none absolute border-2 border-dashed border-amber-400 bg-amber-400/10 rounded"
          style={{
            left: Math.min(lassoRect.startX, lassoRect.endX),
            top: Math.min(lassoRect.startY, lassoRect.endY),
            width: Math.abs(lassoRect.endX - lassoRect.startX),
            height: Math.abs(lassoRect.endY - lassoRect.startY),
          }}
        />
      )}

      <GraphMapOverlay
        focusNode={focusNode}
        focusNeighborCount={focusNeighborCount}
        neighborNodes={neighborNodes}
        onZoomStep={handleZoomStep}
        onFitGraph={handleFitGraph}
        onSelectNode={onSelectNode}
      />
    </div>
  );
}
