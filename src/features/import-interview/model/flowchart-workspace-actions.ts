import type { FlowchartOrientation } from '@/entities/interview';
import {
  createEmptyBuilderDraft,
  END_NODE_ID,
  nextAvailableQuestionId,
  patchBuilderQuestionAtIndex,
  removeBuilderQuestionAtIndex,
  slugifyTitle,
  type BuilderQuestion,
  type InterviewBuilderDraft,
} from './builder';
import type { FlowchartWorkspaceSnapshot } from './flowchart-diff';
import {
  computeArrangedFlowchartLayout,
  FLOWCHART_QUESTION_HEIGHT,
  FLOWCHART_QUESTION_WIDTH,
  resolveNonOverlappingPosition,
} from './flowchart-layout-engine';

export interface CreateVisualNodeInput {
  prompt: string;
  mode: 'open' | 'binary';
  needsAudio: boolean;
  promptAudioUrl?: string;
  promptAudioSrt?: string;
  promptAudioCacheKey?: string;
  positiveLabel?: string;
  positiveNext?: string;
  negativeLabel?: string;
  negativeNext?: string;
  afterNodeId?: string;
}

export function buildBlankWorkspaceSnapshot(customTitle?: string): FlowchartWorkspaceSnapshot {
  const baseDraft = createEmptyBuilderDraft();
  const trimmedTitle = customTitle?.trim() || '';
  const seededDraft: InterviewBuilderDraft = {
    ...baseDraft,
    ...(trimmedTitle
      ? { title: trimmedTitle, slug: slugifyTitle(trimmedTitle) }
      : {}),
  };
  const arranged = computeArrangedFlowchartLayout(seededDraft, 'horizontal');
  return {
    draft: seededDraft,
    positions: arranged.positions,
    orientation: 'horizontal',
    arrowStyle: 'orthogonal',
  };
}

export function computeRearrangedSnapshot(
  current: FlowchartWorkspaceSnapshot,
  nextOrientation?: FlowchartOrientation,
): FlowchartWorkspaceSnapshot {
  const orientation = nextOrientation ?? current.orientation;
  const { positions } = computeArrangedFlowchartLayout(current.draft, orientation);
  return {
    ...current,
    orientation,
    positions,
  };
}

export function appendVisualNodeToSnapshot(
  current: FlowchartWorkspaceSnapshot,
  input: CreateVisualNodeInput,
): { snapshot: FlowchartWorkspaceSnapshot; createdId: string } {
  const questions = current.draft.questions;
  const newId = nextAvailableQuestionId(questions);
  const tailQuestion =
    (input.afterNodeId
      ? questions.find((q) => q.id === input.afterNodeId)
      : undefined) ?? questions[questions.length - 1];

  const updatedPrev = questions.map((q) => {
    if (!tailQuestion || q.id !== tailQuestion.id) return q;
    if (q.type === 'open' && q.next === END_NODE_ID) {
      return { ...q, next: newId };
    }
    if (q.type === 'binary' && input.afterNodeId && q.positiveNext === END_NODE_ID) {
      return { ...q, positiveNext: newId };
    }
    return q;
  });

  const audioUrl = input.needsAudio ? (input.promptAudioUrl?.trim() ?? '') : '';
  const added: BuilderQuestion =
    input.mode === 'open'
      ? {
          id: newId,
          type: 'open',
          prompt: input.prompt.trim(),
          helper: '',
          promptAudioUrl: audioUrl,
          ...(audioUrl && input.promptAudioSrt ? { promptAudioSrt: input.promptAudioSrt } : {}),
          ...(audioUrl && input.promptAudioCacheKey
            ? { promptAudioCacheKey: input.promptAudioCacheKey }
            : {}),
          optional: false,
          maxAnswerSeconds: current.draft.defaultMaxAnswerSeconds,
          next: END_NODE_ID,
        }
      : {
          id: newId,
          type: 'binary',
          prompt: input.prompt.trim(),
          helper: '',
          promptAudioUrl: audioUrl,
          ...(audioUrl && input.promptAudioSrt ? { promptAudioSrt: input.promptAudioSrt } : {}),
          ...(audioUrl && input.promptAudioCacheKey
            ? { promptAudioCacheKey: input.promptAudioCacheKey }
            : {}),
          positiveLabel: input.positiveLabel?.trim() || 'Ya',
          positiveNext: input.positiveNext || END_NODE_ID,
          negativeLabel: input.negativeLabel?.trim() || 'Tidak',
          negativeNext: input.negativeNext || END_NODE_ID,
        };

  const nextDraft: InterviewBuilderDraft = {
    ...current.draft,
    questions: [...updatedPrev, added],
  };

  const arrangedBase = computeArrangedFlowchartLayout(nextDraft, current.orientation);
  const existingLocked = { ...current.positions };
  const hasLocked = Object.keys(existingLocked).length > 0;
  let nextPositions = arrangedBase.positions;

  if (hasLocked) {
    const parentPos = tailQuestion ? existingLocked[tailQuestion.id] : undefined;
    const preferredPos = parentPos
      ? current.orientation === 'vertical'
        ? { x: parentPos.x, y: parentPos.y + FLOWCHART_QUESTION_HEIGHT + 96 }
        : { x: parentPos.x + FLOWCHART_QUESTION_WIDTH + 104, y: parentPos.y }
      : arrangedBase.positions[newId] ?? { x: 240, y: 120 };

    const newPos = resolveNonOverlappingPosition(
      newId,
      preferredPos,
      existingLocked,
      current.orientation,
    );
    const endPos = resolveNonOverlappingPosition(
      END_NODE_ID,
      current.orientation === 'vertical'
        ? { x: newPos.x + 46, y: newPos.y + FLOWCHART_QUESTION_HEIGHT + 88 }
        : { x: newPos.x + FLOWCHART_QUESTION_WIDTH + 96, y: newPos.y + 16 },
      { ...existingLocked, [newId]: newPos },
      current.orientation,
    );
    nextPositions = {
      ...arrangedBase.positions,
      ...existingLocked,
      [newId]: newPos,
      [END_NODE_ID]: endPos,
    };
  }

  return {
    createdId: newId,
    snapshot: {
      ...current,
      draft: nextDraft,
      positions: nextPositions,
    },
  };
}

export function patchSnapshotQuestionById(
  current: FlowchartWorkspaceSnapshot,
  questionId: string,
  patch: Partial<BuilderQuestion>,
): FlowchartWorkspaceSnapshot {
  const idx = current.draft.questions.findIndex((q) => q.id === questionId);
  if (idx < 0) return current;
  return {
    ...current,
    draft: {
      ...current.draft,
      questions: patchBuilderQuestionAtIndex(current.draft.questions, idx, patch),
    },
  };
}

export function removeSnapshotQuestionById(
  current: FlowchartWorkspaceSnapshot,
  questionId: string,
): { snapshot: FlowchartWorkspaceSnapshot; removedOrder: number } | null {
  const idx = current.draft.questions.findIndex((q) => q.id === questionId);
  if (idx === -1 || current.draft.questions.length <= 1) return null;
  const nextPositions = { ...current.positions };
  delete nextPositions[questionId];
  return {
    removedOrder: idx + 1,
    snapshot: {
      ...current,
      positions: nextPositions,
      draft: removeBuilderQuestionAtIndex(current.draft, idx),
    },
  };
}
