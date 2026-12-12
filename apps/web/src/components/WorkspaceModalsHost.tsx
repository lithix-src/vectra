"use client";

import React from "react";
import AuthSessionModal from "@/components/modals/AuthSessionModal";
import CollectorAndCmdkModals from "@/components/modals/CollectorAndCmdkModals";
import IngestAndCypherModals from "@/components/modals/IngestAndCypherModals";
import RuntimeAndGatewayModals from "@/components/modals/RuntimeAndGatewayModals";
import type { useVectraWorkspace } from "@/hooks/useVectraWorkspace";

interface WorkspaceModalsHostProps {
  ws: ReturnType<typeof useVectraWorkspace>;
  authModalOpen: boolean;
  onCloseAuthModal: () => void;
  hasSignedToken: boolean;
  onTokenChange: (hasToken: boolean) => void;
}

export default function WorkspaceModalsHost({
  ws,
  authModalOpen,
  onCloseAuthModal,
  hasSignedToken,
  onTokenChange,
}: WorkspaceModalsHostProps) {
  return (
    <>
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
        onClose={onCloseAuthModal}
        hasSignedToken={hasSignedToken}
        onTokenChange={onTokenChange}
        onTriggerToast={ws.triggerToast}
      />
    </>
  );
}
