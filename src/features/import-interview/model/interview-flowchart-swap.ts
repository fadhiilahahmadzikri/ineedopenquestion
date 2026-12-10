import { END_NODE_ID, type BuilderQuestion, type InterviewBuilderDraft } from './builder';
import { outgoingTargetIds } from './interview-flowchart';

export function doesPathReach(
  draft: InterviewBuilderDraft,
  startId: string,
  targetId: string,
): boolean {
  if (!startId || !targetId || startId === END_NODE_ID) return false;
  if (startId === targetId) return true;
  const byId = new Map(draft.questions.map((q) => [q.id, q] as const));
  const visited = new Set<string>();
  const stack: string[] = [startId];
  while (stack.length > 0) {
    const cur = stack.pop()!;
    if (cur === targetId) return true;
    if (visited.has(cur)) continue;
    visited.add(cur);
    const q = byId.get(cur);
    if (!q) continue;
    for (const nextId of outgoingTargetIds(q)) {
      if (nextId && nextId !== END_NODE_ID && !visited.has(nextId)) {
        stack.push(nextId);
      }
    }
  }
  return false;
}

export function wouldDraftCreateCycle(draft: InterviewBuilderDraft): boolean {
  const byId = new Map(draft.questions.map((q) => [q.id, q] as const));
  const color = new Map<string, 1 | 2>();
  const visit = (id: string): boolean => {
    const state = color.get(id);
    if (state === 1) return true;
    if (state === 2) return false;
    color.set(id, 1);
    const q = byId.get(id);
    if (q) {
      for (const nextId of outgoingTargetIds(q)) {
        if (nextId && nextId !== END_NODE_ID && byId.has(nextId) && visit(nextId)) {
          return true;
        }
      }
    }
    color.set(id, 2);
    return false;
  };
  for (const q of draft.questions) {
    if (!color.has(q.id) && visit(q.id)) return true;
  }
  return false;
}

function remapQuestionTargets(
  q: BuilderQuestion,
  mapId: (id: string) => string,
): BuilderQuestion {
  if (q.type === 'open') {
    return { ...q, next: mapId(q.next) };
  }
  return {
    ...q,
    positiveNext: mapId(q.positiveNext),
    negativeNext: mapId(q.negativeNext),
  };
}

function buildMixedSwapCandidate(params: {
  draft: InterviewBuilderDraft;
  questions: readonly BuilderQuestion[];
  idxOpen: number;
  idxBin: number;
  openQ: Extract<BuilderQuestion, { type: 'open' }>;
  binQ: Extract<BuilderQuestion, { type: 'binary' }>;
  useNegativeBranch: boolean;
  mapId: (id: string) => string;
}): InterviewBuilderDraft {
  const { draft, questions, idxOpen, idxBin, openQ, binQ, useNegativeBranch, mapId } = params;
  const swappedBinTarget = useNegativeBranch ? binQ.negativeNext : binQ.positiveNext;
  const preservedBinTarget = useNegativeBranch ? binQ.positiveNext : binQ.negativeNext;
  const nextOpen: BuilderQuestion = {
    ...openQ,
    next: mapId(swappedBinTarget || preservedBinTarget),
  };
  const nextBin: BuilderQuestion = useNegativeBranch
    ? {
        ...binQ,
        positiveNext: mapId(binQ.positiveNext),
        negativeNext: mapId(openQ.next),
      }
    : {
        ...binQ,
        positiveNext: mapId(openQ.next),
        negativeNext: mapId(binQ.negativeNext),
      };

  const nextQuestions = questions.map((item, idx) => {
    if (idx === idxOpen) return nextBin;
    if (idx === idxBin) return nextOpen;
    return remapQuestionTargets(item, mapId);
  });

  return {
    ...draft,
    ...(draft.startId !== undefined ? { startId: mapId(draft.startId) } : {}),
    questions: nextQuestions,
  };
}

/**
 * Atomically swaps two question nodes across array sequence order, entry `startId`, and
 * graph topology while guarding against cycles (`V4` acyclic DAG invariant).
 */
export function swapFlowchartQuestionsGraph(
  draft: InterviewBuilderDraft,
  firstId: string,
  secondId: string,
): { ok: true; draft: InterviewBuilderDraft } | { ok: false; reason: string } {
  const idxA = draft.questions.findIndex((q) => q.id === firstId);
  const idxB = draft.questions.findIndex((q) => q.id === secondId);
  if (idxA === -1 || idxB === -1 || idxA === idxB) {
    return { ok: false, reason: 'Pilih 2 node pertanyaan yang berbeda untuk ditukar.' };
  }

  const nodeA = draft.questions[idxA]!;
  const nodeB = draft.questions[idxB]!;
  const mapId = (id: string) => (id === firstId ? secondId : id === secondId ? firstId : id);

  if (nodeA.type === nodeB.type) {
    const remappedA = remapQuestionTargets(nodeA, mapId);
    const remappedB = remapQuestionTargets(nodeB, mapId);
    const newA =
      nodeA.type === 'open' && remappedB.type === 'open'
        ? { ...nodeA, next: remappedB.next }
        : nodeA.type === 'binary' && remappedB.type === 'binary'
          ? {
              ...nodeA,
              positiveNext: remappedB.positiveNext,
              negativeNext: remappedB.negativeNext,
            }
          : nodeA;
    const newB =
      nodeB.type === 'open' && remappedA.type === 'open'
        ? { ...nodeB, next: remappedA.next }
        : nodeB.type === 'binary' && remappedA.type === 'binary'
          ? {
              ...nodeB,
              positiveNext: remappedA.positiveNext,
              negativeNext: remappedA.negativeNext,
            }
          : nodeB;

    const nextQuestions = draft.questions.map((item, idx) => {
      if (idx === idxA) return newB;
      if (idx === idxB) return newA;
      return remapQuestionTargets(item, mapId);
    });
    const nextDraft: InterviewBuilderDraft = {
      ...draft,
      ...(draft.startId !== undefined ? { startId: mapId(draft.startId) } : {}),
      questions: nextQuestions,
    };
    return wouldDraftCreateCycle(nextDraft)
      ? { ok: false, reason: 'Penukaran ditolak karena berpotensi membentuk alur melingkar.' }
      : { ok: true, draft: nextDraft };
  }

  const isAOpen = nodeA.type === 'open';
  const openQ = (isAOpen ? nodeA : nodeB) as Extract<BuilderQuestion, { type: 'open' }>;
  const binQ = (isAOpen ? nodeB : nodeA) as Extract<BuilderQuestion, { type: 'binary' }>;
  const idxOpen = isAOpen ? idxA : idxB;
  const idxBin = isAOpen ? idxB : idxA;

  const preferNeg =
    binQ.negativeNext === openQ.id ||
    (doesPathReach(draft, binQ.negativeNext, openQ.id) &&
      !doesPathReach(draft, binQ.positiveNext, openQ.id));

  for (const useNegativeBranch of [preferNeg, !preferNeg]) {
    const candidate = buildMixedSwapCandidate({
      draft,
      questions: draft.questions,
      idxOpen,
      idxBin,
      openQ,
      binQ,
      useNegativeBranch,
      mapId,
    });
    if (!wouldDraftCreateCycle(candidate)) {
      return { ok: true, draft: candidate };
    }
  }

  return {
    ok: false,
    reason: 'Penukaran dua node cabang ini akan membentuk alur melingkar (cycle).',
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
