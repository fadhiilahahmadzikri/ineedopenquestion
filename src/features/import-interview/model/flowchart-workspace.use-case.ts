import {
  normalizePromptMediaConfig,
  type FlowchartNodeShape,
  type FlowchartOrientation,
  type PromptMediaConfig,
} from '@/entities/interview';
import { FLOWCHART_SIMULATION_CONFIG } from '@/shared/config';
import type { FlowchartNodeViewMode } from '@/shared/hotkeys';
import {
  createEmptyBuilderDraft,
  nextAvailableQuestionId,
  patchBuilderQuestionAtIndex,
  removeBuilderQuestionAtIndex,
  removeBuilderQuestionsByIds,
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
import { FLOWCHART_START_NODE_ID, type FlowchartSourceHandle } from './interview-flowchart';
import { swapFlowchartQuestionsGraph } from './interview-flowchart-mutations';

export interface CreateVisualNodeInput {
  prompt: string;
  mode: 'open' | 'binary';
  needsAudio: boolean;
  promptAudioUrl?: string;
  promptAudioSrt?: string;
  promptAudioCacheKey?: string;
  promptMedia?: PromptMediaConfig | null;
  positiveLabel?: string;
  negativeLabel?: string;
  skepticismEnabled?: boolean;
}

/**
 * Use case creating a clean initial Flowchart studio snapshot with zero manual PUML/JSON input.
 */
export class CreateBlankWorkspaceUseCase {
  execute(customTitle?: string): FlowchartWorkspaceSnapshot {
    const baseDraft = createEmptyBuilderDraft();
    const trimmedTitle = customTitle?.trim() || '';
    const seededDraft: InterviewBuilderDraft = {
      ...baseDraft,
      ...(trimmedTitle ? { title: trimmedTitle, slug: slugifyTitle(trimmedTitle) } : {}),
    };
    const arranged = computeArrangedFlowchartLayout(seededDraft, 'horizontal');
    return {
      draft: seededDraft,
      positions: arranged.positions,
      orientation: 'horizontal',
      arrowStyle: 'orthogonal',
      edgePattern: 'dashed',
      animateEdges: true,
      highlightWidth: FLOWCHART_SIMULATION_CONFIG.HIGHLIGHT_WIDTH_DEFAULT_PX,
    };
  }
}

/**
 * Use case computing a crossing-free collision-safe horizontal or vertical DAG rearrangement.
 */
export class RearrangeFlowchartUseCase {
  execute(
    current: FlowchartWorkspaceSnapshot,
    nextOrientation?: FlowchartOrientation,
    nodeViewMode?: FlowchartNodeViewMode,
  ): FlowchartWorkspaceSnapshot {
    const orientation = nextOrientation ?? current.orientation;
    const { positions } = computeArrangedFlowchartLayout(current.draft, orientation, {
      nodeViewMode,
    });
    return {
      ...current,
      orientation,
      positions,
    };
  }
}

/**
 * Use case immediately spawning a blank orphan node at an unoccupied spot near viewport center
 * without auto-wiring any incoming or outgoing arrows (Draw.io workflow).
 */
export class SpawnOrphanNodeUseCase {
  execute(
    current: FlowchartWorkspaceSnapshot,
    preferredCenter?: { x: number; y: number },
    options?: { nodeShape?: FlowchartNodeShape },
  ): { snapshot: FlowchartWorkspaceSnapshot; createdId: string } {
    const newId = nextAvailableQuestionId(current.draft.questions);
    const added: BuilderQuestion = {
      id: newId,
      type: 'open',
      prompt: '',
      helper: '',
      promptAudioUrl: '',
      ...(options?.nodeShape ? { nodeShape: options.nodeShape } : {}),
      optional: false,
      maxAnswerSeconds: current.draft.defaultMaxAnswerSeconds,
      next: '',
    };

    const nextDraft: InterviewBuilderDraft = {
      ...current.draft,
      questions: [...current.draft.questions, added],
    };

    const arrangedFallback = computeArrangedFlowchartLayout(nextDraft, current.orientation);
    const existingPositions =
      Object.keys(current.positions).length > 0 ? { ...current.positions } : arrangedFallback.positions;

    const preferredTopLeft = preferredCenter
      ? {
          x: preferredCenter.x - FLOWCHART_QUESTION_WIDTH / 2,
          y: preferredCenter.y - FLOWCHART_QUESTION_HEIGHT / 2,
        }
      : arrangedFallback.positions[newId] ?? { x: 240, y: 120 };

    const safePos = resolveNonOverlappingPosition(
      newId,
      preferredTopLeft,
      existingPositions,
      current.orientation,
    );

    return {
      createdId: newId,
      snapshot: {
        ...current,
        draft: nextDraft,
        positions: {
          ...existingPositions,
          [newId]: safePos,
        },
      },
    };
  }
}

/**
 * Use case applying visual Drawer edits (prompt, mode, audio, branch labels) onto a node
 * while preserving conscious user-drawn canvas arrows.
 */
export class UpdateVisualNodeUseCase {
  execute(
    current: FlowchartWorkspaceSnapshot,
    questionId: string,
    input: CreateVisualNodeInput,
  ): FlowchartWorkspaceSnapshot {
    const idx = current.draft.questions.findIndex((q) => q.id === questionId);
    if (idx < 0) return current;
    const target = current.draft.questions[idx]!;
    const audioUrl = input.needsAudio ? (input.promptAudioUrl?.trim() ?? '') : '';
    const nextMedia =
      input.promptMedia !== undefined
        ? normalizePromptMediaConfig(input.promptMedia)
        : normalizePromptMediaConfig(target.promptMedia);

    const updatedQuestion: BuilderQuestion =
      input.mode === 'open'
        ? {
            id: target.id,
            type: 'open',
            prompt: input.prompt.trim(),
            helper: target.helper,
            promptAudioUrl: audioUrl,
            ...(audioUrl && input.promptAudioSrt ? { promptAudioSrt: input.promptAudioSrt } : {}),
            ...(audioUrl && input.promptAudioCacheKey
              ? { promptAudioCacheKey: input.promptAudioCacheKey }
              : {}),
            ...(target.disabled ? { disabled: true } : {}),
            ...(target.nodeColor ? { nodeColor: target.nodeColor } : {}),
            ...(target.nodeShape ? { nodeShape: target.nodeShape } : {}),
            ...(nextMedia ? { promptMedia: nextMedia } : {}),
            optional: target.type === 'open' ? target.optional : false,
            ...((input.skepticismEnabled !== undefined
              ? input.skepticismEnabled
              : target.type === 'open' && Boolean(target.skepticismEnabled))
              ? { skepticismEnabled: true }
              : {}),
            maxAnswerSeconds:
              target.type === 'open'
                ? target.maxAnswerSeconds
                : current.draft.defaultMaxAnswerSeconds,
            next: target.type === 'open' ? target.next : target.positiveNext,
          }
        : {
            id: target.id,
            type: 'binary',
            prompt: input.prompt.trim(),
            helper: target.helper,
            promptAudioUrl: audioUrl,
            ...(audioUrl && input.promptAudioSrt ? { promptAudioSrt: input.promptAudioSrt } : {}),
            ...(audioUrl && input.promptAudioCacheKey
              ? { promptAudioCacheKey: input.promptAudioCacheKey }
              : {}),
            ...(target.disabled ? { disabled: true } : {}),
            ...(target.nodeColor ? { nodeColor: target.nodeColor } : {}),
            ...(target.nodeShape ? { nodeShape: target.nodeShape } : {}),
            ...(nextMedia ? { promptMedia: nextMedia } : {}),
            positiveLabel: input.positiveLabel?.trim() || 'Ya',
            positiveNext: target.type === 'binary' ? target.positiveNext : target.next,
            negativeLabel: input.negativeLabel?.trim() || 'Tidak',
            negativeNext: target.type === 'binary' ? target.negativeNext : '',
          };

    return {
      ...current,
      draft: {
        ...current.draft,
        questions: current.draft.questions.map((q, qIdx) =>
          qIdx === idx ? updatedQuestion : q,
        ),
      },
    };
  }
}

/**
 * Use case removing a diagram node strictly without auto-bridging neighbors:
 * any incoming arrow pointing to the removed node is detached cleanly (`""`).
 */
export class RemoveFlowchartNodeUseCase {
  execute(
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
        draft: removeBuilderQuestionAtIndex(current.draft, idx, { relinkPolicy: 'detach' }),
      },
    };
  }
}

/**
 * Use case removing multiple selected diagram nodes in a single non-bridging snapshot
 * while enforcing the invariant that at least one question always remains.
 */
export class RemoveFlowchartNodesBatchUseCase {
  execute(
    current: FlowchartWorkspaceSnapshot,
    questionIds: readonly string[],
  ): { snapshot: FlowchartWorkspaceSnapshot; removedIds: string[] } | null {
    const existingIds = new Set(current.draft.questions.map((q) => q.id));
    const uniqueTargets = new Set(questionIds.filter((id) => existingIds.has(id)));
    if (uniqueTargets.size === 0 || current.draft.questions.length - uniqueTargets.size < 1) {
      return null;
    }

    const nextDraft = removeBuilderQuestionsByIds(current.draft, uniqueTargets);
    if (nextDraft === current.draft) return null;

    const nextPositions = { ...current.positions };
    for (const id of uniqueTargets) {
      delete nextPositions[id];
    }

    return {
      removedIds: [...uniqueTargets],
      snapshot: {
        ...current,
        positions: nextPositions,
        draft: nextDraft,
      },
    };
  }
}

/**
 * Use case detaching a single connector arrow, a batch of selected edges, or all outgoing
 * arrows of a node via context menu or Backspace deletion.
 */
export class DetachFlowchartEdgeUseCase {
  executeSingle(
    draft: InterviewBuilderDraft,
    sourceId: string,
    sourceHandle: FlowchartSourceHandle,
  ): InterviewBuilderDraft {
    return this.executeBatch(draft, [{ sourceId, sourceHandle }]);
  }

  executeBatch(
    draft: InterviewBuilderDraft,
    edgesToDetach: ReadonlyArray<{
      sourceId: string;
      sourceHandle: FlowchartSourceHandle;
    }>,
  ): InterviewBuilderDraft {
    if (edgesToDetach.length === 0) return draft;
    let detachStart = false;
    const handlesByQuestion = new Map<string, Set<FlowchartSourceHandle>>();

    for (const edge of edgesToDetach) {
      if (edge.sourceId === FLOWCHART_START_NODE_ID && edge.sourceHandle === 'start') {
        detachStart = true;
        continue;
      }
      const existing = handlesByQuestion.get(edge.sourceId) ?? new Set();
      existing.add(edge.sourceHandle);
      handlesByQuestion.set(edge.sourceId, existing);
    }

    return {
      ...draft,
      ...(detachStart ? { startId: '' } : {}),
      questions: draft.questions.map((q) => {
        const handles = handlesByQuestion.get(q.id);
        if (!handles || handles.size === 0) return q;
        if (q.type === 'open') {
          return { ...q, next: '' };
        }
        return {
          ...q,
          positiveNext: handles.has('positiveNext') ? '' : q.positiveNext,
          negativeNext: handles.has('negativeNext') ? '' : q.negativeNext,
        };
      }),
    };
  }

  executeAllOutgoing(draft: InterviewBuilderDraft, questionId: string): InterviewBuilderDraft {
    return {
      ...draft,
      questions: draft.questions.map((q) => {
        if (q.id !== questionId) return q;
        if (q.type === 'open') return { ...q, next: '' };
        return { ...q, positiveNext: '', negativeNext: '' };
      }),
    };
  }
}

/**
 * Use case reassigning the entry question pointed to by Mulai.
 */
export class SetFlowchartStartNodeUseCase {
  execute(draft: InterviewBuilderDraft, questionId: string): InterviewBuilderDraft {
    if (!draft.questions.some((q) => q.id === questionId)) return draft;
    return { ...draft, startId: questionId };
  }
}

/**
 * Use case applying field-level question edits directly inside snapshot history.
 */
export class PatchFlowchartQuestionUseCase {
  execute(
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
}

/**
 * Use case swapping two selected question nodes across sequence numbering, entry point,
 * DAG incoming/outgoing connections, and manual canvas coordinates without wiping other positions.
 */
export class SwapFlowchartQuestionsUseCase {
  execute(
    current: FlowchartWorkspaceSnapshot,
    firstId: string,
    secondId: string,
    fallbackPositions?: Readonly<Record<string, { x: number; y: number }>>,
  ): { ok: true; snapshot: FlowchartWorkspaceSnapshot } | { ok: false; reason: string } {
    const swapped = swapFlowchartQuestionsGraph(current.draft, firstId, secondId);
    if (!swapped.ok) return swapped;

    const hasLockedPositions = Object.keys(current.positions).length > 0;
    const posA = current.positions[firstId] ?? fallbackPositions?.[firstId];
    const posB = current.positions[secondId] ?? fallbackPositions?.[secondId];
    const nextPositions = { ...current.positions };
    if (hasLockedPositions && posA && posB) {
      nextPositions[firstId] = posB;
      nextPositions[secondId] = posA;
    }

    return {
      ok: true,
      snapshot: {
        ...current,
        positions: nextPositions,
        draft: swapped.draft,
      },
    };
  }
}
