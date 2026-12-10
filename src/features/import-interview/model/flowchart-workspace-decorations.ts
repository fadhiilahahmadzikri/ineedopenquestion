import type { ReactFlowInstance } from '@xyflow/react';
import type {
  FlowchartEdgeColorKey,
  FlowchartEdgePattern,
  FlowchartOrientation,
} from '@/entities/interview';
import { FLOWCHART_SIMULATION_CONFIG } from '@/shared/config';
import { normalizeNodeColorHex } from '../lib/node-color';
import { END_NODE_ID, type InterviewBuilderDraft } from './builder';
import type { FlowchartDiffResult } from './flowchart-diff';
import {
  FLOWCHART_EDGE_COLORS,
  FLOWCHART_START_NODE_ID,
  type FlowchartEdge,
  type FlowchartNode,
} from './interview-flowchart';
import { getFlowchartNodeDimensions } from './interview-flowchart-mutations';
import { makeFlowEdgeKey, type FlowItState } from './use-flowchart-flow-it';

export interface SwapMenuState {
  sourceId: string;
  sourceOrder: number;
  targetId: string;
  targetOrder: number;
  x: number;
  y: number;
}

export function focusFlowchartNodeInViewport(
  reactFlow: ReactFlowInstance<FlowchartNode, FlowchartEdge>,
  nodeId: string,
): void {
  if (typeof reactFlow.getNode !== 'function' || typeof reactFlow.setCenter !== 'function') {
    return;
  }
  const node = reactFlow.getNode(nodeId);
  if (!node) return;
  const dims = getFlowchartNodeDimensions(node);
  const currentZoom = typeof reactFlow.getZoom === 'function' ? reactFlow.getZoom() : 1;
  void reactFlow.setCenter(node.position.x + dims.width / 2, node.position.y + dims.height / 2, {
    duration: FLOWCHART_SIMULATION_CONFIG.VIEWPORT_PAN_MS,
    zoom: Math.max(currentZoom, 0.9),
  });
}

export function resolveFlowItNodeLabel(
  draft: InterviewBuilderDraft,
  currentNodeId: string | null,
): string {
  if (!currentNodeId) return 'Flow It';
  if (currentNodeId === END_NODE_ID || currentNodeId === draft.endId) {
    return 'Layar Penutup';
  }
  const idx = draft.questions.findIndex((q) => q.id === currentNodeId);
  return idx >= 0 ? `Pertanyaan #${idx + 1}` : 'Simulasi Alur';
}

export function decorateFlowchartNodes(
  nodes: readonly FlowchartNode[],
  options: {
    dropTargetId: string | null;
    connectHoverNodeId: string | null;
    isPlaying: boolean;
    isPreviewing: boolean;
    orientation: FlowchartOrientation;
    flowItState: FlowItState;
    isolatedNodeIds: ReadonlySet<string> | null;
    previewDiff: FlowchartDiffResult | null;
    onEditQuestion: (questionId: string) => void;
    onDeleteQuestion: (questionId: string) => void;
    onOpenColorPicker: (questionId: string) => void;
    onToggleFlowIt: () => void;
  },
): FlowchartNode[] {
  const {
    dropTargetId,
    connectHoverNodeId,
    isPlaying,
    isPreviewing,
    flowItState,
    isolatedNodeIds,
    previewDiff,
    onEditQuestion,
    onDeleteQuestion,
    onOpenColorPicker,
    onToggleFlowIt,
  } = options;

  return nodes.map((node) => {
    const isConnectTarget = connectHoverNodeId === node.id;
    const isFlowActive = flowItState.currentNodeId === node.id;
    const isFlowDimmed =
      isPlaying &&
      node.id !== FLOWCHART_START_NODE_ID &&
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

    if (node.type === 'boundary') {
      const isStart = node.data.kind === 'start';
      return {
        ...node,
        draggable: !isPlaying && !isPreviewing,
        data: {
          ...node.data,
          isConnectTarget,
          isFlowPlaying: isStart ? isPlaying : false,
          isFlowActive,
          isFlowDimmed: isStart ? false : isFlowDimmed,
          isBranchDimmed,
          isDiffHighlighted,
          onToggleFlowIt: isStart && !isPreviewing ? onToggleFlowIt : undefined,
        },
      };
    }

    const actionsLocked = isPlaying || isPreviewing;
    return {
      ...node,
      draggable: !actionsLocked,
      data: {
        ...node.data,
        isDropTarget: dropTargetId === node.id,
        isConnectTarget,
        isFlowActive,
        isFlowLoadingAudio: isFlowActive && flowItState.phase === 'loading_audio',
        isFlowPlayingAudio: isFlowActive && flowItState.phase === 'playing_audio',
        isFlowDimmed,
        isBranchDimmed,
        isBranchHighlighted,
        diffBadge,
        isDiffHighlighted,
        onEditQuestion: actionsLocked ? undefined : onEditQuestion,
        onDeleteQuestion: actionsLocked ? undefined : onDeleteQuestion,
        onOpenColorPicker: actionsLocked ? undefined : onOpenColorPicker,
      },
    };
  });
}

export function decorateFlowchartEdges(
  edges: readonly FlowchartEdge[],
  options: {
    animatedEdges: boolean;
    edgePattern: FlowchartEdgePattern;
    hoveredEdgeId: string | null;
    isPlaying: boolean;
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
    hoveredEdgeId,
    isPlaying,
    isPreviewing,
    flowItState,
    isolatedEdgeIds,
    previewDiff,
    onHoverBranch,
    onChooseBranch,
    onStartTargetPull,
  } = options;

  return edges.map((edge) => {
    const sourceHandleKind = edge.data?.sourceHandleKind ?? 'next';
    const edgeKey = makeFlowEdgeKey(edge.source, sourceHandleKind, edge.target);
    const isBranchChoicePending =
      flowItState.phase === 'awaiting_branch' &&
      flowItState.pendingBinaryNodeId === edge.source &&
      (sourceHandleKind === 'positiveNext' || sourceHandleKind === 'negativeNext');

    const polarity = sourceHandleKind === 'positiveNext' ? 'positive' : 'negative';
    const flickerPolarity = flowItState.branchFlickerPolarity;
    const flickerActive =
      isBranchChoicePending && flickerPolarity !== null && flickerPolarity === polarity;
    const flickerDimmed =
      isBranchChoicePending && flickerPolarity !== null && flickerPolarity !== polarity;

    const isFlowHighlighted =
      flowItState.visitedEdgeKeys.has(edgeKey) || isBranchChoicePending;
    const isFlowDimmed = isPlaying && !isFlowHighlighted;

    const isBranchHighlighted = Boolean(isolatedEdgeIds && isolatedEdgeIds.has(edge.id));
    const isBranchDimmed = Boolean(isolatedEdgeIds && !isolatedEdgeIds.has(edge.id));
    const isHovered = hoveredEdgeId === edge.id;
    const isDiffHighlighted = Boolean(previewDiff?.modifiedEdgeIds.has(edge.id));
    const isDimmed = isBranchDimmed || isFlowDimmed;

    const animateThisEdge =
      (animatedEdges && !edge.data?.disabled) || isFlowHighlighted || isBranchHighlighted;

    return {
      ...edge,
      zIndex:
        isHovered || edge.selected || isFlowHighlighted || isBranchHighlighted || isDiffHighlighted
          ? 1000
          : 1,
      animated: animateThisEdge,
      data: {
        ...edge.data!,
        edgePattern,
        animateEdges: animateThisEdge,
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
        onChooseBranch: isBranchChoicePending
          ? () => onChooseBranch(edge.source, polarity)
          : undefined,
        onStartTargetPull: isPlaying || isPreviewing ? undefined : onStartTargetPull,
      },
    };
  });
}

export function applyQuestionNodeColor(
  draft: InterviewBuilderDraft,
  questionId: string,
  hex: string | undefined,
): InterviewBuilderDraft {
  const normalizedHex = normalizeNodeColorHex(hex);
  return {
    ...draft,
    questions: draft.questions.map((q) => {
      if (q.id !== questionId) return q;
      if (!normalizedHex) {
        const copy = { ...q };
        delete copy.nodeColor;
        return copy;
      }
      return { ...q, nodeColor: normalizedHex };
    }),
  };
}

export function applyFlowchartEdgeColor(
  draft: InterviewBuilderDraft,
  key: FlowchartEdgeColorKey,
  hex: string | undefined,
): InterviewBuilderDraft {
  const normalizedHex = normalizeNodeColorHex(hex);
  const nextEdgeColors = { ...(draft.flowchartEdgeColors ?? {}) };
  if (!normalizedHex || normalizedHex === FLOWCHART_EDGE_COLORS[key]) {
    delete nextEdgeColors[key];
  } else {
    nextEdgeColors[key] = normalizedHex;
  }

  if (Object.keys(nextEdgeColors).length === 0) {
    const copy = { ...draft };
    delete copy.flowchartEdgeColors;
    return copy;
  }

  return {
    ...draft,
    flowchartEdgeColors: nextEdgeColors,
  };
}

export function resetAllFlowchartEdgeColors(
  draft: InterviewBuilderDraft,
): InterviewBuilderDraft {
  if (!draft.flowchartEdgeColors) return draft;
  const copy = { ...draft };
  delete copy.flowchartEdgeColors;
  return copy;
}

export function resolveSwapPopoverPosition(
  event: MouseEvent | TouchEvent,
  wrapperRect: DOMRect | undefined,
): { x: number; y: number } {
  const touch = 'changedTouches' in event ? event.changedTouches[0] : undefined;
  const clientX = 'clientX' in event ? event.clientX : touch?.clientX;
  const clientY = 'clientY' in event ? event.clientY : touch?.clientY;
  const pointerX =
    clientX !== undefined && wrapperRect
      ? clientX - wrapperRect.left
      : (wrapperRect?.width ?? 640) / 2;
  const pointerY =
    clientY !== undefined && wrapperRect
      ? clientY - wrapperRect.top
      : (wrapperRect?.height ?? 420) / 2;

  return {
    x: Math.max(16, Math.min(pointerX, (wrapperRect?.width ?? 640) - 248)),
    y: Math.max(16, Math.min(pointerY, (wrapperRect?.height ?? 420) - 136)),
  };
}

export function findQuestionEntryById(
  questions: InterviewBuilderDraft['questions'],
  id: string | null,
) {
  const index = id ? questions.findIndex((q) => q.id === id) : -1;
  return {
    index,
    question: index >= 0 ? (questions[index] ?? null) : null,
  };
}
