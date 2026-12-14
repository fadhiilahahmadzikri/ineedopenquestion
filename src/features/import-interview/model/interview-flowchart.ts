import {
  MarkerType,
  type Edge,
  type Node,
  type SmoothStepPathOptions,
} from '@xyflow/react';
import type {
  FlowchartArrowStyle,
  FlowchartEdgePattern,
  FlowchartNodePositions,
  FlowchartOrientation,
} from '@/entities/interview';
import type { FlowchartNodeViewMode } from '@/shared/hotkeys';
import {
  END_NODE_ID,
  resolveDraftStartId,
  type BuilderQuestion,
  type InterviewBuilderDraft,
} from './builder';
import {
  computeArrangedFlowchartLayout,
  estimateSimpleQuestionCardHeight,
  FLOWCHART_BOUNDARY_HEIGHT,
  FLOWCHART_BOUNDARY_WIDTH,
  FLOWCHART_QUESTION_HEIGHT,
  FLOWCHART_QUESTION_WIDTH,
  FLOWCHART_START_NODE_ID,
  getOrientationHandles,
} from './flowchart-layout-engine';
import {
  FLOWCHART_EDGE_COLORS,
  FLOWCHART_EDGE_COLOR_OPTIONS,
  resolveFlowchartEdgeColors,
} from './interview-flowchart-colors';

export {
  FLOWCHART_BOUNDARY_HEIGHT,
  FLOWCHART_BOUNDARY_WIDTH,
  FLOWCHART_EDGE_COLORS,
  FLOWCHART_EDGE_COLOR_OPTIONS,
  FLOWCHART_QUESTION_HEIGHT,
  FLOWCHART_QUESTION_WIDTH,
  FLOWCHART_START_NODE_ID,
  resolveFlowchartEdgeColors,
};

const PROMPT_PREVIEW_LIMIT = 46;

export type FlowchartSourceHandle = 'start' | 'next' | 'positiveNext' | 'negativeNext';

interface FlowchartQuestionNodeData extends Record<string, unknown> {
  question: BuilderQuestion;
  orderNumber: number;
  totalQuestions?: number;
  promptPreview: string;
  targetSummary: string;
  unreachable: boolean;
  hasDetachedOutgoing?: boolean;
  orientation?: FlowchartOrientation;
  nodeViewMode?: FlowchartNodeViewMode;
  isDropTarget?: boolean;
  isConnectTarget?: boolean;
  isFlowDimmed?: boolean;
  isFlowActive?: boolean;
  isFlowVisited?: boolean;
  isFlowLoadingAudio?: boolean;
  isFlowPlayingAudio?: boolean;
  isFlowPlayingMedia?: boolean;
  isSessionEdited?: boolean;
  isBranchDimmed?: boolean;
  isBranchHighlighted?: boolean;
  highlightWidth?: number;
  diffBadge?: string;
  isDiffHighlighted?: boolean;
  onEditQuestion?: (questionId: string) => void;
  onDeleteQuestion?: (questionId: string) => void;
  onOpenColorPicker?: (questionId: string) => void;
  onCompleteFlowMedia?: (questionId: string) => void;
}

interface FlowchartBoundaryNodeData extends Record<string, unknown> {
  kind: 'start' | 'end';
  label: string;
  subtitle: string;
  orientation?: FlowchartOrientation;
  nodeViewMode?: FlowchartNodeViewMode;
  isConnectTarget?: boolean;
  isFlowPlaying?: boolean;
  isFlowPaused?: boolean;
  isFlowActive?: boolean;
  isFlowVisited?: boolean;
  isFlowDimmed?: boolean;
  isBranchDimmed?: boolean;
  isBranchHighlighted?: boolean;
  highlightWidth?: number;
  isDiffHighlighted?: boolean;
  onToggleFlowIt?: () => void;
}

export type FlowchartQuestionNode = Node<FlowchartQuestionNodeData, 'question'>;
export type FlowchartBoundaryNode = Node<FlowchartBoundaryNodeData, 'boundary'>;
export type FlowchartNode = FlowchartQuestionNode | FlowchartBoundaryNode;

interface FlowchartEdgeData extends Record<string, unknown> {
  sourceHandleKind: FlowchartSourceHandle;
  strokeColor: string;
  orientation?: FlowchartOrientation;
  arrowStyle?: FlowchartArrowStyle;
  edgePattern?: FlowchartEdgePattern;
  animateEdges?: boolean;
  highlightWidth?: number;
  disabled?: boolean;
  targetSlotIndex?: number;
  targetSlotCount?: number;
  isHovered?: boolean;
  isDimmed?: boolean;
  isFlowDimmed?: boolean;
  isFlowHighlighted?: boolean;
  isBranchHighlighted?: boolean;
  isBranchChoicePending?: boolean;
  flickerDimmed?: boolean;
  flickerActive?: boolean;
  isDiffHighlighted?: boolean;
  onHoverBranch?: (edgeId: string | null) => void;
  onChooseBranch?: (questionId: string, polarity: 'positive' | 'negative') => void;
  onStartTargetPull?: (edgeId: string, clientX: number, clientY: number) => void;
}

export type FlowchartEdge = Edge<FlowchartEdgeData, 'flowchart'> & {
  pathOptions?: SmoothStepPathOptions;
};

export function computeConvergingTargetOffset(
  slotIndex = 0,
  slotCount = 1,
  orientation: FlowchartOrientation = 'horizontal',
): { targetOffsetX: number; targetOffsetY: number; stepOffset: number } {
  if (slotCount <= 1) {
    return { targetOffsetX: 0, targetOffsetY: 0, stepOffset: 20 };
  }
  const spacing = Math.min(12, Math.floor(28 / Math.max(1, slotCount - 1)));
  const spread = (slotIndex - (slotCount - 1) / 2) * spacing;
  return {
    targetOffsetX: orientation === 'vertical' ? spread : 0,
    targetOffsetY: orientation === 'horizontal' ? spread : 0,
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
  if (!targetId.trim()) return 'Belum terhubung';
  if (targetId === END_NODE_ID) return 'Selesai';
  const idx = indexById.get(targetId);
  if (idx === undefined) return 'Belum terhubung';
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

function makeEdge(params: {
  id: string;
  source: string;
  sourceHandle: FlowchartSourceHandle;
  target: string;
  strokeColor: string;
  orientation: FlowchartOrientation;
  arrowStyle: FlowchartArrowStyle;
  edgePattern: FlowchartEdgePattern;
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
      orientation: params.orientation,
      arrowStyle: params.arrowStyle,
      edgePattern: params.edgePattern,
      animateEdges: params.animated ?? true,
      disabled: params.disabled,
    },
  };
}

function readLockedPosition(
  preservedPositions:
    | ReadonlyMap<string, { x: number; y: number }>
    | FlowchartNodePositions
    | undefined,
  id: string,
): { x: number; y: number } | undefined {
  if (!preservedPositions) return undefined;
  if (preservedPositions instanceof Map) {
    return preservedPositions.get(id);
  }
  return (preservedPositions as FlowchartNodePositions)[id];
}

/**
 * Projects an editable InterviewBuilderDraft into positioned React Flow nodes and edges.
 * Uses locked coordinates when available while adapting handles/lanes for horizontal/vertical orientation.
 */
export function buildFlowchartGraph(
  draft: InterviewBuilderDraft,
  preservedPositions?:
    | ReadonlyMap<string, { x: number; y: number }>
    | FlowchartNodePositions,
  options?: {
    animatedEdges?: boolean;
    edgePattern?: FlowchartEdgePattern;
    orientation?: FlowchartOrientation;
    arrowStyle?: FlowchartArrowStyle;
    nodeViewMode?: FlowchartNodeViewMode;
  },
): {
  nodes: FlowchartNode[];
  edges: FlowchartEdge[];
  rankById: Map<string, number>;
} {
  const animatedEdges = options?.animatedEdges ?? draft.flowchartAnimateEdges ?? true;
  const edgePattern: FlowchartEdgePattern =
    options?.edgePattern ?? draft.flowchartEdgePattern ?? 'dashed';
  const orientation: FlowchartOrientation =
    options?.orientation ?? draft.flowchartOrientation ?? 'horizontal';
  const arrowStyle: FlowchartArrowStyle =
    options?.arrowStyle ?? draft.flowchartArrowStyle ?? 'orthogonal';
  const nodeViewMode: FlowchartNodeViewMode = options?.nodeViewMode ?? 'standard';

  const byId = new Map<string, BuilderQuestion>();
  const indexById = new Map<string, number>();

  draft.questions.forEach((q, idx) => {
    byId.set(q.id, q);
    indexById.set(q.id, idx);
  });

  const { positions: autoPositions, rankById, reachable } = computeArrangedFlowchartLayout(
    draft,
    orientation,
    { nodeViewMode },
  );
  const { sourcePosition, targetPosition } = getOrientationHandles(orientation);

  const positionOf = (id: string) =>
    readLockedPosition(preservedPositions, id) ?? autoPositions[id] ?? { x: 0, y: 0 };

  const nodes: FlowchartNode[] = [
    {
      id: FLOWCHART_START_NODE_ID,
      type: 'boundary',
      position: positionOf(FLOWCHART_START_NODE_ID),
      width: FLOWCHART_BOUNDARY_WIDTH,
      height: FLOWCHART_BOUNDARY_HEIGHT,
      sourcePosition,
      targetPosition,
      draggable: true,
      selectable: true,
      deletable: false,
      data: {
        kind: 'start',
        label: 'Start Flow',
        subtitle: 'Titik awal alur wawancara. Klik ikon Putar untuk Flow It.',
        orientation,
        nodeViewMode,
      },
    },
  ];

  draft.questions.forEach((q, idx) => {
    const hasDetachedOutgoing =
      q.type === 'open' ? !q.next.trim() : !q.positiveNext.trim() || !q.negativeNext.trim();
    const cardHeight =
      nodeViewMode === 'simple'
        ? estimateSimpleQuestionCardHeight(q.prompt)
        : FLOWCHART_QUESTION_HEIGHT;
    nodes.push({
      id: q.id,
      type: 'question',
      position: positionOf(q.id),
      width: FLOWCHART_QUESTION_WIDTH,
      height: cardHeight,
      sourcePosition,
      targetPosition,
      data: {
        question: q,
        orderNumber: idx + 1,
        totalQuestions: draft.questions.length,
        promptPreview: truncateLabel(q.prompt),
        targetSummary: buildTargetSummary(q, indexById),
        unreachable: !reachable.has(q.id),
        hasDetachedOutgoing,
        orientation,
        nodeViewMode,
      },
    });
  });

  nodes.push({
    id: END_NODE_ID,
    type: 'boundary',
    position: positionOf(END_NODE_ID),
    width: FLOWCHART_BOUNDARY_WIDTH,
    height: FLOWCHART_BOUNDARY_HEIGHT,
    sourcePosition,
    targetPosition,
    draggable: true,
    selectable: true,
    deletable: false,
    data: {
      kind: 'end',
      label: 'End Flow',
      subtitle: 'Titik akhir alur wawancara.',
      orientation,
      nodeViewMode,
    },
  });

  const edges: FlowchartEdge[] = [];
  const startId = resolveDraftStartId(draft);
  const edgeColors = resolveFlowchartEdgeColors(draft.flowchartEdgeColors);

  if (startId && (byId.has(startId) || startId === END_NODE_ID)) {
    edges.push(
      makeEdge({
        id: `edge:${FLOWCHART_START_NODE_ID}:start`,
        source: FLOWCHART_START_NODE_ID,
        sourceHandle: 'start',
        target: startId,
        strokeColor: edgeColors.start,
        orientation,
        arrowStyle,
        edgePattern,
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
            strokeColor: q.disabled ? edgeColors.disabled : edgeColors.next,
            orientation,
            arrowStyle,
            edgePattern,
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
          strokeColor: q.disabled ? edgeColors.disabled : edgeColors.positiveNext,
          orientation,
          arrowStyle,
          edgePattern,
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
          strokeColor: q.disabled ? edgeColors.disabled : edgeColors.negativeNext,
          orientation,
          arrowStyle,
          edgePattern,
          animated: edgeAnimated,
          disabled: Boolean(q.disabled),
        }),
      );
    }
  }

  // Spread converging target lanes along the axis perpendicular to flow direction.
  const coordByNodeId = new Map(
    nodes.map((n) => [n.id, orientation === 'vertical' ? n.position.x : n.position.y] as const),
  );
  const incomingGroups = new Map<string, FlowchartEdge[]>();
  for (const edge of edges) {
    const group = incomingGroups.get(edge.target) ?? [];
    group.push(edge);
    incomingGroups.set(edge.target, group);
  }
  for (const group of incomingGroups.values()) {
    if (group.length <= 1) continue;
    group.sort((a, b) => (coordByNodeId.get(a.source) ?? 0) - (coordByNodeId.get(b.source) ?? 0));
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

  return { nodes, edges, rankById };
}
