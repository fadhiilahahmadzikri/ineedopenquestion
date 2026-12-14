'use client';

import { useCallback, useEffect, useMemo, useState, type RefObject } from 'react';
import {
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
  type Edge,
} from '@xyflow/react';
import type { FlowchartNodePositions } from '@/entities/interview';
import {
  collectSessionEditedQuestionIds,
  type BuilderQuestion,
  type InterviewBuilderDraft,
} from './builder';
import {
  buildFlowchartUnsavedChangesReport,
  computeFlowchartSnapshotDiff,
} from './flowchart-diff';
import type { BuilderUnsavedChangesReport } from './builder-unsaved-diff';
import {
  collectFlowchartNodePositions,
  focusFlowchartNodeInViewport,
  resolveFlowchartViewportMotionMs,
  resolveFlowItNodeLabel,
  resolveViewportCenterFlowPoint,
} from './flowchart-workspace-decorations';
import { useFlowchartDecoratedGraphSync } from './use-flowchart-graph-sync';
import {
  buildFlowchartGraph,
  type FlowchartEdge,
  type FlowchartNode,
} from './interview-flowchart';
import { useFlowchartSelectionAndPalette } from './use-flowchart-selection-and-palette';
import { useFlowchartContextMenu } from './use-flowchart-context-menu';
import { useFlowchartDragSwap } from './use-flowchart-drag-swap';
import { useFlowchartEdgeInteractions } from './use-flowchart-edge-interactions';
import { useFlowchartEditorHotkeys } from './use-flowchart-editor-hotkeys';
import { resolveSelectedFlowStartId } from './flow-it-traversal';
import { useFlowchartFlowIt } from './use-flowchart-flow-it';
import { useFlowchartHistory } from './use-flowchart-history';
import {
  useFlowchartPositionTween,
  type FlowchartPositionTransitionMode,
} from './use-flowchart-position-tween';
import { useFlowchartSearch } from './use-flowchart-search';
import { useFlowchartStyleActions } from './use-flowchart-style-actions';
import { useFlowchartViewModes } from './use-flowchart-view-modes';
import { useFlowchartWorkspaceDialogs } from './use-flowchart-workspace-dialogs';
import { resolveInitialWorkspaceSeeds, useFlowchartWorkspaceIo } from './use-flowchart-workspace-io';

interface UseFlowchartWorkspaceStateOptions {
  interviewId?: string;
  initialDraft: InterviewBuilderDraft;
  sessionBaselineQuestions?: readonly BuilderQuestion[];
  sessionBaselinePositions?: FlowchartNodePositions;
  canvasWrapperRef: RefObject<HTMLDivElement | null>;
  onCommitDraftToForm: (nextDraft: InterviewBuilderDraft) => void;
  onDirtyChange: (isDirty: boolean) => void;
  onUnsavedChangeCountChange?: (count: number) => void;
  onUnsavedChangesReportChange?: (report: BuilderUnsavedChangesReport) => void;
}

/**
 * Orchestrates ReactFlow canvas rendering, snapshot Undo/Redo, interpolated position tweening,
 * Flow It audio lifecycle + isolated FFT spectrum, branch path isolation, Git-style diff preview,
 * and unified right-click node/edge context menus.
 */
export function useFlowchartWorkspaceState({
  interviewId,
  initialDraft,
  sessionBaselineQuestions,
  sessionBaselinePositions,
  canvasWrapperRef,
  onCommitDraftToForm,
  onDirtyChange,
  onUnsavedChangeCountChange,
  onUnsavedChangesReportChange,
}: UseFlowchartWorkspaceStateOptions) {
  const reactFlow = useReactFlow<FlowchartNode, FlowchartEdge>();

  const seeds = useMemo(
    () => resolveInitialWorkspaceSeeds({ interviewId, initialDraft }),
    [interviewId, initialDraft],
  );

  const [transitionMode, setTransitionMode] =
    useState<FlowchartPositionTransitionMode>('instant');
  const [branchHoverEdgeId, setBranchHoverEdgeId] = useState<string | null>(null);

  const viewModes = useFlowchartViewModes({
    nodeViewMode: seeds.hydrated.nodeViewMode,
    canvasChromeMode: seeds.hydrated.canvasChromeMode,
    minimapOpen: seeds.hydrated.minimapOpen,
  });

  const history = useFlowchartHistory({
    initialDraft: seeds.hydrated.draft,
    initialSnapshot: seeds.initialSeedSnapshot,
    baselineSnapshot: seeds.initialBaselineSnapshot,
    restoredDirtyOnInit: seeds.restoredDirtyOnInit,
  });

  const activeDraft = history.draft;
  const activeSnapshot = history.snapshot;
  const displayedSnapshot = history.previewEntry?.snapshot ?? activeSnapshot;

  const unsavedChangesReport = useMemo(
    () => buildFlowchartUnsavedChangesReport(history.baselineSnapshot, history.snapshot),
    [history.baselineSnapshot, history.snapshot],
  );
  const unsavedChangeCount = unsavedChangesReport.totalCount;

  useEffect(() => {
    onDirtyChange(unsavedChangeCount > 0);
    onUnsavedChangeCountChange?.(unsavedChangeCount);
    onUnsavedChangesReportChange?.(unsavedChangesReport);
  }, [
    onDirtyChange,
    onUnsavedChangeCountChange,
    onUnsavedChangesReportChange,
    unsavedChangeCount,
    unsavedChangesReport,
  ]);

  const sessionEditedNodeIds = useMemo(
    () =>
      collectSessionEditedQuestionIds({
        baselineQuestions: sessionBaselineQuestions ?? initialDraft.questions,
        currentQuestions: activeDraft.questions,
        baselinePositions: sessionBaselinePositions ?? seeds.initialBaselineSnapshot.positions,
        currentPositions: activeSnapshot.positions,
      }),
    [activeDraft.questions, activeSnapshot.positions, initialDraft.questions, seeds.initialBaselineSnapshot.positions, sessionBaselinePositions, sessionBaselineQuestions],
  );

  const handleFocusNode = useCallback(
    (nodeId: string) => focusFlowchartNodeInViewport(reactFlow, nodeId),
    [reactFlow],
  );

  const handleFitView = useCallback(
    (duration = 300) => {
      void reactFlow.fitView({
        padding: 0.18,
        duration: resolveFlowchartViewportMotionMs(duration),
      });
    },
    [reactFlow],
  );

  const flowIt = useFlowchartFlowIt({
    draft: activeDraft,
    onFocusNode: handleFocusNode,
  });

  const effectiveTransitionMode: FlowchartPositionTransitionMode = history.previewEntry
    ? 'preview'
    : transitionMode;

  const [{ nodes: initialNodes, edges: initialEdges }] = useState(() =>
    buildFlowchartGraph(seeds.initialSeedSnapshot.draft, seeds.initialSeedSnapshot.positions, {
      animatedEdges: seeds.initialSeedSnapshot.animateEdges,
      edgePattern: seeds.initialSeedSnapshot.edgePattern,
      orientation: seeds.initialSeedSnapshot.orientation,
      arrowStyle: seeds.initialSeedSnapshot.arrowStyle,
      nodeViewMode: seeds.hydrated.nodeViewMode,
    }),
  );
  const [nodes, setNodes, onNodesChange] = useNodesState<FlowchartNode>(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<FlowchartEdge>(initialEdges);

  const dragSwap = useFlowchartDragSwap({
    activeSnapshot,
    nodes,
    setNodes,
    canvasWrapperRef,
    commitSnapshot: (updater, meta) => {
      setTransitionMode('instant');
      history.commitSnapshot(updater, meta);
    },
    onBeforeProgrammaticMove: () => setTransitionMode('rearrange-stagger'),
  });

  const dialogs = useFlowchartWorkspaceDialogs({
    activeDraft,
    clearSwapMenu: dragSwap.clearSwapMenu,
    resetDragMenuState: dragSwap.resetDragMenuState,
    onFocusNode: handleFocusNode,
    onFitView: handleFitView,
    setTransitionMode,
    commitSnapshot: history.commitSnapshot,
    commitDraft: history.commitDraft,
  });

  const viewPreferences = useMemo(
    () => ({ nodeViewMode: viewModes.nodeViewMode, canvasChromeMode: viewModes.canvasChromeMode, minimapOpen: viewModes.minimapOpen }),
    [viewModes.canvasChromeMode, viewModes.minimapOpen, viewModes.nodeViewMode],
  );

  const io = useFlowchartWorkspaceIo({
    interviewId,
    baselineFingerprint: seeds.hydrated.baselineFingerprint,
    baselineSnapshot: seeds.initialBaselineSnapshot,
    activeSnapshot,
    nodes,
    edges,
    viewPreferences,
    onCommitDraftToForm,
    markHistorySaved: history.markSaved,
    onDirtyChange,
  });

  const targetLayout = useMemo(
    () =>
      buildFlowchartGraph(displayedSnapshot.draft, displayedSnapshot.positions, {
        animatedEdges: displayedSnapshot.animateEdges,
        edgePattern: displayedSnapshot.edgePattern,
        orientation: displayedSnapshot.orientation,
        arrowStyle: displayedSnapshot.arrowStyle,
        nodeViewMode: viewModes.nodeViewMode,
      }),
    [displayedSnapshot, viewModes.nodeViewMode],
  );

  const resolvedTargetPositions = useMemo(
    () => collectFlowchartNodePositions(targetLayout.nodes),
    [targetLayout.nodes],
  );

  const tweenedPositions = useFlowchartPositionTween({
    targetPositions: resolvedTargetPositions,
    rankById: targetLayout.rankById,
    transitionMode: effectiveTransitionMode,
    isManualDragging: dragSwap.isDraggingNode,
  });

  const questionOrderById = useMemo(
    () => new Map(activeDraft.questions.map((q, idx) => [q.id, idx + 1] as const)),
    [activeDraft.questions],
  );
  const preselectedQuestionIds = useMemo(
    () => nodes.filter((n) => n.type === 'question' && n.selected).map((n) => n.id),
    [nodes],
  );
  const contextMenuCtrl = useFlowchartContextMenu({
    canvasWrapperRef,
    activeStartId: activeDraft.startId,
    selectedQuestionIds: preselectedQuestionIds,
    questionOrderById,
    totalQuestionCount: activeDraft.questions.length,
    disabled: flowIt.isActive || Boolean(history.previewEntry),
    onBeforeOpen: dragSwap.clearSwapMenu,
    screenToFlowPosition: reactFlow.screenToFlowPosition,
  });
  const clearContextMenu = contextMenuCtrl.clearContextMenu;
  const dialogConnectionAttempt = dialogs.handleConnectionAttempt;
  const isLocked = flowIt.isActive || Boolean(history.previewEntry);
  const handleConnectionAttempt = useCallback(
    (connection: Connection) =>
      dialogConnectionAttempt(connection, { locked: isLocked, clearContextMenu }),
    [clearContextMenu, dialogConnectionAttempt, isLocked],
  );

  const edgeUx = useFlowchartEdgeInteractions({
    reactFlow,
    nodes,
    edges,
    orientation: displayedSnapshot.orientation,
    onConnectionAttempt: handleConnectionAttempt,
  });

  const previewDiff = useMemo(() => {
    if (!history.previewEntry) return null;
    return computeFlowchartSnapshotDiff(history.previewEntry.snapshot, history.snapshot);
  }, [history.previewEntry, history.snapshot]);

  const handleConnect = useCallback(
    (connection: Connection) => {
      edgeUx.markNativeHandled();
      handleConnectionAttempt(connection);
    },
    [edgeUx, handleConnectionAttempt],
  );

  const handleReconnect = useCallback(
    (_oldEdge: Edge, newConnection: Connection) => {
      edgeUx.markNativeHandled();
      handleConnectionAttempt(newConnection);
    },
    [edgeUx, handleConnectionAttempt],
  );

  const handleSpawnNodeAtViewportCenter = useCallback(() => {
    clearContextMenu();
    dialogs.spawnAndOpenNodeDrawer(
      resolveViewportCenterFlowPoint(canvasWrapperRef.current, reactFlow.screenToFlowPosition),
    );
  }, [canvasWrapperRef, clearContextMenu, dialogs, reactFlow]);

  const selectionPalette = useFlowchartSelectionAndPalette({
    nodes,
    edges,
    setNodes,
    setEdges,
    locked: flowIt.isActive || Boolean(history.previewEntry),
    clearContextMenu,
    onFocusNode: handleFocusNode,
    onSpawnAtViewportCenter: handleSpawnNodeAtViewportCenter,
    onSpawnAtPoint: dialogs.spawnAndOpenNodeDrawer,
    onMoveBoundaryNode: dialogs.handleMoveBoundaryNode,
    onBatchDeleteQuestions: dialogs.handleBatchDeleteQuestions,
    onBatchDetachEdges: dialogs.handleBatchDetachEdges,
  });

  const {
    closeOverlayPanels,
    handleEditQuestion,
    handleDeleteQuestion,
    handleOpenColorPicker,
  } = dialogs;
  const {
    isActive: isFlowActive,
    isPlaying: isFlowPlaying,
    isPaused: isFlowPaused,
    state: flowItState,
    startFlowIt,
    pauseFlowIt,
    resumeFlowIt,
    chooseBranch,
  } = flowIt;

  const search = useFlowchartSearch({
    draft: activeDraft,
    targetNodes: targetLayout.nodes,
    locked: flowIt.isActive || Boolean(history.previewEntry),
    clearMenus: () => {
      clearContextMenu();
      dragSwap.clearSwapMenu();
    },
    selectQuestionIds: selectionPalette.selectQuestionIds,
    onFocusNode: handleFocusNode,
  });
  const closeSearch = search.closeSearch;

  const implicitStartId = useMemo(
    () => resolveSelectedFlowStartId(activeDraft.questions, selectionPalette.selectedQuestionIds),
    [activeDraft.questions, selectionPalette.selectedQuestionIds],
  );

  const isPreviewing = Boolean(history.previewEntry);
  const runFlowItToggle = useCallback(
    (startId?: string) => {
      clearContextMenu();
      if (isFlowPlaying) {
        pauseFlowIt();
        return;
      }
      closeSearch();
      closeOverlayPanels();
      setBranchHoverEdgeId(null);
      if (isFlowPaused) {
        resumeFlowIt();
        return;
      }
      startFlowIt(startId);
    },
    [clearContextMenu, closeOverlayPanels, closeSearch, isFlowPaused, isFlowPlaying, pauseFlowIt, resumeFlowIt, startFlowIt],
  );
  const handleToggleFlowIt = useCallback(() => runFlowItToggle(implicitStartId), [implicitStartId, runFlowItToggle]);
  const handleToggleFlowItFromStart = useCallback(() => runFlowItToggle(undefined), [runFlowItToggle]);

  useFlowchartDecoratedGraphSync({
    nodes,
    edges,
    targetNodes: targetLayout.nodes,
    targetEdges: targetLayout.edges,
    tweenedPositions,
    pendingSelectedIdsRef: selectionPalette.pendingSelectedIdsRef,
    displayedDraft: displayedSnapshot.draft,
    branchHoverEdgeId,
    edgeHoverEdgeId: edgeUx.hoveredEdgeId,
    dropTargetId: dragSwap.dropTargetId,
    connectHoverNodeId: edgeUx.connectHoverNodeId,
    isPlaying: isFlowPlaying,
    isPaused: isFlowPaused,
    isPreviewing,
    orientation: displayedSnapshot.orientation,
    nodeViewMode: viewModes.nodeViewMode,
    animatedEdges: displayedSnapshot.animateEdges,
    edgePattern: displayedSnapshot.edgePattern,
    highlightWidth: displayedSnapshot.highlightWidth,
    flowItState,
    searchHighlightedNodeIds: search.highlightedNodeIds,
    sessionEditedNodeIds,
    previewDiff,
    onEditQuestion: handleEditQuestion,
    onDeleteQuestion: handleDeleteQuestion,
    onOpenColorPicker: handleOpenColorPicker,
    onToggleFlowIt: handleToggleFlowItFromStart,
    onCompleteFlowMedia: flowIt.completeMediaStep,
    onHoverBranch: setBranchHoverEdgeId,
    onChooseBranch: chooseBranch,
    onStartTargetPull: edgeUx.startEdgeTargetPull,
    setNodes,
    setEdges,
  });

  const applyHistoryTransition = useCallback(
    (action: () => void, mode: FlowchartPositionTransitionMode = 'undo-redo') => {
      if (mode !== 'preview') clearContextMenu();
      setTransitionMode(mode);
      action();
    },
    [clearContextMenu],
  );
  const handleUndo = useCallback(() => applyHistoryTransition(history.undo), [applyHistoryTransition, history]);
  const handleRedo = useCallback(() => applyHistoryTransition(history.redo), [applyHistoryTransition, history]);
  const handlePreviewHistory = useCallback(
    (index: number | null) => applyHistoryTransition(() => history.setPreviewIndex(index), 'preview'),
    [applyHistoryTransition, history],
  );
  const handleCommitHistoryJump = useCallback(
    (index: number) => applyHistoryTransition(() => history.jumpToIndex(index)),
    [applyHistoryTransition, history],
  );

  const styleActions = useFlowchartStyleActions({
    activeSnapshot,
    nodeViewMode: viewModes.nodeViewMode,
    commitDraft: history.commitDraft,
    commitSnapshot: history.commitSnapshot,
    resetDragMenuState: dragSwap.resetDragMenuState,
    clearContextMenu,
    setTransitionMode,
    onFitView: handleFitView,
  });

  const flowItNodeLabel = useMemo(
    () => resolveFlowItNodeLabel(activeDraft, flowIt.state.currentNodeId),
    [activeDraft, flowIt.state.currentNodeId],
  );
  const activeFlowQuestion = useMemo(
    () => activeDraft.questions.find((q) => q.id === flowIt.state.currentNodeId) ?? null,
    [activeDraft.questions, flowIt.state.currentNodeId],
  );

  const editorApi = useFlowchartEditorHotkeys({
    reactFlow, activeSnapshot, nodes, edges, history, viewModes, clearContextMenu, setTransitionMode,
    selectedQuestionIds: selectionPalette.selectedQuestionIds,
    selectedNodeIds: selectionPalette.selectedNodeIds,
    selectedEdgeIds: selectionPalette.selectedEdgeIds,
    setInteractionMode: selectionPalette.setInteractionMode,
    selectAllElements: selectionPalette.handleSelectAllElements,
    clearSelection: selectionPalette.handleClearSelection,
    selectQuestionIds: selectionPalette.selectQuestionIds,
    handleBatchDeleteQuestions: dialogs.handleBatchDeleteQuestions,
    handleBatchDetachEdges: dialogs.handleBatchDetachEdges,
    onSaveToForm: io.handleSaveToForm,
    onToggleSearch: search.toggleSearch,
    interactionsLocked: isFlowActive || isPreviewing,
    suspendCanvasHotkeys: dialogs.suspendShortcuts || Boolean(contextMenuCtrl.contextMenu) || Boolean(dragSwap.swapMenu) || search.open,
    hasOpenFloatingDrawer: Boolean(dialogs.guideOpen || dialogs.colorQuestion || dialogs.edgeColorsOpen || search.open),
  });

  return {
    activeDraft, activeSnapshot, history, unsavedChangeCount, unsavedChangesReport, sessionEditedNodeIds,
    previewDiff, flowIt, search, flowItNodeLabel, activeFlowQuestion, viewModes, editorApi,
    exportingPng: io.exportingPng, handleSaveToForm: io.handleSaveToForm, handleDiscardChanges: io.handleDiscardChanges,
    handleDownloadSvg: io.handleDownloadSvg, handleDownloadPng: io.handleDownloadPng, handleDownloadPuml: io.handleDownloadPuml,
    ...dialogs,
    swapMenu: dragSwap.swapMenu, clearSwapMenu: dragSwap.clearSwapMenu, confirmSwapOrder: dragSwap.confirmSwapOrder,
    contextMenu: contextMenuCtrl.contextMenu, clearContextMenu,
    decoratedNodes: nodes, decoratedEdges: edges, onNodesChange, onEdgesChange, edgeUx,
    ...selectionPalette,
    handleUndo, handleRedo, handlePreviewHistory, handleCommitHistoryJump,
    handleConnect, handleReconnect, handleSpawnNodeAtViewportCenter, handleFitView,
    handleEdgeContextMenu: contextMenuCtrl.handleEdgeContextMenu,
    handleNodeContextMenu: contextMenuCtrl.handleNodeContextMenu,
    handleSelectionContextMenu: contextMenuCtrl.handleSelectionContextMenu,
    handlePaneContextMenu: contextMenuCtrl.handlePaneContextMenu,
    handleNodeDragStart: dragSwap.handleNodeDragStart,
    handleNodeDrag: dragSwap.handleNodeDrag,
    handleNodeDragStop: dragSwap.handleNodeDragStop,
    swapQuestionNodesById: dragSwap.swapQuestionNodesById,
    handleToggleFlowIt,
    handleToggleFlowItFromStart,
    screenToFlowPosition: reactFlow.screenToFlowPosition,
    ...styleActions,
  };
}
