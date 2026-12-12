import {
  QUESTION_NODE_COLOR_REGEX,
  type FlowchartEdgeColorsConfig,
  type FlowchartNodePositions,
} from '@/entities/interview';
import { FLOWCHART_SIMULATION_CONFIG } from '@/shared/config';
import { countRecordFieldChanges } from '@/shared/model';
import type { BuilderQuestion, InterviewBuilderDraft } from './builder';
import { buildBuilderUnsavedChangesReport } from './builder-unsaved-diff';

export function normalizeFlowchartEdgeColors(
  raw?: FlowchartEdgeColorsConfig,
): FlowchartEdgeColorsConfig | undefined {
  if (!raw) return undefined;
  const cleaned: FlowchartEdgeColorsConfig = {};
  const keys = ['start', 'next', 'positiveNext', 'negativeNext', 'disabled'] as const;
  for (const key of keys) {
    const val = raw[key]?.trim().toLowerCase();
    if (val && QUESTION_NODE_COLOR_REGEX.test(val)) {
      cleaned[key] = val;
    }
  }
  return Object.keys(cleaned).length > 0 ? cleaned : undefined;
}

export function normalizeFlowchartPositions(
  raw?: FlowchartNodePositions,
): FlowchartNodePositions | undefined {
  if (!raw) return undefined;
  const cleaned: FlowchartNodePositions = {};
  for (const [id, pt] of Object.entries(raw)) {
    const key = id.trim();
    if (!key || !pt || !Number.isFinite(pt.x) || !Number.isFinite(pt.y)) continue;
    cleaned[key] = {
      x: Math.round(pt.x * 100) / 100,
      y: Math.round(pt.y * 100) / 100,
    };
  }
  return Object.keys(cleaned).length > 0 ? cleaned : undefined;
}

export const END_NODE_ID = 'selesai';

export function withQuestionActiveState(
  question: BuilderQuestion,
  active: boolean,
): BuilderQuestion {
  const next = { ...question };
  if (active) {
    delete next.disabled;
    return next;
  }
  return { ...next, disabled: true };
}

export function formatQuestionTargetLabel(
  questions: readonly BuilderQuestion[],
  targetId: string,
): string {
  if (!targetId.trim()) return 'Belum terhubung';
  if (targetId === END_NODE_ID) return 'Selesai (Halaman Terima Kasih)';
  const idx = questions.findIndex((q) => q.id === targetId);
  if (idx === -1) return 'Belum terhubung';
  const preview = questions[idx]?.prompt.trim() || '(Belum ditulis)';
  return `#${idx + 1}: ${preview.slice(0, 36)}${preview.length > 36 ? '…' : ''}`;
}

export function patchBuilderQuestionAtIndex(
  questions: readonly BuilderQuestion[],
  index: number,
  patch: Partial<BuilderQuestion>,
): BuilderQuestion[] {
  return questions.map((item, i) => {
    if (i !== index) return item;
    const merged = { ...item, ...patch } as BuilderQuestion;
    return patch.disabled === undefined && 'disabled' in patch
      ? withQuestionActiveState(merged, true)
      : merged;
  });
}

export function removeBuilderQuestionsByIds<
  T extends Pick<InterviewBuilderDraft, 'startId' | 'questions'>,
>(draft: T, questionIds: ReadonlySet<string>): T {
  if (questionIds.size === 0) return draft;
  const remaining = draft.questions.filter((q) => !questionIds.has(q.id));
  if (remaining.length === draft.questions.length || remaining.length < 1) {
    return draft;
  }

  const nextQuestions = remaining.map((q) => {
    if (q.type === 'open') {
      return questionIds.has(q.next) ? { ...q, next: '' } : q;
    }
    const nextPos = questionIds.has(q.positiveNext) ? '' : q.positiveNext;
    const nextNeg = questionIds.has(q.negativeNext) ? '' : q.negativeNext;
    return nextPos === q.positiveNext && nextNeg === q.negativeNext
      ? q
      : { ...q, positiveNext: nextPos, negativeNext: nextNeg };
  });

  const nextStartId =
    draft.startId && questionIds.has(draft.startId) ? '' : draft.startId;

  return {
    ...draft,
    startId: nextStartId,
    questions: nextQuestions,
  };
}

export function removeBuilderQuestionAtIndex<
  T extends Pick<InterviewBuilderDraft, 'startId' | 'questions'>,
>(
  draft: T,
  index: number,
  options?: { relinkPolicy?: 'bridge' | 'detach' },
): T {
  if (draft.questions.length <= 1) return draft;
  const removed = draft.questions[index];
  if (!removed) return draft;
  const policy = options?.relinkPolicy ?? 'bridge';
  if (policy === 'detach') {
    return removeBuilderQuestionsByIds(draft, new Set([removed.id]));
  }
  const fallbackNext = draft.questions[index + 1]?.id ?? END_NODE_ID;
  const nextQuestions = draft.questions
    .filter((_, i) => i !== index)
    .map((q) => {
      if (q.type === 'open') {
        return { ...q, next: q.next === removed.id ? fallbackNext : q.next };
      }
      return {
        ...q,
        positiveNext: q.positiveNext === removed.id ? fallbackNext : q.positiveNext,
        negativeNext: q.negativeNext === removed.id ? fallbackNext : q.negativeNext,
      };
    });

  const nextStartId =
    draft.startId === removed.id
      ? fallbackNext !== END_NODE_ID
        ? fallbackNext
        : nextQuestions[0]?.id
      : draft.startId;

  return {
    ...draft,
    startId: nextStartId,
    questions: nextQuestions,
  };
}

export function nextAvailableQuestionId(questions: BuilderQuestion[]): string {
  const existing = new Set(questions.map((q) => q.id));
  let idx = questions.length + 1;
  while (existing.has(`p${idx}`)) {
    idx += 1;
  }
  return `p${idx}`;
}

export function countInterviewBuilderUnsavedChanges(params: {
  baselineDraft: InterviewBuilderDraft;
  currentDraft: InterviewBuilderDraft;
  baselineDestIds: readonly string[];
  currentDestIds: readonly string[];
}): number {
  return buildBuilderUnsavedChangesReport(params).totalCount;
}

/**
 * Returns question IDs modified, newly added, or repositioned relative to the active
 * browser session baseline, ignoring array-index shifts caused by neighbors.
 */
export function collectSessionEditedQuestionIds(params: {
  baselineQuestions: readonly BuilderQuestion[];
  currentQuestions: readonly BuilderQuestion[];
  baselinePositions?: FlowchartNodePositions;
  currentPositions?: FlowchartNodePositions;
}): Set<string> {
  const { baselineQuestions, currentQuestions, baselinePositions, currentPositions } = params;
  const baselineById = new Map(baselineQuestions.map((q) => [q.id, q] as const));
  const edited = new Set<string>();

  for (const q of currentQuestions) {
    const prev = baselineById.get(q.id);
    if (!prev) {
      edited.add(q.id);
      continue;
    }
    if (
      countRecordFieldChanges(
        prev as unknown as Record<string, unknown>,
        q as unknown as Record<string, unknown>,
      ) > 0
    ) {
      edited.add(q.id);
      continue;
    }
    if (baselinePositions && currentPositions) {
      const prevPt = baselinePositions[q.id];
      const currPt = currentPositions[q.id];
      if (
        prevPt &&
        currPt &&
        Math.hypot(prevPt.x - currPt.x, prevPt.y - currPt.y) >
          FLOWCHART_SIMULATION_CONFIG.POSITION_DIFF_THRESHOLD_PX
      ) {
        edited.add(q.id);
      }
    }
  }

  return edited;
}
