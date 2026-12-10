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
 * Interactive ReactFlow studio canvas rendering visual toolbar, interactive graph,
 * vertical/horizontal layouts, multi-style connectors, non-blocking drawers,
 * interactive Git-style history preview dock, and centered bottom node creator.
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
    interviewId,
    initialDraft,
    canvasWrapperRef,
    onCommitDraftToForm,
    onDirtyChange,
  });

  return (
    <>
      <FlowchartHeaderBar
        orientation={ws.activeSnapshot.orientation}
        onChangeOrientation={ws.handleChangeOrientation}
        arrowStyle={ws.activeSnapshot.arrowStyle}
        onChangeArrowStyle={ws.handleChangeArrowStyle}
        animatedEdges={ws.animatedEdges}
        onToggleAnimatedEdges={ws.toggleAnimatedEdges}
        edgeColorsOpen={ws.edgeColorsOpen}
        onToggleEdgeColors={ws.toggleEdgeColors}
        isFlowPlaying={ws.flowIt.isPlaying}
        exportingPng={ws.exportingPng}
        onOpenNewWorkspace={ws.requestNewWorkspace}
        onOpenCreateNode={() => ws.setNodeCreatorOpen(true)}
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
          nodesDraggable={!ws.flowIt.isPlaying && !ws.history.previewEntry}
          nodesConnectable={!ws.flowIt.isPlaying && !ws.history.previewEntry}
          edgesReconnectable={!ws.flowIt.isPlaying && !ws.history.previewEntry}
          proOptions={{ hideAttribution: true }}
        >
          <Controls position="bottom-left" showInteractive={false} />
          <FlowchartLivePullOverlay
            cablePull={ws.edgeUx.cablePull}
            arrowStyle={ws.activeSnapshot.arrowStyle}
          />
        </ReactFlow>

        <FlowchartOverlays
          canUndo={ws.history.canUndo}
          canRedo={ws.history.canRedo}
          isDirty={ws.history.isDirty}
          unsavedActionCount={ws.history.unsavedActionCount}
          historyEntries={ws.history.timelineEntries}
          activeTimelineIndex={ws.history.activeTimelineIndex}
          previewIndex={ws.history.previewIndex}
          previewDiff={ws.previewDiff}
          onUndo={ws.handleUndo}
          onRedo={ws.handleRedo}
          onPreviewHistory={ws.handlePreviewHistory}
          onCommitHistoryJump={ws.handleCommitHistoryJump}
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
          edgeColorsOpen={ws.edgeColorsOpen}
          edgeColors={ws.activeDraft.flowchartEdgeColors}
          onChangeEdgeColor={ws.handleChangeEdgeColor}
          onResetAllEdgeColors={ws.handleResetAllEdgeColors}
          onCloseEdgeColors={ws.dismissEdgeColors}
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
        nodeCreatorOpen={ws.nodeCreatorOpen}
        onNodeCreatorOpenChange={ws.setNodeCreatorOpen}
        onCreateVisualNode={ws.handleCreateVisualNode}
        newWorkspaceConfirmOpen={ws.newWorkspaceConfirmOpen}
        onNewWorkspaceConfirmOpenChange={ws.setNewWorkspaceConfirmOpen}
        onConfirmNewWorkspace={() => ws.confirmNewWorkspace()}
        getError={getError}
        onTouchField={onTouchField}
      />
    </>
  );
}
