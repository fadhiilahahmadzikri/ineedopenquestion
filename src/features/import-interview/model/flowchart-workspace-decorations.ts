import type { FlowchartEdgePattern, FlowchartOrientation } from '@/entities/interview';
import type { FlowchartNodeViewMode } from '@/shared/hotkeys';
import type { FlowchartDiffResult } from './flowchart-diff';
import {
  applyFlowchartEdgeColor,
  applyQuestionNodeColor,
  collectFlowchartNodePositions,
  findQuestionEntryById,
  focusFlowchartNodeInViewport,
  mergeFlowchartEdgesState,
  mergeFlowchartNodesState,
  resetAllFlowchartEdgeColors,
  resolveFlowchartViewportMotionMs,
  resolveFlowItNodeLabel,
  resolveSwapPopoverPosition,
  resolveViewportCenterFlowPoint,
  type SwapMenuState,
} from './flowchart-graph-helpers';
import type { FlowchartEdge, FlowchartNode } from './interview-flowchart';
import { makeFlowEdgeKey, type FlowItState } from './use-flowchart-flow-it';

export {
  applyFlowchartEdgeColor,
  applyQuestionNodeColor,
  collectFlowchartNodePositions,
  findQuestionEntryById,
  focusFlowchartNodeInViewport,
  mergeFlowchartEdgesState,
  mergeFlowchartNodesState,
  resetAllFlowchartEdgeColors,
  resolveFlowchartViewportMotionMs,
  resolveFlowItNodeLabel,
  resolveSwapPopoverPosition,
  resolveViewportCenterFlowPoint,
  type SwapMenuState,
};

export function decorateFlowchartNodes(
  nodes: readonly FlowchartNode[],
  options: {
    dropTargetId: string | null;
    connectHoverNodeId: string | null;
    isPlaying: boolean;
    isPaused?: boolean;
    isPreviewing: boolean;
    orientation: FlowchartOrientation;
    nodeViewMode?: FlowchartNodeViewMode;
    highlightWidth: number;
    flowItState: FlowItState;
    isolatedNodeIds: ReadonlySet<string> | null;
    sessionEditedNodeIds?: ReadonlySet<string>;
    previewDiff: FlowchartDiffResult | null;
    onEditQuestion: (questionId: string) => void;
    onDeleteQuestion: (questionId: string) => void;
    onOpenColorPicker: (questionId: string) => void;
    onToggleFlowIt: () => void;
    onCompleteFlowMedia?: (questionId: string) => void;
  },
): FlowchartNode[] {
  const {
    dropTargetId,
    connectHoverNodeId,
    isPlaying,
    isPaused = false,
    isPreviewing,
    highlightWidth,
    flowItState,
    isolatedNodeIds,
    sessionEditedNodeIds,
    previewDiff,
    nodeViewMode,
    onEditQuestion,
    onDeleteQuestion,
    onOpenColorPicker,
    onToggleFlowIt,
    onCompleteFlowMedia,
  } = options;

  const isFlowSessionActive = isPlaying || isPaused;
  let anyNodeChanged = false;
  const nextNodes = nodes.map((node) => {
    const isConnectTarget = connectHoverNodeId === node.id;
    const isFlowActive = flowItState.currentNodeId === node.id;
    const isFlowVisited =
      isFlowSessionActive &&
      !isFlowActive &&
      flowItState.visitedNodeIds.has(node.id);
    const isFlowDimmed =
      isFlowSessionActive &&
      !flowItState.visitedNodeIds.has(node.id);
    const isBranchDimmed = Boolean(isolatedNodeIds && !isolatedNodeIds.has(node.id));
    const isBranchHighlighted = Boolean(isolatedNodeIds && isolatedNodeIds.has(node.id));
    const isDiffHighlighted = Boolean(previewDiff?.highlightedNodeIds.has(node.id));

    let diffBadge: string | undefined;
    if (previewDiff) {
      if (previewDiff.removedNodeIds.has(node.id)) {
        diffBadge = 'Akan dihapus';
      } else if (previewDiff.modifiedQuestionIds.has(node.id)) {
        diffBadge = 'Diubah';
      } else if (previewDiff.movedNodeIds.has(node.id)) {
        diffBadge = 'Bergeser';
      } else if (isDiffHighlighted) {
        diffBadge = 'Terdampak';
      }
    }

    const nextNodeViewMode = nodeViewMode ?? node.data.nodeViewMode;
    if (node.type === 'boundary') {
      const isStart = node.data.kind === 'start';
      const nextDraggable = !isFlowSessionActive && !isPreviewing;
      const nextIsFlowPlaying = isStart ? isPlaying : false;
      const nextIsFlowPaused = isStart ? isPaused : false;
      const nextIsFlowDimmed = isFlowDimmed;
      const nextToggle = isStart && !isPreviewing ? onToggleFlowIt : undefined;
      if (
        node.draggable === nextDraggable &&
        node.data.isConnectTarget === isConnectTarget &&
        node.data.isFlowPlaying === nextIsFlowPlaying &&
        node.data.isFlowPaused === nextIsFlowPaused &&
        node.data.isFlowActive === isFlowActive &&
        node.data.isFlowVisited === isFlowVisited &&
        node.data.isFlowDimmed === nextIsFlowDimmed &&
        node.data.isBranchDimmed === isBranchDimmed &&
        node.data.isBranchHighlighted === isBranchHighlighted &&
        node.data.highlightWidth === highlightWidth &&
        node.data.isDiffHighlighted === isDiffHighlighted &&
        node.data.nodeViewMode === nextNodeViewMode &&
        node.data.onToggleFlowIt === nextToggle
      ) {
        return node;
      }
      anyNodeChanged = true;
      return {
        ...node,
        draggable: nextDraggable,
        data: {
          ...node.data,
          isConnectTarget,
          isFlowPlaying: nextIsFlowPlaying,
          isFlowPaused: nextIsFlowPaused,
          isFlowActive,
          isFlowVisited,
          isFlowDimmed: nextIsFlowDimmed,
          isBranchDimmed,
          isBranchHighlighted,
          highlightWidth,
          isDiffHighlighted,
          nodeViewMode: nextNodeViewMode,
          onToggleFlowIt: nextToggle,
        },
      };
    }

    const actionsLocked = isFlowSessionActive || isPreviewing;
    const editLocked = isPlaying || isPreviewing;
    const nextDraggable = !actionsLocked;
    const nextDropTarget = dropTargetId === node.id;
    const nextLoadingAudio =
      isFlowActive &&
      (flowItState.phase === 'loading_audio' ||
        flowItState.phase === 'loading_post_media_audio');
    const nextPlayingAudio =
      isFlowActive &&
      (flowItState.phase === 'playing_audio' ||
        flowItState.phase === 'playing_post_media_audio');
    const nextPlayingMedia =
      isFlowActive &&
      (flowItState.phase === 'playing_media' ||
        (isPaused && flowItState.pausedFromPhase === 'playing_media'));
    const nextCompleteFlowMedia =
      nextPlayingMedia && !isPaused ? onCompleteFlowMedia : undefined;
    const nextSessionEdited = Boolean(sessionEditedNodeIds?.has(node.id));
    const nextEdit = editLocked ? undefined : onEditQuestion;
    const nextDelete = actionsLocked ? undefined : onDeleteQuestion;
    const nextColor = actionsLocked ? undefined : onOpenColorPicker;
    if (
      node.draggable === nextDraggable &&
      node.data.nodeViewMode === nextNodeViewMode &&
      node.data.isDropTarget === nextDropTarget &&
      node.data.isConnectTarget === isConnectTarget &&
      node.data.isFlowActive === isFlowActive &&
      node.data.isFlowVisited === isFlowVisited &&
      node.data.isFlowLoadingAudio === nextLoadingAudio &&
      node.data.isFlowPlayingAudio === nextPlayingAudio &&
      node.data.isFlowPlayingMedia === nextPlayingMedia &&
      node.data.onCompleteFlowMedia === nextCompleteFlowMedia &&
      node.data.isSessionEdited === nextSessionEdited &&
      node.data.isFlowDimmed === isFlowDimmed &&
      node.data.isBranchDimmed === isBranchDimmed &&
      node.data.isBranchHighlighted === isBranchHighlighted &&
      node.data.highlightWidth === highlightWidth &&
      node.data.diffBadge === diffBadge &&
      node.data.isDiffHighlighted === isDiffHighlighted &&
      node.data.onEditQuestion === nextEdit &&
      node.data.onDeleteQuestion === nextDelete &&
      node.data.onOpenColorPicker === nextColor
    ) {
      return node;
    }
    anyNodeChanged = true;
    return {
      ...node,
      draggable: nextDraggable,
      data: {
        ...node.data,
        nodeViewMode: nextNodeViewMode,
        isDropTarget: nextDropTarget,
        isConnectTarget,
        isFlowActive,
        isFlowVisited,
        isFlowLoadingAudio: nextLoadingAudio,
        isFlowPlayingAudio: nextPlayingAudio,
        isFlowPlayingMedia: nextPlayingMedia,
        onCompleteFlowMedia: nextCompleteFlowMedia,
        isSessionEdited: nextSessionEdited,
        isFlowDimmed,
        isBranchDimmed,
        isBranchHighlighted,
        highlightWidth,
        diffBadge,
        isDiffHighlighted,
        onEditQuestion: nextEdit,
        onDeleteQuestion: nextDelete,
        onOpenColorPicker: nextColor,
      },
    };
  });
  return anyNodeChanged ? nextNodes : (nodes as FlowchartNode[]);
}

export function decorateFlowchartEdges(
  edges: readonly FlowchartEdge[],
  options: {
    animatedEdges: boolean;
    edgePattern: FlowchartEdgePattern;
    highlightWidth: number;
    hoveredEdgeId: string | null;
    isPlaying: boolean;
    isPaused?: boolean;
    isPreviewing: boolean;
    flowItState: FlowItState;
    isolatedEdgeIds: ReadonlySet<string> | null;
    previewDiff: FlowchartDiffResult | null;
    onHoverBranch: (edgeId: string | null) => void;
    onChooseBranch: (questionId: string, polarity: 'positive' | 'negative') => void;
    onStartTargetPull: (edgeId: string, clientX: number, clientY: number) => void;
  },
): FlowchartEdge[] {
  const {
    animatedEdges,
    edgePattern,
    highlightWidth,
    hoveredEdgeId,
    isPlaying,
    isPaused = false,
    isPreviewing,
    flowItState,
    isolatedEdgeIds,
    previewDiff,
    onHoverBranch,
    onChooseBranch,
    onStartTargetPull,
  } = options;

  const isFlowSessionActive = isPlaying || isPaused;
  let anyEdgeChanged = false;
  const nextEdges = edges.map((edge) => {
    const sourceHandleKind = edge.data?.sourceHandleKind ?? 'next';
    const edgeKey = makeFlowEdgeKey(edge.source, sourceHandleKind, edge.target);
    const awaitingBranchActive = flowItState.phase === 'awaiting_branch';
    const awaitingBranchPaused =
      flowItState.phase === 'paused' && flowItState.pausedFromPhase === 'awaiting_branch';
    const isBranchChoicePending =
      (awaitingBranchActive || awaitingBranchPaused) &&
      flowItState.pendingBinaryNodeId === edge.source &&
      (sourceHandleKind === 'positiveNext' || sourceHandleKind === 'negativeNext');

    const polarity = sourceHandleKind === 'positiveNext' ? 'positive' : 'negative';
    const flickerPolarity = flowItState.branchFlickerPolarity;
    const flickerActive =
      awaitingBranchActive &&
      isBranchChoicePending &&
      flickerPolarity !== null &&
      flickerPolarity === polarity;
    const flickerDimmed =
      awaitingBranchActive &&
      isBranchChoicePending &&
      flickerPolarity !== null &&
      flickerPolarity !== polarity;

    const isFlowHighlighted =
      flowItState.visitedEdgeKeys.has(edgeKey) || isBranchChoicePending;
    const isFlowDimmed = isFlowSessionActive && !isFlowHighlighted;

    const isBranchHighlighted = Boolean(isolatedEdgeIds && isolatedEdgeIds.has(edge.id));
    const isBranchDimmed = Boolean(isolatedEdgeIds && !isolatedEdgeIds.has(edge.id));
    const isHovered = hoveredEdgeId === edge.id;
    const isDiffHighlighted = Boolean(previewDiff?.modifiedEdgeIds.has(edge.id));
    const isDimmed = isBranchDimmed || isFlowDimmed;

    const animateThisEdge =
      (animatedEdges && !edge.data?.disabled) || isFlowHighlighted || isBranchHighlighted;

    const nextZIndex =
      isHovered || edge.selected || isFlowHighlighted || isBranchHighlighted || isDiffHighlighted
        ? 1000
        : 1;
    const nextStartTargetPull = isFlowSessionActive || isPreviewing ? undefined : onStartTargetPull;
    const nextChooseBranch = awaitingBranchActive && isBranchChoicePending ? onChooseBranch : undefined;

    if (
      edge.zIndex === nextZIndex &&
      edge.animated === animateThisEdge &&
      edge.data?.edgePattern === edgePattern &&
      edge.data?.animateEdges === animateThisEdge &&
      edge.data?.highlightWidth === highlightWidth &&
      edge.data?.isHovered === isHovered &&
      edge.data?.isDimmed === isDimmed &&
      edge.data?.isFlowDimmed === isFlowDimmed &&
      edge.data?.isFlowHighlighted === isFlowHighlighted &&
      edge.data?.isBranchHighlighted === isBranchHighlighted &&
      edge.data?.isBranchChoicePending === isBranchChoicePending &&
      edge.data?.flickerActive === flickerActive &&
      edge.data?.flickerDimmed === flickerDimmed &&
      edge.data?.isDiffHighlighted === isDiffHighlighted &&
      edge.data?.onHoverBranch === onHoverBranch &&
      edge.data?.onStartTargetPull === nextStartTargetPull &&
      edge.data?.onChooseBranch === nextChooseBranch
    ) {
      return edge;
    }

    anyEdgeChanged = true;
    return {
      ...edge,
      zIndex: nextZIndex,
      animated: animateThisEdge,
      data: {
        ...edge.data!,
        edgePattern,
        animateEdges: animateThisEdge,
        highlightWidth,
        isHovered,
        isDimmed,
        isFlowDimmed,
        isFlowHighlighted,
        isBranchHighlighted,
        isBranchChoicePending,
        flickerActive,
        flickerDimmed,
        isDiffHighlighted,
        onHoverBranch,
        onChooseBranch: nextChooseBranch,
        onStartTargetPull: nextStartTargetPull,
      },
    };
  });
  return anyEdgeChanged ? nextEdges : (edges as FlowchartEdge[]);
}
