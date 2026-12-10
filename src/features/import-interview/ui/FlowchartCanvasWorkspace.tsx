'use client';

import { useRef, useState } from 'react';
import { Controls, PanOnScrollMode, ReactFlow } from '@xyflow/react';
import { BentoWorkspaceCanvas, BentoWorkspaceShell } from '@/shared/ui/bento-workspace-shell';
import type { InterviewBuilderDraft } from '../model/builder';
import { FlowItSpectrumProvider } from '../model/flow-it-spectrum-context';
import { useFlowchartWorkspaceState } from '../model/use-flowchart-workspace-state';
import { FlowchartCanvasContextMenu } from './FlowchartCanvasContextMenu';
import { FLOWCHART_EDGE_TYPES, FlowchartLivePullOverlay } from './FlowchartEdge';
import { FlowchartHeaderBar } from './FlowchartHeaderBar';
import { FlowchartHistorySidebar } from './FlowchartHistorySidebar';
import { FlowchartOverlays } from './FlowchartOverlays';
import { FLOWCHART_NODE_TYPES } from './FlowchartQuestionNode';
import { FlowchartSubdialogs } from './FlowchartSubdialogs';
import { FlowchartToolSidebar } from './FlowchartToolSidebar';

export interface FlowchartCanvasWorkspaceProps {
  interviewId?: string;
  initialDraft: InterviewBuilderDraft;
  onCommitDraftToForm: (nextDraft: InterviewBuilderDraft) => void;
  onDirtyChange: (isDirty: boolean) => void;
  getError?: (path: string) => string | undefined;
  onTouchField?: (path: string) => void;
}

/**
 * Interactive ReactFlow studio hosting internal Bento Left Tools Sidebar, Figma-style
 * panOnScroll / Ctrl+Scroll zoom canvas, right-click node/edge context menus,
 * expandable Right History Sidebar, non-blocking drawers, and Flow It live playback.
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
  const [toolsOpen, setToolsOpen] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true,
  );
  const [historySidebarOpen, setHistorySidebarOpen] = useState(false);

  const ws = useFlowchartWorkspaceState({
    interviewId,
    initialDraft,
    canvasWrapperRef,
    onCommitDraftToForm,
    onDirtyChange,
  });

  const dismissMenus = () => {
    ws.clearSwapMenu();
    ws.clearContextMenu();
  };

  return (
    <FlowItSpectrumProvider value={ws.flowIt.spectrumBars}>
      <FlowchartHeaderBar
        toolsOpen={toolsOpen}
        onToggleTools={() => setToolsOpen((prev) => !prev)}
        historySidebarOpen={historySidebarOpen}
        onToggleHistorySidebar={() => setHistorySidebarOpen((prev) => !prev)}
        exportingPng={ws.exportingPng}
        onDownloadPng={() => void ws.handleDownloadPng()}
        onDownloadSvg={ws.handleDownloadSvg}
      />

      <BentoWorkspaceShell>
        <FlowchartToolSidebar
          open={toolsOpen}
          onCloseMobile={() => setToolsOpen(false)}
          orientation={ws.activeSnapshot.orientation}
          onChangeOrientation={ws.handleChangeOrientation}
          arrowStyle={ws.activeSnapshot.arrowStyle}
          onChangeArrowStyle={ws.handleChangeArrowStyle}
          edgePattern={ws.activeSnapshot.edgePattern}
          onChangeEdgePattern={ws.handleChangeEdgePattern}
          animateEdges={ws.activeSnapshot.animateEdges}
          onToggleAnimateEdges={ws.handleToggleAnimateEdges}
          edgeColorsOpen={ws.edgeColorsOpen}
          onToggleEdgeColors={ws.toggleEdgeColors}
          isFlowPlaying={ws.flowIt.isPlaying}
          onOpenNewWorkspace={ws.requestNewWorkspace}
          onSpawnEmptyNode={ws.handleSpawnNodeAtViewportCenter}
          onAutoLayout={ws.handleAutoLayout}
          onOpenPuml={() => ws.setPumlOpen(true)}
        />

        <BentoWorkspaceCanvas
          ref={canvasWrapperRef}
          className="oq-workflow-flow oq-flowchart-canvas"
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
            onEdgeContextMenu={ws.handleEdgeContextMenu}
            onNodeContextMenu={ws.handleNodeContextMenu}
            onNodeDragStart={(event, node, nodesList) => {
              dismissMenus();
              ws.handleNodeDragStart(event, node, nodesList);
            }}
            onNodeDrag={ws.handleNodeDrag}
            onNodeDragStop={ws.handleNodeDragStop}
            onPaneClick={dismissMenus}
            onMoveStart={dismissMenus}
            connectionRadius={44}
            reconnectRadius={28}
            panOnScroll
            panOnScrollMode={PanOnScrollMode.Free}
            panOnScrollSpeed={0.85}
            zoomOnScroll={false}
            zoomOnPinch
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
            historySidebarOpen={historySidebarOpen}
            onHistorySidebarOpenChange={setHistorySidebarOpen}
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

          <FlowchartCanvasContextMenu
            swapMenu={ws.swapMenu}
            contextMenu={ws.contextMenu}
            isFlowPlaying={ws.flowIt.isPlaying}
            onConfirmSwap={ws.confirmSwapOrder}
            onDismissSwap={ws.clearSwapMenu}
            onDismissContext={ws.clearContextMenu}
            onDetachSingleEdge={ws.handleDetachSingleEdge}
            onDetachNodeOutgoing={ws.handleDetachOutgoingEdges}
            onSetStartQuestion={ws.handleSetStartQuestion}
            onEditQuestion={ws.handleEditQuestion}
            onOpenColorPicker={ws.handleOpenColorPicker}
            onDeleteQuestion={ws.handleDeleteQuestion}
            onToggleFlowIt={ws.handleToggleFlowIt}
          />
        </BentoWorkspaceCanvas>

        <FlowchartHistorySidebar
          open={historySidebarOpen}
          entries={ws.history.timelineEntries}
          activeIndex={ws.history.activeTimelineIndex}
          previewIndex={ws.history.previewIndex}
          previewDiff={ws.previewDiff}
          disabled={ws.flowIt.isPlaying}
          onPreviewHistory={ws.handlePreviewHistory}
          onCommitHistoryJump={ws.handleCommitHistoryJump}
          onCollapseToPopper={() => setHistorySidebarOpen(false)}
        />
      </BentoWorkspaceShell>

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
        drawerNodeQuestion={ws.drawerNodeQuestion}
        drawerNodeIndex={ws.drawerNodeIndex}
        onDismissNodeDrawer={ws.dismissNodeDrawer}
        onSaveDrawerNode={ws.handleSaveDrawerNode}
        pumlOpen={ws.pumlOpen}
        onPumlOpenChange={ws.setPumlOpen}
        onApplyPumlDraft={ws.handleApplyPumlDraft}
        newWorkspaceConfirmOpen={ws.newWorkspaceConfirmOpen}
        onNewWorkspaceConfirmOpenChange={ws.setNewWorkspaceConfirmOpen}
        onConfirmNewWorkspace={ws.confirmNewWorkspace}
        getError={getError}
        onTouchField={onTouchField}
      />
    </FlowItSpectrumProvider>
  );
}
