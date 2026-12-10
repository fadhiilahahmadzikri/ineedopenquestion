'use client';

import { useRef } from 'react';
import { Controls, ReactFlow } from '@xyflow/react';
import type { InterviewBuilderDraft } from '../model/builder';
import { useFlowchartWorkspaceState } from '../model/use-flowchart-workspace-state';
import { FLOWCHART_EDGE_TYPES, FlowchartLivePullOverlay } from './FlowchartEdge';
import { FlowchartHeaderBar } from './FlowchartHeaderBar';
import { FlowchartOverlays } from './FlowchartOverlays';
import { FLOWCHART_NODE_TYPES } from './FlowchartQuestionNode';
import { FlowchartSubdialogs, FlowchartSwapContextMenu } from './FlowchartSubdialogs';

export interface FlowchartCanvasWorkspaceProps {
  interviewId?: string;
  initialDraft: InterviewBuilderDraft;
  onCommitDraftToForm: (nextDraft: InterviewBuilderDraft) => void;
  onDirtyChange: (isDirty: boolean) => void;
  getError?: (path: string) => string | undefined;
  onTouchField?: (path: string) => void;
}

/**
 * Interactive ReactFlow studio canvas rendering toolbar, interactive graph,
 * non-blocking FloatingDrawer overlays, and secondary node dialogs.
 */
export function FlowchartCanvasWorkspace({
  interviewId,
  initialDraft,
  onCommitDraftToForm,
  onDirtyChange,
  getError,
  onTouchField,
}: FlowchartCanvasWorkspaceProps) {
  const canvasWrapperRef = useRef<HTMLDivElement>(null);
  const ws = useFlowchartWorkspaceState({
    initialDraft,
    canvasWrapperRef,
    onCommitDraftToForm,
    onDirtyChange,
  });

  return (
    <>
      <FlowchartHeaderBar
        animatedEdges={ws.animatedEdges}
        onToggleAnimatedEdges={ws.toggleAnimatedEdges}
        isFlowPlaying={ws.flowIt.isPlaying}
        exportingPng={ws.exportingPng}
        onOpenPuml={() => ws.setPumlOpen(true)}
        onAutoLayout={ws.handleAutoLayout}
        onDownloadPng={() => void ws.handleDownloadPng()}
        onDownloadSvg={ws.handleDownloadSvg}
      />

      <div
        ref={canvasWrapperRef}
        className="oq-workflow-flow oq-flowchart-canvas relative min-h-0 flex-1 overflow-hidden bg-[#070a12]"
      >
        <div
          aria-hidden="true"
          className="oq-flow-animated-dots pointer-events-none absolute inset-0"
        />

        <ReactFlow
          nodes={ws.decoratedNodes}
          edges={ws.decoratedEdges}
          nodeTypes={FLOWCHART_NODE_TYPES}
          edgeTypes={FLOWCHART_EDGE_TYPES}
          onNodesChange={ws.onNodesChange}
          onEdgesChange={ws.onEdgesChange}
          onConnect={ws.handleConnect}
          onConnectStart={ws.edgeUx.handleConnectStart}
          onConnectEnd={ws.edgeUx.handleConnectEnd}
          onReconnect={ws.handleReconnect}
          onEdgeMouseEnter={ws.edgeUx.handleEdgeMouseEnter}
          onEdgeMouseLeave={ws.edgeUx.handleEdgeMouseLeave}
          onNodeDragStart={ws.handleNodeDragStart}
          onNodeDrag={ws.handleNodeDrag}
          onNodeDragStop={ws.handleNodeDragStop}
          onPaneClick={ws.clearSwapMenu}
          connectionRadius={44}
          reconnectRadius={28}
          panOnDrag={!ws.edgeUx.cablePull}
          fitView
          fitViewOptions={{ padding: 0.18 }}
          minZoom={0.25}
          maxZoom={1.6}
          nodesDraggable={!ws.flowIt.isPlaying}
          nodesConnectable={!ws.flowIt.isPlaying}
          edgesReconnectable={!ws.flowIt.isPlaying}
          proOptions={{ hideAttribution: true }}
        >
          <Controls position="bottom-left" showInteractive={false} />
          <FlowchartLivePullOverlay cablePull={ws.edgeUx.cablePull} />
        </ReactFlow>

        <FlowchartOverlays
          canUndo={ws.history.canUndo}
          canRedo={ws.history.canRedo}
          isDirty={ws.history.isDirty}
          onUndo={ws.history.undo}
          onRedo={ws.history.redo}
          onSave={ws.handleSaveToForm}
          guideOpen={ws.guideOpen}
          onToggleGuide={ws.toggleGuide}
          onCloseGuide={ws.closeGuide}
          flowItState={ws.flowIt.state}
          flowItNodeLabel={ws.flowItNodeLabel}
          onStopFlowIt={ws.flowIt.stopFlowIt}
          colorQuestion={ws.colorQuestion}
          colorOrderNumber={ws.colorIndex + 1}
          onChangeNodeColor={ws.handleChangeNodeColor}
          onCloseColorPicker={ws.dismissColorPicker}
        />

        <FlowchartSwapContextMenu
          swapMenu={ws.swapMenu}
          onConfirmSwap={ws.confirmSwapOrder}
          onDismiss={ws.clearSwapMenu}
        />
      </div>

      <FlowchartSubdialogs
        interviewId={interviewId}
        draft={ws.activeDraft}
        pendingEdgeDescription={ws.pendingEdgeConfirm?.description ?? null}
        onDismissEdgeConfirm={ws.dismissEdgeConfirm}
        onConfirmEdgeChange={ws.confirmEdgeChange}
        deleteQuestion={ws.deleteQuestion}
        deleteIndex={ws.deleteIndex}
        onDismissDelete={ws.dismissDelete}
        onExecuteDelete={ws.executeDeleteQuestion}
        editingQuestion={ws.editingQuestion}
        editingIndex={ws.editingIndex}
        onDismissEdit={ws.dismissEdit}
        onPatchEditingQuestion={ws.handlePatchEditingQuestion}
        pumlOpen={ws.pumlOpen}
        onPumlOpenChange={ws.setPumlOpen}
        onApplyPumlDraft={ws.handleApplyPumlDraft}
        getError={getError}
        onTouchField={onTouchField}
      />
    </>
  );
}
