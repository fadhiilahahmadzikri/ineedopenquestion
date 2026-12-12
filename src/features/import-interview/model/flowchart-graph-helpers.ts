import type { ReactFlowInstance } from '@xyflow/react';
import type { FlowchartEdgeColorKey, FlowchartEdgeColorsConfig } from '@/entities/interview';
import { FLOWCHART_SIMULATION_CONFIG } from '@/shared/config';
import { normalizeNodeColorHex } from '../lib/node-color';
import { END_NODE_ID, type InterviewBuilderDraft } from './builder';
import {
  FLOWCHART_EDGE_COLORS,
  type FlowchartEdge,
  type FlowchartNode,
} from './interview-flowchart';
import { getFlowchartNodeDimensions } from './interview-flowchart-mutations';

export interface SwapMenuState {
  sourceId: string;
  sourceOrder: number;
  targetId: string;
  targetOrder: number;
  x: number;
  y: number;
}

export function resolveFlowchartViewportMotionMs(defaultMs: number): number {
  if (typeof document === 'undefined') return 0;
  const pane = document.querySelector('.react-flow');
  const rect = pane?.getBoundingClientRect();
  return rect && rect.width > 0 && rect.height > 0 ? defaultMs : 0;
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
    duration: resolveFlowchartViewportMotionMs(FLOWCHART_SIMULATION_CONFIG.VIEWPORT_PAN_MS),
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
  const nextEdgeColors: FlowchartEdgeColorsConfig = { ...(draft.flowchartEdgeColors ?? {}) };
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

export function collectFlowchartNodePositions(
  nodes: readonly FlowchartNode[],
): Record<string, { x: number; y: number }> {
  const out: Record<string, { x: number; y: number }> = {};
  for (const n of nodes) {
    out[n.id] = n.position;
  }
  return out;
}

export function resolveViewportCenterFlowPoint(
  wrapperEl: HTMLDivElement | null,
  screenToFlowPosition: ((pt: { x: number; y: number }) => { x: number; y: number }) | undefined,
): { x: number; y: number } | undefined {
  const rect = wrapperEl?.getBoundingClientRect();
  if (!rect || typeof screenToFlowPosition !== 'function') return undefined;
  return screenToFlowPosition({
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
  });
}

export function mergeFlowchartNodesState(
  prevNodes: readonly FlowchartNode[],
  targetNodes: readonly FlowchartNode[],
  tweenedPositions: Readonly<Record<string, { x: number; y: number }>>,
  pendingSelectedIdsRef: { current: Set<string> | null },
): FlowchartNode[] {
  const pending = pendingSelectedIdsRef.current;
  const shouldApplyPending =
    Boolean(pending && pending.size > 0) && targetNodes.some((n) => pending!.has(n.id));
  if (shouldApplyPending) {
    pendingSelectedIdsRef.current = null;
  }
  const selectedById = new Map(prevNodes.map((n) => [n.id, Boolean(n.selected)] as const));
  return targetNodes.map((node) => ({
    ...node,
    selected: shouldApplyPending
      ? pending!.has(node.id)
      : (selectedById.get(node.id) ?? false),
    position: tweenedPositions[node.id] ?? node.position,
  }));
}

export function mergeFlowchartEdgesState(
  prevEdges: readonly FlowchartEdge[],
  targetEdges: readonly FlowchartEdge[],
): FlowchartEdge[] {
  const selectedById = new Map(prevEdges.map((e) => [e.id, Boolean(e.selected)] as const));
  return targetEdges.map((edge) => ({
    ...edge,
    selected: selectedById.get(edge.id) ?? false,
  }));
}
