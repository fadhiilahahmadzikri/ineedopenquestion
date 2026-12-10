import { Position } from '@xyflow/react';
import type { FlowchartNodePositions, FlowchartOrientation } from '@/entities/interview';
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

const HORIZONTAL_METRICS = {
  colStride: 328,
  rowStride: 120,
  boundaryLeadGap: 96,
  unreachableGap: 60,
  clearance: 24,
} as const;

const VERTICAL_METRICS = {
  colStride: 272,
  rowStride: 172,
  boundaryLeadGap: 88,
  unreachableGap: 64,
  clearance: 28,
} as const;

interface NodeDimensions {
  width: number;
  height: number;
}

export function getFlowchartNodeBoxDimensions(nodeId: string): NodeDimensions {
  if (nodeId === FLOWCHART_START_NODE_ID || nodeId === END_NODE_ID) {
    return { width: FLOWCHART_BOUNDARY_WIDTH, height: FLOWCHART_BOUNDARY_HEIGHT };
  }
  return { width: FLOWCHART_QUESTION_WIDTH, height: FLOWCHART_QUESTION_HEIGHT };
}

export function getOrientationHandles(orientation: FlowchartOrientation): {
  sourcePosition: Position;
  targetPosition: Position;
} {
  return orientation === 'vertical'
    ? { sourcePosition: Position.Bottom, targetPosition: Position.Top }
    : { sourcePosition: Position.Right, targetPosition: Position.Left };
}

function getOutgoingTargets(question: BuilderQuestion): string[] {
  if (question.type === 'open') return [question.next];
  return [question.positiveNext, question.negativeNext];
}

export function computeQuestionDagLayers(
  draft: InterviewBuilderDraft,
  byId: ReadonlyMap<string, BuilderQuestion>,
): { layerById: Map<string, number>; reachable: Set<string>; maxLayer: number } {
  const layerById = new Map<string, number>();
  const reachable = new Set<string>();
  const startId = resolveDraftStartId(draft);

  if (!startId || !byId.has(startId)) {
    return { layerById, reachable, maxLayer: 1 };
  }

  const queue: string[] = [startId];
  reachable.add(startId);
  layerById.set(startId, 1);

  while (queue.length > 0) {
    const id = queue.shift()!;
    const current = byId.get(id);
    if (!current) continue;
    for (const nextId of getOutgoingTargets(current)) {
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
      for (const nextId of getOutgoingTargets(q)) {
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

  let maxLayer = 1;
  for (const layer of layerById.values()) {
    maxLayer = Math.max(maxLayer, layer);
  }
  return { layerById, reachable, maxLayer };
}

function buildIncomingWeightedParents(
  questions: readonly BuilderQuestion[],
  reachable: ReadonlySet<string>,
): Map<string, Array<{ parentId: string; branchBias: number }>> {
  const incoming = new Map<string, Array<{ parentId: string; branchBias: number }>>();
  for (const q of questions) {
    if (!reachable.has(q.id)) continue;
    if (q.type === 'open') {
      if (q.next !== END_NODE_ID && reachable.has(q.next)) {
        const list = incoming.get(q.next) ?? [];
        list.push({ parentId: q.id, branchBias: 0 });
        incoming.set(q.next, list);
      }
      continue;
    }
    if (q.positiveNext !== END_NODE_ID && reachable.has(q.positiveNext)) {
      const list = incoming.get(q.positiveNext) ?? [];
      list.push({ parentId: q.id, branchBias: -0.25 });
      incoming.set(q.positiveNext, list);
    }
    if (q.negativeNext !== END_NODE_ID && reachable.has(q.negativeNext)) {
      const list = incoming.get(q.negativeNext) ?? [];
      list.push({ parentId: q.id, branchBias: 0.25 });
      incoming.set(q.negativeNext, list);
    }
  }
  return incoming;
}

function orderBucketsWithBarycenter(
  buckets: Map<number, BuilderQuestion[]>,
  maxLayer: number,
  questions: readonly BuilderQuestion[],
  reachable: ReadonlySet<string>,
): void {
  const indexById = new Map(questions.map((q, idx) => [q.id, idx] as const));
  const incoming = buildIncomingWeightedParents(questions, reachable);
  const slotById = new Map<string, number>();

  for (let layer = 1; layer <= maxLayer; layer += 1) {
    const list = buckets.get(layer) ?? [];
    list.forEach((q, idx) => slotById.set(q.id, idx));
  }

  // Two forward-backward barycenter sweeps minimize crossing edges across branching trees.
  for (let sweep = 0; sweep < 2; sweep += 1) {
    for (let layer = 2; layer <= maxLayer; layer += 1) {
      const list = buckets.get(layer);
      if (!list || list.length <= 1) continue;
      list.sort((a, b) => {
        const score = (id: string) => {
          const parents = incoming.get(id);
          if (!parents || parents.length === 0) return indexById.get(id) ?? 0;
          const total = parents.reduce(
            (sum, p) => sum + (slotById.get(p.parentId) ?? 0) + p.branchBias,
            0,
          );
          return total / parents.length;
        };
        const diff = score(a.id) - score(b.id);
        return Math.abs(diff) > 0.001 ? diff : (indexById.get(a.id) ?? 0) - (indexById.get(b.id) ?? 0);
      });
      list.forEach((q, idx) => slotById.set(q.id, idx));
    }

    for (let layer = maxLayer - 1; layer >= 1; layer -= 1) {
      const list = buckets.get(layer);
      if (!list || list.length <= 1) continue;
      list.sort((a, b) => {
        const childScore = (q: BuilderQuestion) => {
          const targets = getOutgoingTargets(q).filter((t) => t !== END_NODE_ID && slotById.has(t));
          if (targets.length === 0) return slotById.get(q.id) ?? 0;
          const total = targets.reduce((sum, t) => sum + (slotById.get(t) ?? 0), 0);
          return total / targets.length;
        };
        const diff = childScore(a) - childScore(b);
        return Math.abs(diff) > 0.001 ? diff : (slotById.get(a.id) ?? 0) - (slotById.get(b.id) ?? 0);
      });
      list.forEach((q, idx) => slotById.set(q.id, idx));
    }
  }
}

export function doesRectOverlapAny(
  id: string,
  candidate: { x: number; y: number },
  existing: FlowchartNodePositions,
  clearance: number,
): boolean {
  const dim = getFlowchartNodeBoxDimensions(id);
  for (const [otherId, otherPos] of Object.entries(existing)) {
    if (otherId === id) continue;
    const otherDim = getFlowchartNodeBoxDimensions(otherId);
    const separated =
      candidate.x + dim.width + clearance <= otherPos.x ||
      otherPos.x + otherDim.width + clearance <= candidate.x ||
      candidate.y + dim.height + clearance <= otherPos.y ||
      otherPos.y + otherDim.height + clearance <= candidate.y;
    if (!separated) return true;
  }
  return false;
}

export function resolveNonOverlappingPosition(
  id: string,
  preferred: { x: number; y: number },
  existing: FlowchartNodePositions,
  orientation: FlowchartOrientation,
): { x: number; y: number } {
  const metrics = orientation === 'vertical' ? VERTICAL_METRICS : HORIZONTAL_METRICS;
  const candidate = { x: Math.round(preferred.x), y: Math.round(preferred.y) };
  for (let step = 0; step < 30; step += 1) {
    if (!doesRectOverlapAny(id, candidate, existing, metrics.clearance)) {
      return candidate;
    }
    if (orientation === 'vertical') {
      candidate.x += metrics.colStride;
    } else {
      candidate.y += metrics.rowStride;
    }
  }
  return candidate;
}

/**
 * Computes a collision-free horizontal or vertical DAG layout minimizing crossing arrows.
 */
export function computeArrangedFlowchartLayout(
  draft: InterviewBuilderDraft,
  orientation: FlowchartOrientation = 'horizontal',
): {
  positions: FlowchartNodePositions;
  rankById: Map<string, number>;
  reachable: Set<string>;
} {
  const byId = new Map(draft.questions.map((q) => [q.id, q] as const));
  const { layerById, reachable, maxLayer } = computeQuestionDagLayers(draft, byId);

  const buckets = new Map<number, BuilderQuestion[]>();
  const unreachableQuestions: BuilderQuestion[] = [];

  for (const q of draft.questions) {
    if (!reachable.has(q.id)) {
      unreachableQuestions.push(q);
      continue;
    }
    const layer = layerById.get(q.id) ?? 1;
    const list = buckets.get(layer) ?? [];
    list.push(q);
    buckets.set(layer, list);
  }

  orderBucketsWithBarycenter(buckets, maxLayer, draft.questions, reachable);

  let maxBucketSize = 1;
  for (const list of buckets.values()) {
    maxBucketSize = Math.max(maxBucketSize, list.length);
  }

  const positions: FlowchartNodePositions = {};
  const rankById = new Map<string, number>();
  rankById.set(FLOWCHART_START_NODE_ID, 0);

  if (orientation === 'horizontal') {
    const H = HORIZONTAL_METRICS;
    const centerY = ((maxBucketSize - 1) * H.rowStride) / 2;
    positions[FLOWCHART_START_NODE_ID] = {
      x: 0,
      y: Math.round(centerY + (FLOWCHART_QUESTION_HEIGHT - FLOWCHART_BOUNDARY_HEIGHT) / 2),
    };

    for (let layer = 1; layer <= maxLayer; layer += 1) {
      const bucket = buckets.get(layer) ?? [];
      const colHeight = (bucket.length - 1) * H.rowStride;
      const startY = centerY - colHeight / 2;
      bucket.forEach((q, rowIdx) => {
        rankById.set(q.id, layer);
        positions[q.id] = {
          x: (layer - 1) * H.colStride + (FLOWCHART_BOUNDARY_WIDTH + H.boundaryLeadGap),
          y: Math.round(startY + rowIdx * H.rowStride),
        };
      });
    }

    const reachableBottomY =
      centerY + ((maxBucketSize - 1) * H.rowStride) / 2 + FLOWCHART_QUESTION_HEIGHT;

    unreachableQuestions.forEach((q, idx) => {
      rankById.set(q.id, maxLayer + 1);
      positions[q.id] = resolveNonOverlappingPosition(
        q.id,
        {
          x: idx * (FLOWCHART_QUESTION_WIDTH + 40) + (FLOWCHART_BOUNDARY_WIDTH + H.boundaryLeadGap),
          y: Math.round(reachableBottomY + H.unreachableGap),
        },
        positions,
        orientation,
      );
    });

    rankById.set(END_NODE_ID, maxLayer + 1);
    positions[END_NODE_ID] = {
      x: maxLayer * H.colStride + (FLOWCHART_BOUNDARY_WIDTH + H.boundaryLeadGap),
      y: Math.round(centerY + (FLOWCHART_QUESTION_HEIGHT - FLOWCHART_BOUNDARY_HEIGHT) / 2),
    };

    return { positions, rankById, reachable };
  }

  const V = VERTICAL_METRICS;
  const centerX = ((maxBucketSize - 1) * V.colStride) / 2;
  positions[FLOWCHART_START_NODE_ID] = {
    x: Math.round(centerX + (FLOWCHART_QUESTION_WIDTH - FLOWCHART_BOUNDARY_WIDTH) / 2),
    y: 0,
  };

  for (let layer = 1; layer <= maxLayer; layer += 1) {
    const bucket = buckets.get(layer) ?? [];
    const rowWidth = (bucket.length - 1) * V.colStride;
    const startX = centerX - rowWidth / 2;
    bucket.forEach((q, colIdx) => {
      rankById.set(q.id, layer);
      positions[q.id] = {
        x: Math.round(startX + colIdx * V.colStride),
        y: (layer - 1) * V.rowStride + (FLOWCHART_BOUNDARY_HEIGHT + V.boundaryLeadGap),
      };
    });
  }

  const reachableRightX =
    centerX + ((maxBucketSize - 1) * V.colStride) / 2 + FLOWCHART_QUESTION_WIDTH;

  unreachableQuestions.forEach((q, idx) => {
    rankById.set(q.id, maxLayer + 1);
    positions[q.id] = resolveNonOverlappingPosition(
      q.id,
      {
        x: Math.round(reachableRightX + V.unreachableGap),
        y: (FLOWCHART_BOUNDARY_HEIGHT + V.boundaryLeadGap) + idx * V.rowStride,
      },
      positions,
      orientation,
    );
  });

  rankById.set(END_NODE_ID, maxLayer + 1);
  positions[END_NODE_ID] = {
    x: Math.round(centerX + (FLOWCHART_QUESTION_WIDTH - FLOWCHART_BOUNDARY_WIDTH) / 2),
    y: maxLayer * V.rowStride + (FLOWCHART_BOUNDARY_HEIGHT + V.boundaryLeadGap),
  };

  return { positions, rankById, reachable };
}
