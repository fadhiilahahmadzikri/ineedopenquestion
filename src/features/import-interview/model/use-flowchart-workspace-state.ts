'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type RefObject,
} from 'react';
import {
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
  type Edge,
} from '@xyflow/react';
import type { InterviewBuilderDraft } from './builder';
import { computeBranchPathIsolation, computeFlowchartSnapshotDiff } from './flowchart-diff';
import {
  collectFlowchartNodePositions,
  focusFlowchartNodeInViewport,
  resolveFlowchartViewportMotionMs,
  resolveFlowItNodeLabel,
  resolveViewportCenterFlowPoint,
} from './flowchart-workspace-decorations';
import { useFlowchartGraphSync } from './use-flowchart-graph-sync';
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
import { useFlowchartFlowIt } from './use-flowchart-flow-it';
import { useFlowchartHistory } from './use-flowchart-history';
import {
  useFlowchartPositionTween,
  type FlowchartPositionTransitionMode,
} from './use-flowchart-position-tween';
import { useFlowchartStyleActions } from './use-flowchart-style-actions';
import { useFlowchartViewModes } from './use-flowchart-view-modes';
import { useFlowchartWorkspaceDialogs } from './use-flowchart-workspace-dialogs';
import {
  resolveInitialWorkspaceSeeds,
  useFlowchartWorkspaceIo,
} from './use-flowchart-workspace-io';

interface UseFlowchartWorkspaceStateOptions {
  interviewId?: string;
  initialDraft: InterviewBuilderDraft;
  canvasWrapperRef: RefObject<HTMLDivElement | null>;
  onCommitDraftToForm: (nextDraft: InterviewBuilderDraft) => void;
  onDirtyChange: (isDirty: boolean) => void;
}

/**
 * Orchestrates ReactFlow canvas rendering, snapshot Undo/Redo, interpolated position tweening,
 * Flow It audio lifecycle + isolated FFT spectrum, branch path isolation, Git-style diff preview,
 * and unified right-click node/edge context menus.
 */
export function useFlowchartWorkspaceState({
  interviewId,
  initialDraft,
  canvasWrapperRef,
  onCommitDraftToForm,
  onDirtyChange,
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

  useEffect(() => {
    onDirtyChange(history.isDirty || seeds.restoredDirtyOnInit);
  }, [history.isDirty, onDirtyChange, seeds.restoredDirtyOnInit]);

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
    () => ({
      nodeViewMode: viewModes.nodeViewMode,
      canvasChromeMode: viewModes.canvasChromeMode,
      minimapOpen: viewModes.minimapOpen,
    }),
    [viewModes.canvasChromeMode, viewModes.minimapOpen, viewModes.nodeViewMode],
  );

  const io = useFlowchartWorkspaceIo({
    interviewId,
    baselineFingerprint: seeds.hydrated.baselineFingerprint,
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
    disabled: flowIt.isPlaying || Boolean(history.previewEntry),
    onBeforeOpen: dragSwap.clearSwapMenu,
    screenToFlowPosition: reactFlow.screenToFlowPosition,
  });
  const clearContextMenu = contextMenuCtrl.clearContextMenu;
  const dialogConnectionAttempt = dialogs.handleConnectionAttempt;
  const isLocked = flowIt.isPlaying || Boolean(history.previewEntry);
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

  const singleSelectedEdgeId = useMemo(() => {
    if (nodes.some((n) => n.selected)) return null;
    const selectedEdges = edges.filter((e) => e.selected);
    return selectedEdges.length === 1 ? (selectedEdges[0]?.id ?? null) : null;
  }, [edges, nodes]);

  const activeHoveredEdgeId = branchHoverEdgeId ?? edgeUx.hoveredEdgeId ?? singleSelectedEdgeId;
  const branchIsolation = useMemo(() => {
    if (!activeHoveredEdgeId || flowIt.isPlaying || history.previewEntry) return null;
    const hoveredEdge = edges.find((e) => e.id === activeHoveredEdgeId);
    if (!hoveredEdge) return null;
    return computeBranchPathIsolation(displayedSnapshot.draft, {
      source: hoveredEdge.source,
      sourceHandle: hoveredEdge.sourceHandle,
      target: hoveredEdge.target,
    });
  }, [activeHoveredEdgeId, displayedSnapshot.draft, edges, flowIt.isPlaying, history.previewEntry]);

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
    locked: flowIt.isPlaying || Boolean(history.previewEntry),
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
    isPlaying: isFlowPlaying,
    state: flowItState,
    startFlowIt,
    stopFlowIt,
    chooseBranch,
  } = flowIt;

  const isPreviewing = Boolean(history.previewEntry);
  const handleToggleFlowIt = useCallback(() => {
    clearContextMenu();
    if (isFlowPlaying) {
      stopFlowIt();
      return;
    }
    closeOverlayPanels();
    setBranchHoverEdgeId(null);
    startFlowIt();
  }, [clearContextMenu, closeOverlayPanels, isFlowPlaying, startFlowIt, stopFlowIt]);

  const nodeDecorationOptions = useMemo(
    () => ({
      dropTargetId: dragSwap.dropTargetId,
      connectHoverNodeId: edgeUx.connectHoverNodeId,
      isPlaying: isFlowPlaying,
      isPreviewing,
      orientation: displayedSnapshot.orientation,
      nodeViewMode: viewModes.nodeViewMode,
      highlightWidth: displayedSnapshot.highlightWidth,
      flowItState,
      isolatedNodeIds: branchIsolation?.activeNodeIds ?? null,
      previewDiff,
      onEditQuestion: handleEditQuestion,
      onDeleteQuestion: handleDeleteQuestion,
      onOpenColorPicker: handleOpenColorPicker,
      onToggleFlowIt: handleToggleFlowIt,
    }),
    [branchIsolation?.activeNodeIds, displayedSnapshot.highlightWidth, displayedSnapshot.orientation, dragSwap.dropTargetId, edgeUx.connectHoverNodeId, flowItState, handleDeleteQuestion, handleEditQuestion, handleOpenColorPicker, handleToggleFlowIt, isFlowPlaying, isPreviewing, previewDiff, viewModes.nodeViewMode],
  );

  const edgeDecorationOptions = useMemo(
    () => ({
      animatedEdges: displayedSnapshot.animateEdges,
      edgePattern: displayedSnapshot.edgePattern,
      highlightWidth: displayedSnapshot.highlightWidth,
      hoveredEdgeId: activeHoveredEdgeId,
      isPlaying: isFlowPlaying,
      isPreviewing,
      flowItState,
      isolatedEdgeIds: branchIsolation?.activeEdgeIds ?? null,
      previewDiff,
      onHoverBranch: setBranchHoverEdgeId,
      onChooseBranch: chooseBranch,
      onStartTargetPull: edgeUx.startEdgeTargetPull,
    }),
    [activeHoveredEdgeId, branchIsolation?.activeEdgeIds, chooseBranch, displayedSnapshot.animateEdges, displayedSnapshot.edgePattern, displayedSnapshot.highlightWidth, edgeUx.startEdgeTargetPull, flowItState, isFlowPlaying, isPreviewing, previewDiff],
  );

  useFlowchartGraphSync({
    targetNodes: targetLayout.nodes,
    targetEdges: targetLayout.edges,
    tweenedPositions,
    pendingSelectedIdsRef: selectionPalette.pendingSelectedIdsRef,
    nodeDecorationOptions,
    edgeDecorationOptions,
    setNodes,
    setEdges,
  });

  const handleUndo = useCallback(() => {
    clearContextMenu();
    setTransitionMode('undo-redo');
    history.undo();
  }, [clearContextMenu, history]);

  const handleRedo = useCallback(() => {
    clearContextMenu();
    setTransitionMode('undo-redo');
    history.redo();
  }, [clearContextMenu, history]);

  const handlePreviewHistory = useCallback(
    (index: number | null) => {
      setTransitionMode('preview');
      history.setPreviewIndex(index);
    },
    [history],
  );

  const handleCommitHistoryJump = useCallback(
    (index: number) => {
      clearContextMenu();
      setTransitionMode('undo-redo');
      history.jumpToIndex(index);
    },
    [clearContextMenu, history],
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
    reactFlow,
    activeSnapshot,
    nodes,
    edges,
    selectedQuestionIds: selectionPalette.selectedQuestionIds,
    selectedNodeIds: selectionPalette.selectedNodeIds,
    selectedEdgeIds: selectionPalette.selectedEdgeIds,
    setInteractionMode: selectionPalette.setInteractionMode,
    selectAllElements: selectionPalette.handleSelectAllElements,
    clearSelection: selectionPalette.handleClearSelection,
    selectQuestionIds: selectionPalette.selectQuestionIds,
    handleBatchDeleteQuestions: dialogs.handleBatchDeleteQuestions,
    handleBatchDetachEdges: dialogs.handleBatchDetachEdges,
    history,
    viewModes,
    onSaveToForm: io.handleSaveToForm,
    clearContextMenu,
    setTransitionMode,
    interactionsLocked: flowIt.isPlaying || isPreviewing,
    suspendCanvasHotkeys:
      dialogs.suspendShortcuts || Boolean(contextMenuCtrl.contextMenu) || Boolean(dragSwap.swapMenu),
    hasOpenFloatingDrawer: Boolean(dialogs.guideOpen || dialogs.colorQuestion || dialogs.edgeColorsOpen),
  });

  return {
    activeDraft,
    activeSnapshot,
    history,
    previewDiff,
    flowIt,
    flowItNodeLabel,
    activeFlowQuestion,
    exportingPng: io.exportingPng,
    handleSaveToForm: io.handleSaveToForm,
    handleDownloadSvg: io.handleDownloadSvg,
    handleDownloadPng: io.handleDownloadPng,
    ...dialogs,
    viewModes,
    editorApi,
    swapMenu: dragSwap.swapMenu,
    clearSwapMenu: dragSwap.clearSwapMenu,
    confirmSwapOrder: dragSwap.confirmSwapOrder,
    contextMenu: contextMenuCtrl.contextMenu,
    clearContextMenu,
    decoratedNodes: nodes,
    decoratedEdges: edges,
    onNodesChange,
    onEdgesChange,
    edgeUx,
    ...selectionPalette,
    handleUndo,
    handleRedo,
    handlePreviewHistory,
    handleCommitHistoryJump,
    handleConnect,
    handleReconnect,
    handleSpawnNodeAtViewportCenter,
    handleFitView,
    handleEdgeContextMenu: contextMenuCtrl.handleEdgeContextMenu,
    handleNodeContextMenu: contextMenuCtrl.handleNodeContextMenu,
    handleSelectionContextMenu: contextMenuCtrl.handleSelectionContextMenu,
    handlePaneContextMenu: contextMenuCtrl.handlePaneContextMenu,
    handleNodeDragStart: dragSwap.handleNodeDragStart,
    handleNodeDrag: dragSwap.handleNodeDrag,
    handleNodeDragStop: dragSwap.handleNodeDragStop,
    swapQuestionNodesById: dragSwap.swapQuestionNodesById,
    handleToggleFlowIt,
    screenToFlowPosition: reactFlow.screenToFlowPosition,
    ...styleActions,
  };
}
