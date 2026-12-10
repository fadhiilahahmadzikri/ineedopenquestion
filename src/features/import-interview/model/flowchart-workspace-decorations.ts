import type { ReactFlowInstance } from '@xyflow/react';
import { FLOWCHART_SIMULATION_CONFIG } from '@/shared/config';
import { normalizeNodeColorHex } from '../lib/node-color';
import { END_NODE_ID, type InterviewBuilderDraft } from './builder';
import {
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
    flowItState: FlowItState;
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
    flowItState,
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

    if (node.type === 'boundary') {
      const isStart = node.data.kind === 'start';
      return {
        ...node,
        data: {
          ...node.data,
          isConnectTarget,
          isFlowPlaying: isStart ? isPlaying : false,
          isFlowActive,
          isFlowDimmed: isStart ? false : isFlowDimmed,
          onToggleFlowIt: isStart ? onToggleFlowIt : undefined,
        },
      };
    }

    return {
      ...node,
      data: {
        ...node.data,
        isDropTarget: dropTargetId === node.id,
        isConnectTarget,
        isFlowActive,
        isFlowDimmed,
        onEditQuestion: isPlaying ? undefined : onEditQuestion,
        onDeleteQuestion: isPlaying ? undefined : onDeleteQuestion,
        onOpenColorPicker: isPlaying ? undefined : onOpenColorPicker,
      },
    };
  });
}

export function decorateFlowchartEdges(
  edges: readonly FlowchartEdge[],
  options: {
    animatedEdges: boolean;
    hoveredEdgeId: string | null;
    isPlaying: boolean;
    flowItState: FlowItState;
    onChooseBranch: (questionId: string, polarity: 'positive' | 'negative') => void;
    onStartTargetPull: (edgeId: string, clientX: number, clientY: number) => void;
  },
): FlowchartEdge[] {
  const {
    animatedEdges,
    hoveredEdgeId,
    isPlaying,
    flowItState,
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
    const isFlowHighlighted =
      flowItState.visitedEdgeKeys.has(edgeKey) || isBranchChoicePending;
    const isFlowDimmed = isPlaying && !isFlowHighlighted;

    const isHovered = hoveredEdgeId === edge.id;
    const isDimmed =
      (hoveredEdgeId !== null && !isHovered && !edge.selected) || isFlowDimmed;

    return {
      ...edge,
      zIndex: isHovered || edge.selected || isFlowHighlighted ? 1000 : 1,
      animated: (animatedEdges && !edge.data?.disabled) || isFlowHighlighted,
      data: {
        ...edge.data!,
        isHovered,
        isDimmed,
        isFlowDimmed,
        isFlowHighlighted,
        isBranchChoicePending,
        onChooseBranch: isBranchChoicePending
          ? () =>
              onChooseBranch(
                edge.source,
                sourceHandleKind === 'positiveNext' ? 'positive' : 'negative',
              )
          : undefined,
        onStartTargetPull: isPlaying ? undefined : onStartTargetPull,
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
