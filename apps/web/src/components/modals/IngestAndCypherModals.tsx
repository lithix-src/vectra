"use client";

import React from "react";
import { CypherMathModal, CypherMathModalProps } from "@/components/modals/CypherMathModal";
import { IngestSignalModal, IngestSignalModalProps } from "@/components/modals/IngestSignalModal";
import { CanonicalNodeItem } from "@/types/vectra";

export { CypherMathModal, IngestSignalModal };
export type { CypherMathModalProps, IngestSignalModalProps };

export interface IngestAndCypherModalsProps {
  ingestModalOpen: boolean;
  onCloseIngestModal: () => void;
  cypherModalOpen: boolean;
  onCloseCypherModal: () => void;
  selectedNode: CanonicalNodeItem | null;
  activeVertical: string;
  cypherSql: string;
  cypherGraphName: string;
  cypherLoading: boolean;
  onSignalIngested: (nodeId?: string, toastMsg?: string) => Promise<void>;
  onTriggerToast: (msg: string) => void;
}

export default function IngestAndCypherModals(props: IngestAndCypherModalsProps) {
  return (
    <>
      <IngestSignalModal
        open={props.ingestModalOpen}
        onClose={props.onCloseIngestModal}
        onSignalIngested={props.onSignalIngested}
        onTriggerToast={props.onTriggerToast}
      />
      <CypherMathModal
        open={props.cypherModalOpen}
        onClose={props.onCloseCypherModal}
        selectedNode={props.selectedNode}
        activeVertical={props.activeVertical}
        cypherSql={props.cypherSql}
        cypherGraphName={props.cypherGraphName}
        cypherLoading={props.cypherLoading}
        onTriggerToast={props.onTriggerToast}
      />
    </>
  );
}
