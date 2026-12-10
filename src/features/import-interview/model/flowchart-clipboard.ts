import { FLOWCHART_SIMULATION_CONFIG } from '@/shared/config';
import type { FlowchartNodePositions } from '@/entities/interview';
import {
  END_NODE_ID,
  nextAvailableQuestionId,
  type BuilderQuestion,
  type InterviewBuilderDraft,
} from './builder';
import type { FlowchartWorkspaceSnapshot } from './flowchart-diff';
import { computeArrangedFlowchartLayout } from './flowchart-layout-engine';

export interface FlowchartClipboardItem {
  readonly question: BuilderQuestion;
  readonly relativePosition: { readonly x: number; readonly y: number };
}

export interface FlowchartClipboardPayload {
  readonly items: readonly FlowchartClipboardItem[];
  readonly originAnchor: { readonly x: number; readonly y: number };
  readonly pasteCount: number;
}

function roundCoord(value: number): number {
  return Math.round(value * 100) / 100;
}

function resolveSnapshotNodePositions(snapshot: FlowchartWorkspaceSnapshot): FlowchartNodePositions {
  const arranged = computeArrangedFlowchartLayout(snapshot.draft, snapshot.orientation).positions;
  return {
    ...arranged,
    ...snapshot.positions,
  };
}

/**
 * Copies selected question nodes (ignoring synthetic Start/End boundaries) alongside their
 * relative geometry so Paste and Duplicate reconstruct the selected subgraph cleanly.
 */
export function createFlowchartClipboard(
  snapshot: FlowchartWorkspaceSnapshot,
  selectedQuestionIds: readonly string[],
): FlowchartClipboardPayload | null {
  if (selectedQuestionIds.length === 0) return null;
  const selectedSet = new Set(selectedQuestionIds);
  const picked = snapshot.draft.questions.filter((q) => selectedSet.has(q.id));
  if (picked.length === 0) return null;

  const resolvedPositions = resolveSnapshotNodePositions(snapshot);
  const rawPoints = picked.map((q) => resolvedPositions[q.id] ?? { x: 0, y: 0 });
  const minX = Math.min(...rawPoints.map((pt) => pt.x));
  const minY = Math.min(...rawPoints.map((pt) => pt.y));

  return {
    items: picked.map((question, idx) => {
      const pt = rawPoints[idx]!;
      return {
        question,
        relativePosition: {
          x: roundCoord(pt.x - minX),
          y: roundCoord(pt.y - minY),
        },
      };
    }),
    originAnchor: { x: roundCoord(minX), y: roundCoord(minY) },
    pasteCount: 0,
  };
}

function remapClipboardTarget(
  targetId: string,
  oldToNewId: ReadonlyMap<string, string>,
  validTargets: ReadonlySet<string>,
): string {
  const mapped = oldToNewId.get(targetId);
  if (mapped) return mapped;
  if (targetId === END_NODE_ID || validTargets.has(targetId)) {
    return targetId;
  }
  return '';
}

/**
 * Instantiates cloned question nodes from a clipboard payload with fresh sequential IDs,
 * remapped internal subgraph edges, and cleanly offset canvas coordinates.
 */
export function cloneQuestionsFromClipboard(
  current: FlowchartWorkspaceSnapshot,
  clipboard: FlowchartClipboardPayload,
  offsetMultiplier?: number,
): { snapshot: FlowchartWorkspaceSnapshot; createdIds: string[] } | null {
  if (clipboard.items.length === 0) return null;

  const multiplier = Math.max(1, offsetMultiplier ?? clipboard.pasteCount + 1);
  const offsetPx = multiplier * FLOWCHART_SIMULATION_CONFIG.PASTE_OFFSET_PX;

  const allocatedQuestions: BuilderQuestion[] = [...current.draft.questions];
  const oldToNewId = new Map<string, string>();
  const clonedEntries: Array<{
    newId: string;
    source: BuilderQuestion;
    position: { x: number; y: number };
  }> = [];

  for (const item of clipboard.items) {
    const newId = nextAvailableQuestionId(allocatedQuestions);
    const placeholder: BuilderQuestion = {
      ...item.question,
      id: newId,
    };
    allocatedQuestions.push(placeholder);
    oldToNewId.set(item.question.id, newId);
    clonedEntries.push({
      newId,
      source: item.question,
      position: {
        x: roundCoord(clipboard.originAnchor.x + item.relativePosition.x + offsetPx),
        y: roundCoord(clipboard.originAnchor.y + item.relativePosition.y + offsetPx),
      },
    });
  }

  const validTargets = new Set(allocatedQuestions.map((q) => q.id));
  const nextPositions: FlowchartNodePositions = { ...current.positions };
  const builtClones: BuilderQuestion[] = clonedEntries.map(({ newId, source, position }) => {
    nextPositions[newId] = position;
    if (source.type === 'open') {
      return {
        ...source,
        id: newId,
        next: remapClipboardTarget(source.next, oldToNewId, validTargets),
      };
    }
    return {
      ...source,
      id: newId,
      positiveNext: remapClipboardTarget(source.positiveNext, oldToNewId, validTargets),
      negativeNext: remapClipboardTarget(source.negativeNext, oldToNewId, validTargets),
    };
  });

  const nextDraft: InterviewBuilderDraft = {
    ...current.draft,
    questions: [...current.draft.questions, ...builtClones],
  };

  return {
    snapshot: {
      ...current,
      draft: nextDraft,
      positions: nextPositions,
    },
    createdIds: clonedEntries.map((entry) => entry.newId),
  };
}

/**
 * Nudges selected node coordinates atomically inside a single snapshot history step.
 */
export function nudgeFlowchartPositions(
  current: FlowchartWorkspaceSnapshot,
  nodeIds: readonly string[],
  dx: number,
  dy: number,
): FlowchartWorkspaceSnapshot {
  if (nodeIds.length === 0 || (dx === 0 && dy === 0)) return current;
  const resolved = resolveSnapshotNodePositions(current);
  const nextPositions: FlowchartNodePositions = { ...current.positions };
  let changed = false;

  for (const id of nodeIds) {
    const base = resolved[id];
    if (!base) continue;
    nextPositions[id] = {
      x: roundCoord(base.x + dx),
      y: roundCoord(base.y + dy),
    };
    changed = true;
  }

  if (!changed) return current;

  return {
    ...current,
    positions: nextPositions,
  };
}
