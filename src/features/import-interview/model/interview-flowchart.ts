import {
  MarkerType,
  Position,
  type Edge,
  type Node,
  type SmoothStepPathOptions,
} from '@xyflow/react';
import {
  END_NODE_ID,
  resolveDraftStartId,
  type BuilderQuestion,
  type InterviewBuilderDraft,
} from './builder';

export const FLOWCHART_START_NODE_ID = '__start__';

export const FLOWCHART_QUESTION_WIDTH = 224;
export const FLOWCHART_QUESTION_HEIGHT = 76;
export const FLOWCHART_BOUNDARY_WIDTH = 132;
export const FLOWCHART_BOUNDARY_HEIGHT = 44;

const FLOWCHART_COL_STEP = 312;
const FLOWCHART_ROW_STEP = 112;
const FLOWCHART_UNREACHABLE_ROW_OFFSET = 56;
const PROMPT_PREVIEW_LIMIT = 46;

export const FLOWCHART_EDGE_COLORS = {
  start: '#64748b',
  next: '#3b82f6',
  positiveNext: '#10b981',
  negativeNext: '#f59e0b',
  disabled: '#475569',
} as const;

export type FlowchartSourceHandle = 'start' | 'next' | 'positiveNext' | 'negativeNext';

interface FlowchartQuestionNodeData extends Record<string, unknown> {
  question: BuilderQuestion;
  orderNumber: number;
  totalQuestions?: number;
  promptPreview: string;
  targetSummary: string;
  unreachable: boolean;
  isDropTarget?: boolean;
  isConnectTarget?: boolean;
  isFlowDimmed?: boolean;
  isFlowActive?: boolean;
  onEditQuestion?: (questionId: string) => void;
  onDeleteQuestion?: (questionId: string) => void;
  onOpenColorPicker?: (questionId: string) => void;
}

interface FlowchartBoundaryNodeData extends Record<string, unknown> {
  kind: 'start' | 'end';
  label: string;
  subtitle: string;
  isConnectTarget?: boolean;
  isFlowPlaying?: boolean;
  isFlowActive?: boolean;
  isFlowDimmed?: boolean;
  onToggleFlowIt?: () => void;
}

export type FlowchartQuestionNode = Node<FlowchartQuestionNodeData, 'question'>;
export type FlowchartBoundaryNode = Node<FlowchartBoundaryNodeData, 'boundary'>;
export type FlowchartNode = FlowchartQuestionNode | FlowchartBoundaryNode;

interface FlowchartEdgeData extends Record<string, unknown> {
  sourceHandleKind: FlowchartSourceHandle;
  strokeColor: string;
  disabled?: boolean;
  targetSlotIndex?: number;
  targetSlotCount?: number;
  isHovered?: boolean;
  isDimmed?: boolean;
  isFlowDimmed?: boolean;
  isFlowHighlighted?: boolean;
  isBranchChoicePending?: boolean;
  onChooseBranch?: () => void;
  onStartTargetPull?: (edgeId: string, clientX: number, clientY: number) => void;
}

export type FlowchartEdge = Edge<FlowchartEdgeData, 'flowchart'> & {
  pathOptions?: SmoothStepPathOptions;
};

export function computeConvergingTargetOffset(
  slotIndex = 0,
  slotCount = 1,
): { targetOffsetY: number; stepOffset: number } {
  if (slotCount <= 1) {
    return { targetOffsetY: 0, stepOffset: 20 };
  }
  const spacing = Math.min(12, Math.floor(28 / Math.max(1, slotCount - 1)));
  return {
    targetOffsetY: (slotIndex - (slotCount - 1) / 2) * spacing,
    stepOffset: 18 + slotIndex * 14,
  };
}

export function truncateLabel(text: string, maxLen = PROMPT_PREVIEW_LIMIT): string {
  const clean = text.trim();
  if (!clean) return '(Pertanyaan belum ditulis)';
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1)}…`;
}

function resolveTargetDisplay(
  targetId: string,
  indexById: ReadonlyMap<string, number>,
): string {
  if (targetId === END_NODE_ID) return 'Selesai';
  const idx = indexById.get(targetId);
  if (idx === undefined) return 'Target belum ditentukan';
  return `Pertanyaan #${idx + 1}`;
}

export function outgoingTargetIds(question: BuilderQuestion): string[] {
  if (question.type === 'open') return [question.next];
  return [question.positiveNext, question.negativeNext];
}

function buildTargetSummary(
  question: BuilderQuestion,
  indexById: ReadonlyMap<string, number>,
): string {
  if (question.type === 'open') {
    return `Lanjut ke ${resolveTargetDisplay(question.next, indexById)}`;
  }
  const pos = resolveTargetDisplay(question.positiveNext, indexById);
  const neg = resolveTargetDisplay(question.negativeNext, indexById);
  return `${question.positiveLabel || 'Ya'} -> ${pos} · ${question.negativeLabel || 'Tidak'} -> ${neg}`;
}

function computeQuestionColumnLayers(
  draft: InterviewBuilderDraft,
  byId: ReadonlyMap<string, BuilderQuestion>,
): { layerById: Map<string, number>; reachable: Set<string> } {
  const layerById = new Map<string, number>();
  const reachable = new Set<string>();
  const startId = resolveDraftStartId(draft);

  if (!startId || !byId.has(startId)) {
    return { layerById, reachable };
  }

  // BFS establishes reachability; longest-path relaxation aligns forward edges left-to-right.
  const queue: string[] = [startId];
  reachable.add(startId);
  layerById.set(startId, 1);

  while (queue.length > 0) {
    const id = queue.shift()!;
    const current = byId.get(id);
    if (!current) continue;
    for (const nextId of outgoingTargetIds(current)) {
      if (nextId === END_NODE_ID || !byId.has(nextId)) continue;
      if (!reachable.has(nextId)) {
        reachable.add(nextId);
        layerById.set(nextId, (layerById.get(id) ?? 1) + 1);
        queue.push(nextId);
      }
    }
  }

  const maxSteps = Math.max(1, draft.questions.length);
  for (let pass = 0; pass < maxSteps; pass += 1) {
    let changed = false;
    for (const q of draft.questions) {
      if (!reachable.has(q.id)) continue;
      const fromLayer = layerById.get(q.id) ?? 1;
      for (const nextId of outgoingTargetIds(q)) {
        if (!reachable.has(nextId) || nextId === q.id) continue;
        const candidate = Math.min(fromLayer + 1, maxSteps + 1);
        if (candidate > (layerById.get(nextId) ?? 1)) {
          layerById.set(nextId, candidate);
          changed = true;
        }
      }
    }
    if (!changed) break;
  }

  return { layerById, reachable };
}

function makeEdge(params: {
  id: string;
  source: string;
  sourceHandle: FlowchartSourceHandle;
  target: string;
  strokeColor: string;
  label?: string;
  animated?: boolean;
  disabled?: boolean;
}): FlowchartEdge {
  return {
    id: params.id,
    source: params.source,
    sourceHandle: params.sourceHandle,
    target: params.target,
    type: 'flowchart',
    animated: params.animated ?? true,
    interactionWidth: 28,
    pathOptions: { borderRadius: 16 },
    ...(params.label ? { label: params.label } : {}),
    markerEnd: {
      type: MarkerType.ArrowClosed,
      width: 16,
      height: 16,
      color: params.strokeColor,
    },
    style: {
      stroke: params.strokeColor,
      strokeWidth: 2,
      ...(params.disabled ? { strokeDasharray: '4 4' } : {}),
    },
    labelStyle: {
      fill: '#f1f5f9',
      fontSize: 11,
      fontWeight: 600,
    },
    labelBgStyle: {
      fill: '#0f172a',
      fillOpacity: 0.92,
      stroke: params.strokeColor,
      strokeWidth: 1,
    },
    labelBgPadding: [6, 3],
    labelBgBorderRadius: 6,
    data: {
      sourceHandleKind: params.sourceHandle,
      strokeColor: params.strokeColor,
      disabled: params.disabled,
    },
  };
}

/**
 * Projects an editable InterviewBuilderDraft into positioned React Flow nodes and edges.
 * Supports optional preserved positions so panning/dragging stays stable across minor edits.
 */
export function buildFlowchartGraph(
  draft: InterviewBuilderDraft,
  preservedPositions?: ReadonlyMap<string, { x: number; y: number }>,
  options?: { animatedEdges?: boolean },
): { nodes: FlowchartNode[]; edges: FlowchartEdge[] } {
  const animatedEdges = options?.animatedEdges ?? true;
  const byId = new Map<string, BuilderQuestion>();
  const indexById = new Map<string, number>();

  draft.questions.forEach((q, idx) => {
    byId.set(q.id, q);
    indexById.set(q.id, idx);
  });

  const { layerById, reachable } = computeQuestionColumnLayers(draft, byId);

  const reachableByCol = new Map<number, BuilderQuestion[]>();
  const unreachableQuestions: BuilderQuestion[] = [];
  let maxCol = 1;

  for (const q of draft.questions) {
    if (!reachable.has(q.id)) {
      unreachableQuestions.push(q);
      continue;
    }
    const col = layerById.get(q.id) ?? 1;
    maxCol = Math.max(maxCol, col);
    const bucket = reachableByCol.get(col) ?? [];
    bucket.push(q);
    reachableByCol.set(col, bucket);
  }

  let maxStackSize = 1;
  for (const list of reachableByCol.values()) {
    maxStackSize = Math.max(maxStackSize, list.length);
  }
  const canvasCenterY = ((maxStackSize - 1) * FLOWCHART_ROW_STEP) / 2;

  const autoPositions = new Map<string, { x: number; y: number }>();

  autoPositions.set(FLOWCHART_START_NODE_ID, {
    x: 0,
    y: canvasCenterY + (FLOWCHART_QUESTION_HEIGHT - FLOWCHART_BOUNDARY_HEIGHT) / 2,
  });

  for (const [col, bucket] of reachableByCol.entries()) {
    const colHeight = (bucket.length - 1) * FLOWCHART_ROW_STEP;
    const startY = canvasCenterY - colHeight / 2;
    bucket.forEach((q, rowIdx) => {
      autoPositions.set(q.id, {
        x: (col - 1) * FLOWCHART_COL_STEP + (FLOWCHART_BOUNDARY_WIDTH + 96),
        y: startY + rowIdx * FLOWCHART_ROW_STEP,
      });
    });
  }

  const reachableBottomY =
    maxStackSize > 0
      ? canvasCenterY + ((maxStackSize - 1) * FLOWCHART_ROW_STEP) / 2 + FLOWCHART_QUESTION_HEIGHT
      : FLOWCHART_QUESTION_HEIGHT;

  unreachableQuestions.forEach((q, idx) => {
    autoPositions.set(q.id, {
      x: idx * (FLOWCHART_QUESTION_WIDTH + 40) + (FLOWCHART_BOUNDARY_WIDTH + 96),
      y: reachableBottomY + FLOWCHART_UNREACHABLE_ROW_OFFSET,
    });
  });

  const endColX = maxCol * FLOWCHART_COL_STEP + (FLOWCHART_BOUNDARY_WIDTH + 96);
  autoPositions.set(END_NODE_ID, {
    x: endColX,
    y: canvasCenterY + (FLOWCHART_QUESTION_HEIGHT - FLOWCHART_BOUNDARY_HEIGHT) / 2,
  });

  const positionOf = (id: string) =>
    preservedPositions?.get(id) ?? autoPositions.get(id) ?? { x: 0, y: 0 };

  const nodes: FlowchartNode[] = [
    {
      id: FLOWCHART_START_NODE_ID,
      type: 'boundary',
      position: positionOf(FLOWCHART_START_NODE_ID),
      width: FLOWCHART_BOUNDARY_WIDTH,
      height: FLOWCHART_BOUNDARY_HEIGHT,
      draggable: false,
      selectable: true,
      data: {
        kind: 'start',
        label: 'Mulai',
        subtitle: 'Awal sesi',
      },
    },
  ];

  draft.questions.forEach((q, idx) => {
    nodes.push({
      id: q.id,
      type: 'question',
      position: positionOf(q.id),
      width: FLOWCHART_QUESTION_WIDTH,
      height: FLOWCHART_QUESTION_HEIGHT,
      sourcePosition: Position.Right,
      targetPosition: Position.Left,
      data: {
        question: q,
        orderNumber: idx + 1,
        totalQuestions: draft.questions.length,
        promptPreview: truncateLabel(q.prompt),
        targetSummary: buildTargetSummary(q, indexById),
        unreachable: !reachable.has(q.id),
      },
    });
  });

  nodes.push({
    id: END_NODE_ID,
    type: 'boundary',
    position: positionOf(END_NODE_ID),
    width: FLOWCHART_BOUNDARY_WIDTH,
    height: FLOWCHART_BOUNDARY_HEIGHT,
    draggable: false,
    selectable: true,
    data: {
      kind: 'end',
      label: 'Selesai',
      subtitle: 'Halaman akhir',
    },
  });

  const edges: FlowchartEdge[] = [];
  const startId = resolveDraftStartId(draft);

  if (startId && (byId.has(startId) || startId === END_NODE_ID)) {
    edges.push(
      makeEdge({
        id: `edge:${FLOWCHART_START_NODE_ID}:start`,
        source: FLOWCHART_START_NODE_ID,
        sourceHandle: 'start',
        target: startId,
        strokeColor: FLOWCHART_EDGE_COLORS.start,
        animated: animatedEdges,
      }),
    );
  }

  for (const q of draft.questions) {
    const edgeAnimated = animatedEdges && !q.disabled;
    if (q.type === 'open') {
      if (q.next === END_NODE_ID || byId.has(q.next)) {
        edges.push(
          makeEdge({
            id: `edge:${q.id}:next`,
            source: q.id,
            sourceHandle: 'next',
            target: q.next,
            strokeColor: q.disabled
              ? FLOWCHART_EDGE_COLORS.disabled
              : FLOWCHART_EDGE_COLORS.next,
            animated: edgeAnimated,
            disabled: Boolean(q.disabled),
          }),
        );
      }
      continue;
    }

    if (q.positiveNext === END_NODE_ID || byId.has(q.positiveNext)) {
      edges.push(
        makeEdge({
          id: `edge:${q.id}:positiveNext`,
          source: q.id,
          sourceHandle: 'positiveNext',
          target: q.positiveNext,
          label: q.positiveLabel.trim() || 'Ya',
          strokeColor: q.disabled
            ? FLOWCHART_EDGE_COLORS.disabled
            : FLOWCHART_EDGE_COLORS.positiveNext,
          animated: edgeAnimated,
          disabled: Boolean(q.disabled),
        }),
      );
    }

    if (q.negativeNext === END_NODE_ID || byId.has(q.negativeNext)) {
      edges.push(
        makeEdge({
          id: `edge:${q.id}:negativeNext`,
          source: q.id,
          sourceHandle: 'negativeNext',
          target: q.negativeNext,
          label: q.negativeLabel.trim() || 'Tidak',
          strokeColor: q.disabled
            ? FLOWCHART_EDGE_COLORS.disabled
            : FLOWCHART_EDGE_COLORS.negativeNext,
          animated: edgeAnimated,
          disabled: Boolean(q.disabled),
        }),
      );
    }
  }

  // Spread converging target lanes vertically by source Y order so overlapping edges stay distinct.
  const yByNodeId = new Map(nodes.map((n) => [n.id, n.position.y] as const));
  const incomingGroups = new Map<string, FlowchartEdge[]>();
  for (const edge of edges) {
    const group = incomingGroups.get(edge.target) ?? [];
    group.push(edge);
    incomingGroups.set(edge.target, group);
  }
  for (const group of incomingGroups.values()) {
    if (group.length <= 1) continue;
    group.sort((a, b) => (yByNodeId.get(a.source) ?? 0) - (yByNodeId.get(b.source) ?? 0));
    group.forEach((edge, slotIdx) => {
      if (edge.data) {
        edge.data = {
          ...edge.data,
          targetSlotIndex: slotIdx,
          targetSlotCount: group.length,
        };
      }
    });
  }

  return { nodes, edges };
}
