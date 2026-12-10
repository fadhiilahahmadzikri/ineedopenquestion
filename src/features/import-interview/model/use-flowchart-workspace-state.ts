'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import {
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
  type Edge,
} from '@xyflow/react';
import { toast } from 'sonner';
import type {
  FlowchartArrowStyle,
  FlowchartEdgeColorKey,
  FlowchartOrientation,
} from '@/entities/interview';
import type { InterviewBuilderDraft } from './builder';
import { computeBranchPathIsolation, computeFlowchartSnapshotDiff } from './flowchart-diff';
import { computeRearrangedSnapshot } from './flowchart-workspace-actions';
import {
  applyFlowchartEdgeColor,
  applyQuestionNodeColor,
  decorateFlowchartEdges,
  decorateFlowchartNodes,
  focusFlowchartNodeInViewport,
  resetAllFlowchartEdgeColors,
  resolveFlowItNodeLabel,
} from './flowchart-workspace-decorations';
import { buildFlowchartGraph, type FlowchartEdge, type FlowchartNode } from './interview-flowchart';
import { validateFlowchartConnection } from './interview-flowchart-mutations';
import { useFlowchartDragSwap } from './use-flowchart-drag-swap';
import { useFlowchartEdgeInteractions } from './use-flowchart-edge-interactions';
import { useFlowchartFlowIt } from './use-flowchart-flow-it';
import { useFlowchartHistory } from './use-flowchart-history';
import {
  useFlowchartPositionTween,
  type FlowchartPositionTransitionMode,
} from './use-flowchart-position-tween';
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
 * Flow It simulation, branch path isolation, and Git-style history diff previewing.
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

  const [animatedEdges, setAnimatedEdges] = useState(() => seeds.hydrated.animatedEdges);
  const [transitionMode, setTransitionMode] =
    useState<FlowchartPositionTransitionMode>('instant');
  const [branchHoverEdgeId, setBranchHoverEdgeId] = useState<string | null>(null);
  const suspendShortcutsRef = useRef(false);
  const checkShortcutsSuspended = useCallback(() => suspendShortcutsRef.current, []);
  const handleKeyboardHistoryTransition = useCallback(() => {
    setTransitionMode('undo-redo');
  }, []);

  const history = useFlowchartHistory({
    initialDraft: seeds.hydrated.draft,
    initialSnapshot: seeds.initialSeedSnapshot,
    baselineSnapshot: seeds.initialBaselineSnapshot,
    restoredDirtyOnInit: seeds.restoredDirtyOnInit,
    enabled: true,
    suspendShortcuts: checkShortcutsSuspended,
    onKeyboardHistoryAction: handleKeyboardHistoryTransition,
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
      void reactFlow.fitView({ padding: 0.18, duration });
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
      animatedEdges: seeds.hydrated.animatedEdges,
      orientation: seeds.initialSeedSnapshot.orientation,
      arrowStyle: seeds.initialSeedSnapshot.arrowStyle,
    }),
  );
  const [nodes, setNodes, onNodesChange] = useNodesState<FlowchartNode>(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<FlowchartEdge>(initialEdges);

  const dragSwap = useFlowchartDragSwap({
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

  useEffect(() => {
    suspendShortcutsRef.current = dialogs.suspendShortcuts;
  }, [dialogs.suspendShortcuts]);

  const io = useFlowchartWorkspaceIo({
    interviewId,
    baselineFingerprint: seeds.hydrated.baselineFingerprint,
    activeSnapshot,
    animatedEdges,
    nodes,
    edges,
    onCommitDraftToForm,
    markHistorySaved: history.markSaved,
    onDirtyChange,
  });

  const targetLayout = useMemo(
    () =>
      buildFlowchartGraph(displayedSnapshot.draft, displayedSnapshot.positions, {
        animatedEdges,
        orientation: displayedSnapshot.orientation,
        arrowStyle: displayedSnapshot.arrowStyle,
      }),
    [animatedEdges, displayedSnapshot],
  );

  const resolvedTargetPositions = useMemo(() => {
    const out: Record<string, { x: number; y: number }> = {};
    for (const n of targetLayout.nodes) {
      out[n.id] = n.position;
    }
    return out;
  }, [targetLayout.nodes]);

  const tweenedPositions = useFlowchartPositionTween({
    targetPositions: resolvedTargetPositions,
    rankById: targetLayout.rankById,
    transitionMode: effectiveTransitionMode,
    isManualDragging: dragSwap.isDraggingNode,
  });

  useEffect(() => {
    const syncedNodes = targetLayout.nodes.map((node) => ({
      ...node,
      position: tweenedPositions[node.id] ?? node.position,
    }));
    setNodes(syncedNodes);
    setEdges(targetLayout.edges);
  }, [setEdges, setNodes, targetLayout.edges, targetLayout.nodes, tweenedPositions]);

  const setPendingEdge = dialogs.setPendingEdgeConfirm;
  const clearSwapOnConnect = dragSwap.clearSwapMenu;
  const handleConnectionAttempt = useCallback(
    (connection: Connection) => {
      if (flowIt.isPlaying || history.previewEntry) return;
      const check = validateFlowchartConnection(activeDraft, connection);
      if (!check.ok) {
        toast.error(check.reason);
        return;
      }
      clearSwapOnConnect();
      setPendingEdge({ change: check.change, description: check.description });
    },
    [activeDraft, clearSwapOnConnect, flowIt.isPlaying, history.previewEntry, setPendingEdge],
  );

  const edgeUx = useFlowchartEdgeInteractions({
    reactFlow,
    nodes,
    edges,
    orientation: displayedSnapshot.orientation,
    onConnectionAttempt: handleConnectionAttempt,
  });

  const activeHoveredEdgeId = branchHoverEdgeId ?? edgeUx.hoveredEdgeId;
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

  const handleUndo = useCallback(() => {
    setTransitionMode('undo-redo');
    history.undo();
  }, [history]);

  const handleRedo = useCallback(() => {
    setTransitionMode('undo-redo');
    history.redo();
  }, [history]);

  const handlePreviewHistory = useCallback(
    (index: number | null) => {
      setTransitionMode('preview');
      history.setPreviewIndex(index);
    },
    [history],
  );

  const handleCommitHistoryJump = useCallback(
    (index: number) => {
      setTransitionMode('undo-redo');
      history.jumpToIndex(index);
    },
    [history],
  );

  const handleChangeNodeColor = useCallback(
    (questionId: string, hex: string | undefined) => {
      history.commitDraft(
        (curr) => applyQuestionNodeColor(curr, questionId, hex),
        { actionLabel: 'Ubah warna node', kind: 'style' },
      );
    },
    [history],
  );

  const handleChangeEdgeColor = useCallback(
    (key: FlowchartEdgeColorKey, hex: string | undefined) => {
      history.commitDraft(
        (curr) => applyFlowchartEdgeColor(curr, key, hex),
        { actionLabel: 'Ubah warna panah', kind: 'style' },
      );
    },
    [history],
  );

  const handleResetAllEdgeColors = useCallback(() => {
    history.commitDraft(
      (curr) => resetAllFlowchartEdgeColors(curr),
      { actionLabel: 'Reset semua warna panah', kind: 'style' },
    );
  }, [history]);

  const closeOverlays = dialogs.closeOverlayPanels;
  const handleToggleFlowIt = useCallback(() => {
    if (flowIt.isPlaying) {
      flowIt.stopFlowIt();
      return;
    }
    closeOverlays();
    setBranchHoverEdgeId(null);
    flowIt.startFlowIt();
  }, [closeOverlays, flowIt]);

  const handleAutoLayout = useCallback(() => {
    dragSwap.resetDragMenuState();
    setTransitionMode('rearrange-stagger');
    history.commitSnapshot(
      (curr) => computeRearrangedSnapshot(curr),
      { actionLabel: 'Rapikan layout diagram', kind: 'layout' },
    );
    requestAnimationFrame(() => handleFitView(320));
  }, [dragSwap, handleFitView, history]);

  const handleChangeOrientation = useCallback(
    (nextOrientation: FlowchartOrientation) => {
      if (nextOrientation === activeSnapshot.orientation) return;
      dragSwap.resetDragMenuState();
      setTransitionMode('rearrange-stagger');
      history.commitSnapshot(
        (curr) => computeRearrangedSnapshot(curr, nextOrientation),
        {
          actionLabel:
            nextOrientation === 'vertical'
              ? 'Ubah orientasi Vertikal'
              : 'Ubah orientasi Horizontal',
          kind: 'layout',
        },
      );
      requestAnimationFrame(() => handleFitView(320));
    },
    [activeSnapshot.orientation, dragSwap, handleFitView, history],
  );

  const handleChangeArrowStyle = useCallback(
    (nextStyle: FlowchartArrowStyle) => {
      if (nextStyle === activeSnapshot.arrowStyle) return;
      history.commitSnapshot(
        (curr) => ({ ...curr, arrowStyle: nextStyle }),
        { actionLabel: `Gaya panah: ${nextStyle}`, kind: 'style' },
      );
    },
    [activeSnapshot.arrowStyle, history],
  );

  const decoratedNodes = useMemo(
    () =>
      decorateFlowchartNodes(nodes, {
        dropTargetId: dragSwap.dropTargetId,
        connectHoverNodeId: edgeUx.connectHoverNodeId,
        isPlaying: flowIt.isPlaying,
        isPreviewing: Boolean(history.previewEntry),
        orientation: displayedSnapshot.orientation,
        flowItState: flowIt.state,
        isolatedNodeIds: branchIsolation?.activeNodeIds ?? null,
        previewDiff,
        onEditQuestion: dialogs.handleEditQuestion,
        onDeleteQuestion: dialogs.handleDeleteQuestion,
        onOpenColorPicker: dialogs.handleOpenColorPicker,
        onToggleFlowIt: handleToggleFlowIt,
      }),
    [
      branchIsolation?.activeNodeIds,
      dialogs.handleDeleteQuestion,
      dialogs.handleEditQuestion,
      dialogs.handleOpenColorPicker,
      displayedSnapshot.orientation,
      dragSwap.dropTargetId,
      edgeUx.connectHoverNodeId,
      flowIt.isPlaying,
      flowIt.state,
      handleToggleFlowIt,
      history.previewEntry,
      nodes,
      previewDiff,
    ],
  );

  const decoratedEdges = useMemo(
    () =>
      decorateFlowchartEdges(edges, {
        animatedEdges,
        hoveredEdgeId: activeHoveredEdgeId,
        isPlaying: flowIt.isPlaying,
        isPreviewing: Boolean(history.previewEntry),
        flowItState: flowIt.state,
        isolatedEdgeIds: branchIsolation?.activeEdgeIds ?? null,
        previewDiff,
        onHoverBranch: setBranchHoverEdgeId,
        onChooseBranch: flowIt.chooseBranch,
        onStartTargetPull: edgeUx.startEdgeTargetPull,
      }),
    [
      activeHoveredEdgeId,
      animatedEdges,
      branchIsolation?.activeEdgeIds,
      edgeUx.startEdgeTargetPull,
      edges,
      flowIt.chooseBranch,
      flowIt.isPlaying,
      flowIt.state,
      history.previewEntry,
      previewDiff,
    ],
  );

  const flowItNodeLabel = useMemo(
    () => resolveFlowItNodeLabel(activeDraft, flowIt.state.currentNodeId),
    [activeDraft, flowIt.state.currentNodeId],
  );

  return {
    activeDraft,
    activeSnapshot,
    history,
    previewDiff,
    flowIt,
    flowItNodeLabel,
    animatedEdges,
    toggleAnimatedEdges: () => setAnimatedEdges((prev) => !prev),
    exportingPng: io.exportingPng,
    handleSaveToForm: io.handleSaveToForm,
    handleDownloadSvg: io.handleDownloadSvg,
    handleDownloadPng: io.handleDownloadPng,
    ...dialogs,
    swapMenu: dragSwap.swapMenu,
    clearSwapMenu: dragSwap.clearSwapMenu,
    confirmSwapOrder: dragSwap.confirmSwapOrder,
    decoratedNodes,
    decoratedEdges,
    onNodesChange,
    onEdgesChange,
    edgeUx,
    handleUndo,
    handleRedo,
    handlePreviewHistory,
    handleCommitHistoryJump,
    handleConnect,
    handleReconnect,
    handleNodeDragStart: dragSwap.handleNodeDragStart,
    handleNodeDrag: dragSwap.handleNodeDrag,
    handleNodeDragStop: dragSwap.handleNodeDragStop,
    handleAutoLayout,
    handleChangeOrientation,
    handleChangeArrowStyle,
    handleChangeNodeColor,
    handleChangeEdgeColor,
    handleResetAllEdgeColors,
  };
}
