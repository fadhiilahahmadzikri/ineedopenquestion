import {
  QUESTION_NODE_COLOR_REGEX,
  type FlowchartEdgeColorsConfig,
  type FlowchartNodePositions,
} from '@/entities/interview';
import { countRecordFieldChanges } from '@/shared/model';
import type { BuilderQuestion, InterviewBuilderDraft } from './builder';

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
  const { baselineDraft, currentDraft, baselineDestIds, currentDestIds } = params;
  const scalarKeys = (Object.keys(currentDraft) as Array<keyof InterviewBuilderDraft>).filter(
    (k) => k !== 'questions',
  );
  let changes = countRecordFieldChanges(
    baselineDraft as unknown as Record<string, unknown>,
    currentDraft as unknown as Record<string, unknown>,
    scalarKeys as string[],
  );

  const baselineById = new Map(baselineDraft.questions.map((q, idx) => [q.id, { q, idx }] as const));
  const currentIds = new Set(currentDraft.questions.map((q) => q.id));

  for (let i = 0; i < currentDraft.questions.length; i++) {
    const q = currentDraft.questions[i]!;
    const prev = baselineById.get(q.id);
    if (!prev) {
      changes += 1;
      continue;
    }
    const qChanges = countRecordFieldChanges(
      prev.q as unknown as Record<string, unknown>,
      q as unknown as Record<string, unknown>,
    );
    changes += qChanges;
    if (qChanges === 0 && prev.idx !== i) {
      changes += 1;
    }
  }

  for (const prevQ of baselineDraft.questions) {
    if (!currentIds.has(prevQ.id)) {
      changes += 1;
    }
  }

  const baseDests = new Set(baselineDestIds);
  const currDests = new Set(currentDestIds);
  for (const id of currDests) {
    if (!baseDests.has(id)) changes += 1;
  }
  for (const id of baseDests) {
    if (!currDests.has(id)) changes += 1;
  }

  return changes;
}
