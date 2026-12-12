"use client";

import React, { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import AgenticWorkflowBar from "@/components/AgenticWorkflowBar";
import CenterWorkspacePane from "@/components/CenterWorkspacePane";
import LeftRailSnapView from "@/components/LeftRailSnapView";
import RightRailInspector from "@/components/RightRailInspector";
import { ReaderSubTab } from "@/components/TopicReaderView";
import WorkspaceHeader from "@/components/WorkspaceHeader";
import AuthSessionModal from "@/components/modals/AuthSessionModal";
import CollectorAndCmdkModals from "@/components/modals/CollectorAndCmdkModals";
import IngestAndCypherModals from "@/components/modals/IngestAndCypherModals";
import RuntimeAndGatewayModals from "@/components/modals/RuntimeAndGatewayModals";
import { useResizableWidth } from "@/hooks/useResizableWidth";
import { useVectraWorkspace } from "@/hooks/useVectraWorkspace";
import { VECTRA_AUTH_TOKEN_KEY } from "@/lib/apiClient";
import { CanonicalNodeItem } from "@/types/vectra";

export default function VectraAdvisoryWorkspace() {
  const ws = useVectraWorkspace();
  const leftRail = useResizableWidth({
    initialWidth: 320,
    minWidth: 260,
    maxWidth: 640,
    storageKey: "vectra_left_rail_width",
  });
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [hasSignedToken, setHasSignedToken] = useState(false);
  const [libraryMode, setLibraryMode] = useState<"topics" | "reports">("topics");

  useEffect(() => {
    try {
      setHasSignedToken(Boolean(window.localStorage.getItem(VECTRA_AUTH_TOKEN_KEY)?.trim()));
    } catch {
      setHasSignedToken(false);
    }
  }, []);

  const scopedNodes =
    ws.lassoNodeIds.length > 0
      ? ws.nodes.filter((n) => ws.lassoNodeIds.includes(n.id))
      : (ws.visibleNodes.length > 0 ? ws.visibleNodes : ws.nodes).slice(0, 4);

  const readerTab: ReaderSubTab =
    ws.rightTab === "associations" || ws.rightTab === "notes" ? ws.rightTab : "citations";

  const handleAgentWorkflowRun = (questionOverride?: string) => {
    ws.setRightTab("copilot");
    ws.setAgentDrawerOpen(true);
    if (questionOverride) ws.setCopilotQuestion(questionOverride);
    ws.handleRunCopilotQuery(questionOverride);
  };

  const getLensSummary = (node: CanonicalNodeItem | null) => {
    if (!node) return "";
    if (ws.variantLens === "cto") return node.summary_technical;
    if (ws.variantLens === "contrarian") return node.summary_contrarian;
    return node.summary_executive;
  };

  return (
    <div className="min-h-screen w-full flex flex-col bg-[#090D14] text-slate-100">
      <WorkspaceHeader
        variantLens={ws.variantLens}
        onSelectLens={(lens, toastMsg) => {
          ws.setVariantLens(lens);
          ws.triggerToast(toastMsg);
        }}
        llmStatus={ws.llmStatus}
        collectorStatus={ws.collectorStatus}
        pptxDownloading={ws.pptxDownloading}
        briefDownloading={ws.briefDownloading}
        hasSignedToken={hasSignedToken}
        agentDrawerOpen={ws.agentDrawerOpen}
        hasBriefResponse={Boolean(ws.copilotResponse)}
        onToggleAgentDrawer={() => ws.setAgentDrawerOpen((v) => !v)}
        onOpenAuthModal={() => setAuthModalOpen(true)}
        onOpenMCPModal={() => {
          ws.fetchMCPGatewayStatus();
          ws.setMCPModalOpen(true);
        }}
        onOpenLLMModal={() => {
          ws.fetchLocalLLMStatus();
          ws.setLLMModalOpen(true);
        }}
        onOpenCollectorModal={() => {
          ws.fetchCollectorPacks();
          ws.setCollectorModalOpen(true);
        }}
        onOpenIngestModal={() => ws.setIngestModalOpen(true)}
        onOpenCmdk={() => ws.setCmdkOpen(true)}
        onLaunchBoardroom={() => ws.handleLaunchBoardroomMode()}
        onDownloadPptx={() => ws.handleDownloadPptx()}
        onDownloadBriefMarkdown={() => ws.handleDownloadBriefMarkdown()}
      />

      {ws.statusToast && (
        <div
          id="vectra-status-toast"
          className="fixed bottom-24 right-4 z-50 bg-[#101722] border border-sky-400/60 text-sky-200 px-3.5 py-2 rounded shadow-2xl text-xs font-medium flex items-center gap-2"
        >
          <Sparkles className="w-4 h-4 text-sky-400 shrink-0" />
          <span>{ws.statusToast}</span>
        </div>
      )}

      {/* Resizable 2-Pane Knowledge Reader expanding smoothly to 3-Pane when Agent Brief opens */}
      <div className="flex-1 lg:flex-none flex flex-col lg:flex-row lg:h-[calc(100vh-9.5rem)] lg:min-h-[540px] lg:overflow-hidden">
        <LeftRailSnapView
          nodes={ws.visibleNodes}
          totalNodeCount={ws.nodes.length}
          nodeMatchMap={ws.nodeMatchMap}
          selectedNode={ws.selectedNode}
          savedReports={ws.savedReports}
          activeReportId={ws.activeReportId}
          libraryMode={libraryMode}
          widthPx={leftRail.width}
          showOpenArticleAction={ws.centerMode !== "reader"}
          activeVertical={ws.activeVertical}
          variantLens={ws.variantLens}
          contextQuery={ws.contextQuery}
          modelEcosystem={ws.modelEcosystem}
          activeModelContext={ws.activeModelContext}
          activeModelPreset={ws.activeModelPreset}
          modelContextLabel={ws.modelContextLabel}
          modelRefreshing={ws.modelRefreshing}
          integrations={ws.integrations}
          collectorStatus={ws.collectorStatus}
          collectorBusyPackId={ws.collectorBusyPackId}
          onSetLibraryMode={setLibraryMode}
          onChangeContextQuery={ws.setContextQuery}
          onSelectModelPreset={ws.handleSelectModelPreset}
          onToggleModelId={ws.handleToggleModelId}
          onRefreshModelEcosystem={() => ws.handleRefreshModelEcosystem(true)}
          onSelectNode={(id) => {
            ws.setActiveReportId(null);
            ws.setSelectedNodeId(id);
          }}
          onOpenArticle={() => {
            ws.setActiveReportId(null);
            ws.setCenterMode("reader");
          }}
          onSelectReport={(report) => {
            ws.setActiveReportId(report.report_id);
            ws.setCenterMode("reader");
          }}
          onDeleteReport={ws.handleDeleteSavedReport}
          onVerticalChange={ws.handleVerticalChange}
          onRunPublicCollectors={ws.handleRunPublicCollectors}
          onOpenCollectorModal={() => {
            ws.fetchCollectorPacks();
            ws.setCollectorModalOpen(true);
          }}
          onRefreshIntegration={ws.handleRefreshIntegration}
          onTriggerToast={ws.triggerToast}
          getLensSummary={getLensSummary}
        />

        <div
          id="left-rail-resize-handle"
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize topics panel width"
          aria-valuenow={leftRail.width}
          aria-valuemin={260}
          aria-valuemax={640}
          tabIndex={0}
          title="Drag to resize Topics panel (double-click to reset)"
          onMouseDown={leftRail.handleMouseDown}
          onKeyDown={leftRail.handleKeyDown}
          onDoubleClick={leftRail.resetWidth}
          className={`hidden lg:flex w-1.5 shrink-0 cursor-col-resize items-center justify-center transition-colors group ${
            leftRail.isResizing ? "bg-sky-500/35" : "bg-transparent hover:bg-sky-500/20"
          }`}
        >
          <span
            className={`w-0.5 h-12 rounded-full transition-colors ${
              leftRail.isResizing ? "bg-sky-400" : "bg-slate-700 group-hover:bg-sky-400"
            }`}
          />
        </div>

        <CenterWorkspacePane
          nodes={ws.visibleNodes}
          allNodes={ws.nodes}
          edges={ws.visibleEdges}
          allEdges={ws.edges}
          nodeMatchMap={ws.nodeMatchMap}
          selectedNode={ws.selectedNode}
          activeReport={ws.activeReport}
          reportRegenerating={ws.reportRegenerating}
          pptxDownloading={ws.pptxDownloading}
          briefDownloading={ws.briefDownloading}
          centerMode={ws.centerMode}
          readerTab={readerTab}
          agentDrawerOpen={ws.agentDrawerOpen}
          variantLens={ws.variantLens}
          activeVertical={ws.activeVertical}
          contextQuery={ws.contextQuery}
          relationFilter={ws.relationFilter}
          lassoModeActive={ws.lassoModeActive}
          lassoNodeIds={ws.lassoNodeIds}
          connectModeSourceId={ws.connectModeSourceId}
          weightSliderValue={ws.weightSliderValue}
          onSetCenterMode={ws.setCenterMode}
          onSetReaderTab={(tab) => ws.setRightTab(tab)}
          onCloseActiveReport={() => {
            ws.setActiveReportId(null);
            setLibraryMode("topics");
          }}
          onUpdateReport={ws.handleUpdateReport}
          onDeleteReport={ws.handleDeleteSavedReport}
          onLaunchBoardroom={() => ws.handleLaunchBoardroomMode(ws.activeReport)}
          onDownloadPptx={() => ws.handleDownloadPptx(ws.activeReport)}
          onDownloadBriefMarkdown={() => ws.handleDownloadBriefMarkdown(ws.activeReport)}
          onSetRelationFilter={ws.setRelationFilter}
          onToggleLassoMode={() => {
            const nextState = !ws.lassoModeActive;
            ws.setLassoModeActive(nextState);
            if (nextState) {
              ws.triggerToast(
                "Selection Mode ON: Drag a rectangle on the map (or click Top 4) to select topics for an AI Brief"
              );
            }
          }}
          onQuickLassoSubgraph={ws.handleQuickLassoSubgraph}
          onOpenCypherModal={ws.handleOpenCypherModal}
          onToggleConnectNode={() => {
            if (!ws.selectedNode) return;
            if (ws.connectModeSourceId) {
              ws.setConnectModeSourceId(null);
            } else {
              ws.setConnectModeSourceId(ws.selectedNode.id);
              ws.triggerToast(
                `Click another topic on the map to connect from "${ws.selectedNode.title.slice(0, 26)}…"`
              );
            }
          }}
          onSelectNode={ws.setSelectedNodeId}
          onWeightCommit={ws.handleWeightCommit}
          onSaveNote={ws.handleSaveNoteAndSyncWikilinks}
          onScopeNeighborhood={ws.handleScopeNeighborhood}
          onToggleLassoNode={ws.handleToggleLassoNode}
          onUpdateLassoNodes={ws.handleUpdateLassoNodes}
          onCreateEdgeBetween={ws.handleCreateEdgeBetween}
          getLensSummary={getLensSummary}
        />

        <RightRailInspector
          open={ws.agentDrawerOpen}
          nodes={ws.nodes}
          lassoNodeIds={ws.lassoNodeIds}
          variantLens={ws.variantLens}
          lastQuestion={ws.lastExecutedQuestion || ws.copilotQuestion}
          copilotLoading={ws.copilotLoading}
          copilotResponse={ws.copilotResponse}
          reportSaving={ws.reportSaving}
          briefHistory={ws.briefHistory}
          activeBriefId={ws.activeBriefId}
          pptxDownloading={ws.pptxDownloading}
          briefDownloading={ws.briefDownloading}
          onClose={() => ws.setAgentDrawerOpen(false)}
          onSelectNode={(id) => {
            ws.setActiveReportId(null);
            ws.setSelectedNodeId(id);
          }}
          onSaveAsReport={async (title) => {
            const saved = await ws.handleSaveReport({
              title,
              prompt: ws.lastExecutedQuestion || ws.copilotQuestion || title,
              nodeIds: scopedNodes.map((n) => n.id),
              modelContext: ws.copilotResponse?.model_context ?? ws.activeModelContext,
              synthesis: ws.copilotResponse,
            });
            if (saved) {
              setLibraryMode("reports");
              ws.setCenterMode("reader");
              ws.setAgentDrawerOpen(false);
            }
          }}
          onSelectSavedBrief={ws.handleSelectSavedBrief}
          onDeleteSavedBrief={ws.handleDeleteSavedBrief}
          onRunPresetQuestion={handleAgentWorkflowRun}
          onDownloadPptx={() => ws.handleDownloadPptx(null)}
          onDownloadBriefMarkdown={() => ws.handleDownloadBriefMarkdown(null)}
        />
      </div>

      <AgenticWorkflowBar
        scopedNodes={scopedNodes}
        selectedNode={ws.selectedNode}
        lassoNodeIds={ws.lassoNodeIds}
        copilotQuestion={ws.copilotQuestion}
        copilotLoading={ws.copilotLoading}
        modelEcosystem={ws.modelEcosystem}
        activeModelContext={ws.activeModelContext}
        activeModelPreset={ws.activeModelPreset}
        modelContextLabel={ws.modelContextLabel}
        modelRefreshing={ws.modelRefreshing}
        onSelectModelPreset={ws.handleSelectModelPreset}
        onToggleModelId={ws.handleToggleModelId}
        onRefreshModelEcosystem={() => ws.handleRefreshModelEcosystem(true)}
        onSetCopilotQuestion={ws.setCopilotQuestion}
        onRunAgentQuery={handleAgentWorkflowRun}
        onToggleLassoNode={ws.handleToggleLassoNode}
        onQuickLassoSubgraph={ws.handleQuickLassoSubgraph}
        onSelectNode={ws.setSelectedNodeId}
      />

      <IngestAndCypherModals
        ingestModalOpen={ws.ingestModalOpen}
        onCloseIngestModal={() => ws.setIngestModalOpen(false)}
        cypherModalOpen={ws.cypherModalOpen}
        onCloseCypherModal={() => ws.setCypherModalOpen(false)}
        selectedNode={ws.selectedNode}
        activeVertical={ws.activeVertical}
        cypherSql={ws.cypherSql}
        cypherGraphName={ws.cypherGraphName}
        cypherLoading={ws.cypherLoading}
        onSignalIngested={async (nodeId, toastMsg) => {
          await ws.fetchWorkspaceData(ws.activeVertical, true);
          if (nodeId) ws.setSelectedNodeId(nodeId);
          if (toastMsg) ws.triggerToast(toastMsg);
        }}
        onTriggerToast={ws.triggerToast}
      />

      <RuntimeAndGatewayModals
        llmModalOpen={ws.llmModalOpen}
        onCloseLLMModal={() => ws.setLLMModalOpen(false)}
        llmStatus={ws.llmStatus}
        llmProviderInput={ws.llmProviderInput}
        llmBaseUrlInput={ws.llmBaseUrlInput}
        llmModelInput={ws.llmModelInput}
        llmEmbedModelInput={ws.llmEmbedModelInput}
        llmSaving={ws.llmSaving}
        onSelectLLMProviderPreset={ws.handleSelectLLMProviderPreset}
        onChangeLLMBaseUrl={ws.setLLMBaseUrlInput}
        onChangeLLMModel={ws.setLLMModelInput}
        onChangeLLMEmbedModel={ws.setLLMEmbedModelInput}
        onSaveLocalLLMConfig={ws.handleSaveLocalLLMConfig}
        mcpModalOpen={ws.mcpModalOpen}
        onCloseMCPModal={() => ws.setMCPModalOpen(false)}
        mcpStatus={ws.mcpStatus}
        mcpTestResult={ws.mcpTestResult}
        onTestMCPToolCall={ws.handleTestMCPToolCall}
      />

      <CollectorAndCmdkModals
        collectorModalOpen={ws.collectorModalOpen}
        onCloseCollectorModal={() => ws.setCollectorModalOpen(false)}
        collectorStatus={ws.collectorStatus}
        collectorAllowLiveHttp={ws.collectorAllowLiveHttp}
        collectorBusyPackId={ws.collectorBusyPackId}
        onToggleAllowLiveHttp={ws.setCollectorAllowLiveHttp}
        onRunPublicCollectors={ws.handleRunPublicCollectors}
        onUpdateCollectorSchedule={ws.handleUpdateCollectorSchedule}
        cmdkOpen={ws.cmdkOpen}
        onCloseCmdk={() => ws.setCmdkOpen(false)}
        nodes={ws.nodes}
        onSelectLens={ws.setVariantLens}
        onSelectNode={ws.setSelectedNodeId}
        onDownloadPptx={() => ws.handleDownloadPptx()}
        onDownloadBriefMarkdown={() => ws.handleDownloadBriefMarkdown()}
        onOpenCollectorModal={() => {
          ws.fetchCollectorPacks();
          ws.setCollectorModalOpen(true);
        }}
      />

      <AuthSessionModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        hasSignedToken={hasSignedToken}
        onTokenChange={setHasSignedToken}
        onTriggerToast={ws.triggerToast}
      />
    </div>
  );
}
