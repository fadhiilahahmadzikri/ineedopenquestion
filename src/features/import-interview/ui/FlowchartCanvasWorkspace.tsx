'use client';

import { useEffect, useRef, useState, type DragEvent, type MutableRefObject } from 'react';
import {
  Controls,
  Panel,
  PanOnScrollMode,
  ReactFlow,
  SelectionMode,
} from '@xyflow/react';
import { ArrowLeftRightIcon, HandIcon, MousePointer2Icon, Trash2Icon, XIcon } from 'lucide-react';
import type { FlowchartNodePositions } from '@/entities/interview';
import { cn } from '@/shared/lib/utils';
import { BentoWorkspaceCanvas, BentoWorkspaceShell } from '@/shared/ui/bento-workspace-shell';
import { Button } from '@/shared/ui/button';
import {
  FLOWCHART_PALETTE_DRAG_MIME,
  type FlowchartDiagramPaletteKind,
} from '../lib/node-shape';

const MULTI_SELECT_KEYS = ['Shift', 'Meta', 'Control'];
import type { BuilderQuestion, InterviewBuilderDraft } from '../model/builder';
import type { BuilderUnsavedChangesReport } from '../model/builder-unsaved-diff';
import { FlowItSpectrumProvider } from '../model/flow-it-spectrum-context';
import { useFlowchartWorkspaceState } from '../model/use-flowchart-workspace-state';
import { FlowchartCanvasContextMenu } from './FlowchartCanvasContextMenu';
import { FLOWCHART_EDGE_TYPES, FlowchartLivePullOverlay } from './FlowchartEdge';
import { FlowchartHeaderBar } from './FlowchartHeaderBar';
import { FlowchartHistorySidebar } from './FlowchartHistorySidebar';
import { FlowchartMiniMap } from './FlowchartMiniMap';
import { FlowchartOverlays } from './FlowchartOverlays';
import { FLOWCHART_NODE_TYPES } from './FlowchartQuestionNode';
import { FlowchartSubdialogs } from './FlowchartSubdialogs';
import { FlowchartToolSidebar } from './FlowchartToolSidebar';

export interface FlowchartWorkspaceActionsHandle {
  saveToForm: () => void;
  discardChanges: () => void;
}

export interface FlowchartCanvasWorkspaceProps {
  interviewId?: string;
  initialDraft: InterviewBuilderDraft;
  sessionBaselineQuestions?: readonly BuilderQuestion[];
  sessionBaselinePositions?: FlowchartNodePositions;
  onCommitDraftToForm: (nextDraft: InterviewBuilderDraft) => void;
  onDirtyChange: (isDirty: boolean) => void;
  onUnsavedChangeCountChange?: (count: number) => void;
  onUnsavedChangesReportChange?: (report: BuilderUnsavedChangesReport) => void;
  actionsRef?: MutableRefObject<FlowchartWorkspaceActionsHandle | null>;
  getError?: (path: string) => string | undefined;
  onTouchField?: (path: string) => void;
}

/**
 * Interactive ReactFlow studio hosting internal Bento Left Tools Sidebar, Figma/Draw.io-style
 * marquee box selection (`selectionOnDrag`), Backspace batch delete, panOnScroll / Ctrl+Scroll
 * zoom canvas, right-click node/edge context menus, expandable Right History Sidebar, and Flow It.
 */
export function FlowchartCanvasWorkspace({
  interviewId,
  initialDraft,
  sessionBaselineQuestions,
  sessionBaselinePositions,
  onCommitDraftToForm,
  onDirtyChange,
  onUnsavedChangeCountChange,
  onUnsavedChangesReportChange,
  actionsRef,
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
    sessionBaselineQuestions,
    sessionBaselinePositions,
    canvasWrapperRef,
    onCommitDraftToForm,
    onDirtyChange,
    onUnsavedChangeCountChange,
    onUnsavedChangesReportChange,
  });

  useEffect(() => {
    if (!actionsRef) return;
    actionsRef.current = {
      saveToForm: ws.handleSaveToForm,
      discardChanges: ws.handleDiscardChanges,
    };
    return () => {
      actionsRef.current = null;
    };
  }, [actionsRef, ws.handleDiscardChanges, ws.handleSaveToForm]);

  const dismissMenus = () => {
    ws.clearSwapMenu();
    ws.clearContextMenu();
  };

  const interactionsLocked = ws.flowIt.isActive || Boolean(ws.history.previewEntry);
  const isCleanView = ws.viewModes.canvasChromeMode === 'clean';
  const selectModeActive = ws.interactionMode === 'select';
  const multiSelectedCount = ws.selectedQuestionIds.length;

  const handleCanvasDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (interactionsLocked) return;
    if (event.dataTransfer.types.includes(FLOWCHART_PALETTE_DRAG_MIME)) {
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
    }
  };

  const handleCanvasDrop = (event: DragEvent<HTMLDivElement>) => {
    if (interactionsLocked) return;
    const kind = event.dataTransfer.getData(FLOWCHART_PALETTE_DRAG_MIME) as
      | FlowchartDiagramPaletteKind
      | '';
    if (!kind) return;
    event.preventDefault();
    const dropPoint =
      typeof ws.screenToFlowPosition === 'function'
        ? ws.screenToFlowPosition({ x: event.clientX, y: event.clientY })
        : undefined;
    ws.handlePaletteAction(kind, dropPoint);
  };

  return (
    <FlowItSpectrumProvider value={ws.flowIt.mediaFrame}>
      {!isCleanView ? (
        <FlowchartHeaderBar
          toolsOpen={toolsOpen}
          onToggleTools={() => setToolsOpen((prev) => !prev)}
          historySidebarOpen={historySidebarOpen}
          onToggleHistorySidebar={() => setHistorySidebarOpen((prev) => !prev)}
          searchOpen={ws.search.open}
          onToggleSearch={ws.search.toggleSearch}
          isFlowPlaying={ws.flowIt.isPlaying}
          isFlowPaused={ws.flowIt.isPaused}
          onToggleFlowIt={ws.handleToggleFlowIt}
          onStopFlowIt={ws.flowIt.stopFlowIt}
          exportingPng={ws.exportingPng}
          onDownloadPng={() => ws.handleDownloadPng()}
          onDownloadSvg={ws.handleDownloadSvg}
          onDownloadPuml={ws.handleDownloadPuml}
        />
      ) : null}

      <BentoWorkspaceShell>
        {!isCleanView ? (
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
            highlightWidth={ws.activeSnapshot.highlightWidth}
            onChangeHighlightWidth={ws.handleChangeHighlightWidth}
            edgeColorsOpen={ws.edgeColorsOpen}
            onToggleEdgeColors={ws.toggleEdgeColors}
            nodeViewMode={ws.viewModes.nodeViewMode}
            onChangeNodeViewMode={ws.viewModes.setNodeViewMode}
            canvasChromeMode={ws.viewModes.canvasChromeMode}
            onToggleCleanView={ws.viewModes.toggleCleanView}
            minimapOpen={ws.viewModes.minimapOpen}
            onToggleMinimap={ws.viewModes.toggleMinimap}
            isFlowPlaying={ws.flowIt.isActive}
            onOpenNewWorkspace={ws.requestNewWorkspace}
            onPaletteAction={(kind) => ws.handlePaletteAction(kind)}
            onAutoLayout={ws.handleAutoLayout}
            onOpenPuml={() => ws.setPumlOpen(true)}
          />
        ) : null}

        <BentoWorkspaceCanvas
          ref={canvasWrapperRef}
          onDragOver={handleCanvasDragOver}
          onDrop={handleCanvasDrop}
          className={cn(
            'oq-workflow-flow oq-flowchart-canvas',
            ws.interactionMode === 'hand' && 'cursor-grab active:cursor-grabbing',
          )}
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
            onEdgeClick={(event, edge) => {
              dismissMenus();
              if (edge.data?.isBranchChoicePending && edge.data.onChooseBranch) {
                event.stopPropagation();
                edge.data.onChooseBranch(
                  edge.source,
                  edge.data.sourceHandleKind === 'negativeNext' ? 'negative' : 'positive',
                );
              }
            }}
            onEdgeContextMenu={ws.handleEdgeContextMenu}
            onNodeContextMenu={ws.handleNodeContextMenu}
            onPaneContextMenu={ws.handlePaneContextMenu}
            onSelectionContextMenu={ws.handleSelectionContextMenu}
            onBeforeDelete={ws.handleBeforeDeleteElements}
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
            nodeDragThreshold={1}
            panOnScroll
            panOnScrollMode={PanOnScrollMode.Free}
            panOnScrollSpeed={0.85}
            zoomOnScroll={false}
            zoomOnPinch
            selectionOnDrag={selectModeActive && !ws.edgeUx.cablePull && !interactionsLocked}
            selectionMode={SelectionMode.Partial}
            panOnDrag={
              ws.edgeUx.cablePull
                ? false
                : selectModeActive
                  ? [1]
                  : [0, 1]
            }
            panActivationKeyCode="Space"
            multiSelectionKeyCode={MULTI_SELECT_KEYS}
            deleteKeyCode={null}
            disableKeyboardA11y
            fitView
            fitViewOptions={{ padding: 0.18 }}
            minZoom={0.25}
            maxZoom={1.6}
            nodesDraggable={!interactionsLocked}
            nodesConnectable={!interactionsLocked}
            edgesReconnectable={!interactionsLocked}
            proOptions={{ hideAttribution: true }}
          >
            {!isCleanView && multiSelectedCount >= 2 ? (
              <Panel position="top-left" className="!m-3">
                <div
                  role="region"
                  aria-label={`${multiSelectedCount} node terpilih`}
                  className="flex items-center gap-1.5 rounded-xl border border-sky-400/35 bg-surface-tray/95 px-2.5 py-1.5 text-xs shadow-[var(--shadow-clerk-card)] backdrop-blur-sm"
                >
                  <span className="font-semibold tabular-nums text-foreground">
                    {multiSelectedCount} dipilih
                  </span>
                  {multiSelectedCount === 2 ? (
                    <Button
                      type="button"
                      variant="secondary"
                      size="xs"
                      disabled={interactionsLocked}
                      onClick={() =>
                        ws.swapQuestionNodesById(
                          ws.selectedQuestionIds[0]!,
                          ws.selectedQuestionIds[1]!,
                        )
                      }
                      aria-label="Tukar urutan dan posisi node terpilih"
                    >
                      <ArrowLeftRightIcon data-icon="inline-start" aria-hidden="true" />
                      Tukar
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    variant="destructive"
                    size="xs"
                    disabled={interactionsLocked}
                    onClick={ws.handleDeleteSelectedNodes}
                    aria-label="Hapus node terpilih"
                  >
                    <Trash2Icon data-icon="inline-start" aria-hidden="true" />
                    Hapus
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    onClick={ws.handleClearSelection}
                    aria-label="Batalkan pilihan"
                  >
                    <XIcon aria-hidden="true" />
                  </Button>
                </div>
              </Panel>
            ) : null}

            {(ws.viewModes.minimapOpen || !isCleanView) ? (
              <Panel position="bottom-left" className="!m-3 hidden flex-col items-start gap-2 md:flex">
                {ws.viewModes.minimapOpen ? (
                  <FlowchartMiniMap
                    onHide={() => ws.viewModes.setMinimapOpen(false)}
                    onPaneContextMenu={ws.handlePaneContextMenu}
                  />
                ) : null}

                {!isCleanView ? (
                  <div className="flex items-center gap-1.5">
                    <div
                      role="group"
                      aria-label="Mode kursor kanvas"
                      className="flex items-center gap-0.5 rounded-[10px] border border-white/10 bg-surface-tray p-[3px] shadow-[var(--shadow-clerk-card)]"
                    >
                      <button
                        type="button"
                        aria-pressed={selectModeActive}
                        aria-label="Mode pilih dan blok seleksi (V)"
                        title="Pilih & Blok Seleksi (V)"
                        onClick={() => ws.setInteractionMode('select')}
                        className={cn(
                          'flex size-[30px] cursor-pointer items-center justify-center rounded-[7px] transition-colors',
                          selectModeActive
                            ? 'bg-primary text-primary-foreground shadow-xs'
                            : 'bg-card text-foreground hover:bg-muted',
                        )}
                      >
                        <MousePointer2Icon className="size-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        aria-pressed={!selectModeActive}
                        aria-label="Mode geser kanvas (H)"
                        title="Geser Kanvas / Hand (H atau tahan Spasi)"
                        onClick={() => ws.setInteractionMode('hand')}
                        className={cn(
                          'flex size-[30px] cursor-pointer items-center justify-center rounded-[7px] transition-colors',
                          !selectModeActive
                            ? 'bg-primary text-primary-foreground shadow-xs'
                            : 'bg-card text-foreground hover:bg-muted',
                        )}
                      >
                        <HandIcon className="size-3.5" aria-hidden="true" />
                      </button>
                    </div>
                    <Controls showInteractive={false} className="!static !m-0" />
                  </div>
                ) : null}
              </Panel>
            ) : null}

            <FlowchartLivePullOverlay
              cablePull={ws.edgeUx.cablePull}
              arrowStyle={ws.activeSnapshot.arrowStyle}
            />
          </ReactFlow>

          <FlowchartOverlays
            canUndo={ws.history.canUndo}
            canRedo={ws.history.canRedo}
            isDirty={ws.unsavedChangeCount > 0}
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
            activeFlowQuestion={ws.activeFlowQuestion}
            onPauseFlowIt={ws.flowIt.pauseFlowIt}
            onResumeFlowIt={ws.flowIt.resumeFlowIt}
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
            search={ws.search}
            cleanViewActive={isCleanView}
          />

          <FlowchartCanvasContextMenu
            swapMenu={ws.swapMenu}
            contextMenu={ws.contextMenu}
            isFlowPlaying={ws.flowIt.isPlaying}
            isFlowPaused={ws.flowIt.isPaused}
            nodeViewMode={ws.viewModes.nodeViewMode}
            canvasChromeMode={ws.viewModes.canvasChromeMode}
            minimapOpen={ws.viewModes.minimapOpen}
            onConfirmSwap={ws.confirmSwapOrder}
            onDismissSwap={ws.clearSwapMenu}
            onDismissContext={ws.clearContextMenu}
            onDetachSingleEdge={ws.handleDetachSingleEdge}
            onDetachNodeOutgoing={ws.handleDetachOutgoingEdges}
            onSetStartQuestion={ws.handleSetStartQuestion}
            onEditQuestion={ws.handleEditQuestion}
            onOpenColorPicker={ws.handleOpenColorPicker}
            onDeleteQuestion={ws.handleDeleteQuestion}
            onSwapSelectedNodes={ws.swapQuestionNodesById}
            onDeleteSelectedNodes={ws.handleDeleteSelectedNodes}
            onToggleFlowIt={ws.handleToggleFlowItFromStart}
            onStopFlowIt={ws.flowIt.stopFlowIt}
            onSpawnNodeAtPoint={ws.spawnAndOpenNodeDrawer}
            onToggleSimpleView={ws.viewModes.toggleSimpleView}
            onToggleCleanView={ws.viewModes.toggleCleanView}
            onToggleMinimap={ws.viewModes.toggleMinimap}
            onFitView={() => ws.handleFitView(240)}
            onOpenShortcuts={() => ws.editorApi.openShortcuts?.()}
          />
        </BentoWorkspaceCanvas>

        {!isCleanView ? (
          <FlowchartHistorySidebar
            open={historySidebarOpen}
            entries={ws.history.timelineEntries}
            activeIndex={ws.history.activeTimelineIndex}
            previewIndex={ws.history.previewIndex}
            previewDiff={ws.previewDiff}
            disabled={ws.flowIt.isActive}
            onPreviewHistory={ws.handlePreviewHistory}
            onCommitHistoryJump={ws.handleCommitHistoryJump}
            onCollapseToPopper={() => setHistorySidebarOpen(false)}
          />
        ) : null}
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
