import type { Connection } from '@xyflow/react';
import type { FlowchartOrientation } from '@/entities/interview';
import { END_NODE_ID, type BuilderQuestion, type InterviewBuilderDraft } from './builder';
import {
  FLOWCHART_BOUNDARY_HEIGHT,
  FLOWCHART_BOUNDARY_WIDTH,
  FLOWCHART_QUESTION_HEIGHT,
  FLOWCHART_QUESTION_WIDTH,
  FLOWCHART_START_NODE_ID,
  outgoingTargetIds,
  truncateLabel,
  type FlowchartNode,
  type FlowchartQuestionNode,
  type FlowchartSourceHandle,
} from './interview-flowchart';

export interface PendingEdgeChange {
  sourceId: string;
  sourceHandle: FlowchartSourceHandle;
  targetId: string;
}

interface FlowchartConnectionCheckOk {
  ok: true;
  change: PendingEdgeChange;
  description: string;
}

interface FlowchartConnectionCheckError {
  ok: false;
  reason: string;
}

type FlowchartConnectionCheckResult =
  | FlowchartConnectionCheckOk
  | FlowchartConnectionCheckError;

function describeSourceEndpoint(
  draft: InterviewBuilderDraft,
  change: PendingEdgeChange,
  indexById: ReadonlyMap<string, number>,
): string {
  if (change.sourceId === FLOWCHART_START_NODE_ID) {
    return 'titik Mulai';
  }
  const idx = indexById.get(change.sourceId);
  const question = idx !== undefined ? draft.questions[idx] : undefined;
  if (!question || idx === undefined) return change.sourceId;

  const title = `Pertanyaan #${idx + 1} ("${truncateLabel(question.prompt, 28)}")`;
  if (question.type === 'binary') {
    const branchLabel =
      change.sourceHandle === 'positiveNext'
        ? question.positiveLabel.trim() || 'Ya'
        : question.negativeLabel.trim() || 'Tidak';
    return `${title} cabang "${branchLabel}"`;
  }
  return title;
}

function describeTargetEndpoint(
  draft: InterviewBuilderDraft,
  targetId: string,
  indexById: ReadonlyMap<string, number>,
): string {
  if (targetId === END_NODE_ID) {
    return 'Selesai (Halaman Terima Kasih)';
  }
  const idx = indexById.get(targetId);
  const question = idx !== undefined ? draft.questions[idx] : undefined;
  if (!question || idx === undefined) return targetId;
  return `Pertanyaan #${idx + 1} ("${truncateLabel(question.prompt, 28)}")`;
}

/**
 * Checks whether connecting `sourceId[sourceHandle] -> targetId` obeys interview DAG invariants
 * (`V4` acyclic flow and non-empty start) before asking the admin to confirm.
 */
export function validateFlowchartConnection(
  draft: InterviewBuilderDraft,
  connection: Pick<Connection, 'source' | 'sourceHandle' | 'target'>,
): FlowchartConnectionCheckResult {
  const { source, target } = connection;
  if (!source || !target) {
    return { ok: false, reason: 'Koneksi tidak lengkap. Tarik dari titik sumber ke target.' };
  }
  if (target === FLOWCHART_START_NODE_ID) {
    return { ok: false, reason: 'Node Mulai hanya bisa menjadi titik awal wawancara.' };
  }
  if (source === END_NODE_ID) {
    return { ok: false, reason: 'Node Selesai adalah titik akhir dan tidak memiliki jalur keluar.' };
  }
  if (source === target) {
    return { ok: false, reason: 'Pertanyaan tidak dapat dihubungkan ke dirinya sendiri.' };
  }

  let sourceHandle: FlowchartSourceHandle;
  if (source === FLOWCHART_START_NODE_ID) {
    if (target === END_NODE_ID) {
      return {
        ok: false,
        reason: 'Alur tidak boleh menghubungkan Mulai langsung ke Selesai.',
      };
    }
    sourceHandle = 'start';
  } else {
    const sourceQ = draft.questions.find((q) => q.id === source);
    if (!sourceQ) {
      return { ok: false, reason: 'Pertanyaan asal tidak ditemukan.' };
    }
    if (sourceQ.type === 'open') {
      sourceHandle = 'next';
    } else if (
      connection.sourceHandle === 'positiveNext' ||
      connection.sourceHandle === 'negativeNext'
    ) {
      sourceHandle = connection.sourceHandle;
    } else {
      sourceHandle = 'positiveNext';
    }
  }

  const candidateChange: PendingEdgeChange = {
    sourceId: source,
    sourceHandle,
    targetId: target,
  };

  if (source !== FLOWCHART_START_NODE_ID && target !== END_NODE_ID) {
    const nextDraft = applyFlowchartEdgeChange(draft, candidateChange);
    const byId = new Map(nextDraft.questions.map((q) => [q.id, q] as const));
    const visited = new Set<string>();
    const stack: string[] = [target];
    while (stack.length > 0) {
      const cur = stack.pop()!;
      if (cur === source) {
        return {
          ok: false,
          reason: 'Koneksi ditolak: alur wawancara tidak boleh membentuk lingkaran (cycle).',
        };
      }
      if (visited.has(cur)) continue;
      visited.add(cur);
      const q = byId.get(cur);
      if (!q) continue;
      for (const nextId of outgoingTargetIds(q)) {
        if (nextId !== END_NODE_ID && !visited.has(nextId)) {
          stack.push(nextId);
        }
      }
    }
  }

  const indexById = new Map(draft.questions.map((q, idx) => [q.id, idx] as const));
  const sourceDesc = describeSourceEndpoint(draft, candidateChange, indexById);
  const targetDesc = describeTargetEndpoint(draft, target, indexById);

  return {
    ok: true,
    change: candidateChange,
    description: `Hubungkan ${sourceDesc} ke ${targetDesc}?`,
  };
}

/**
 * Immutably applies a validated edge rewiring to the editable draft.
 */
export function applyFlowchartEdgeChange(
  draft: InterviewBuilderDraft,
  change: PendingEdgeChange,
): InterviewBuilderDraft {
  if (change.sourceHandle === 'start' && change.sourceId === FLOWCHART_START_NODE_ID) {
    return {
      ...draft,
      startId: change.targetId,
    };
  }

  return {
    ...draft,
    questions: draft.questions.map((q) => {
      if (q.id !== change.sourceId) return q;
      if (q.type === 'open') {
        return { ...q, next: change.targetId };
      }
      if (change.sourceHandle === 'positiveNext') {
        return { ...q, positiveNext: change.targetId };
      }
      return { ...q, negativeNext: change.targetId };
    }),
  };
}

/**
 * Swaps two questions' positions in `questions` while preserving IDs and routing targets.
 */
export function swapQuestionsOrder(
  questions: readonly BuilderQuestion[],
  sourceId: string,
  targetId: string,
): BuilderQuestion[] {
  const sourceIdx = questions.findIndex((q) => q.id === sourceId);
  const targetIdx = questions.findIndex((q) => q.id === targetId);
  if (sourceIdx === -1 || targetIdx === -1 || sourceIdx === targetIdx) {
    return [...questions];
  }

  const next = [...questions];
  const a = next[sourceIdx]!;
  const b = next[targetIdx]!;
  next[sourceIdx] = b;
  next[targetIdx] = a;
  return next;
}

/**
 * Detects if a dragged question node overlaps another question node tightly enough to propose
 * swapping question order via context menu.
 */
export function findOverlappingQuestionNode(
  draggedNode: FlowchartNode,
  allNodes: readonly FlowchartNode[],
): FlowchartQuestionNode | null {
  if (draggedNode.type !== 'question') return null;

  const dw = draggedNode.measured?.width ?? draggedNode.width ?? FLOWCHART_QUESTION_WIDTH;
  const dh = draggedNode.measured?.height ?? draggedNode.height ?? FLOWCHART_QUESTION_HEIGHT;
  const dragCx = draggedNode.position.x + dw / 2;
  const dragCy = draggedNode.position.y + dh / 2;

  let best: FlowchartQuestionNode | null = null;
  let bestDistance = Infinity;

  for (const candidate of allNodes) {
    if (candidate.type !== 'question' || candidate.id === draggedNode.id) continue;
    const cw = candidate.measured?.width ?? candidate.width ?? FLOWCHART_QUESTION_WIDTH;
    const ch = candidate.measured?.height ?? candidate.height ?? FLOWCHART_QUESTION_HEIGHT;

    const padX = 12;
    const padY = 12;
    const insideX =
      dragCx >= candidate.position.x - padX && dragCx <= candidate.position.x + cw + padX;
    const insideY =
      dragCy >= candidate.position.y - padY && dragCy <= candidate.position.y + ch + padY;
    if (!insideX || !insideY) continue;

    const candCx = candidate.position.x + cw / 2;
    const candCy = candidate.position.y + ch / 2;
    const dist = Math.hypot(dragCx - candCx, dragCy - candCy);
    if (dist < bestDistance) {
      bestDistance = dist;
      best = candidate;
    }
  }

  return best;
}

export function getFlowchartNodeDimensions(node: FlowchartNode): {
  width: number;
  height: number;
} {
  const defaultWidth =
    node.type === 'boundary' ? FLOWCHART_BOUNDARY_WIDTH : FLOWCHART_QUESTION_WIDTH;
  const defaultHeight =
    node.type === 'boundary' ? FLOWCHART_BOUNDARY_HEIGHT : FLOWCHART_QUESTION_HEIGHT;
  return {
    width: node.measured?.width ?? node.width ?? defaultWidth,
    height: node.measured?.height ?? node.height ?? defaultHeight,
  };
}

/**
 * Resolves the absolute flow coordinate of an edge's source handle for live drag previewing.
 */
export function resolveFlowchartEdgeSourcePoint(
  sourceNode: FlowchartNode,
  sourceHandle?: string | null,
  orientation: FlowchartOrientation = 'horizontal',
): { x: number; y: number } {
  const { width, height } = getFlowchartNodeDimensions(sourceNode);
  if (orientation === 'vertical') {
    let xRatio = 0.5;
    if (sourceNode.type === 'question' && sourceNode.data.question.type === 'binary') {
      xRatio = sourceHandle === 'negativeNext' ? 0.66 : 0.34;
    }
    return {
      x: sourceNode.position.x + width * xRatio,
      y: sourceNode.position.y + height,
    };
  }
  let yRatio = 0.5;
  if (sourceNode.type === 'question' && sourceNode.data.question.type === 'binary') {
    yRatio = sourceHandle === 'negativeNext' ? 0.68 : 0.32;
  }
  return {
    x: sourceNode.position.x + width,
    y: sourceNode.position.y + height * yRatio,
  };
}

/**
 * Finds the flowchart node whose generous padded card area contains the flow-space cursor.
 */
export function findFlowchartNodeAtPoint(
  point: { x: number; y: number },
  allNodes: readonly FlowchartNode[],
  excludeNodeId?: string | null,
): FlowchartNode | null {
  const pad = 10;
  for (const node of allNodes) {
    if (excludeNodeId && node.id === excludeNodeId) continue;
    const { width, height } = getFlowchartNodeDimensions(node);
    if (
      point.x >= node.position.x - pad &&
      point.x <= node.position.x + width + pad &&
      point.y >= node.position.y - pad &&
      point.y <= node.position.y + height + pad
    ) {
      return node;
    }
  }
  return null;
}
