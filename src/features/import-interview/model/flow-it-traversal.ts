import type { Dispatch, RefObject, SetStateAction } from 'react';
import {
  advanceDisabledQuestion,
  resolveQuestionMediaPresentation,
  type Question,
  validateQuestionAudioUrl,
} from '@/entities/interview';
import { API_ROUTES, FLOWCHART_SIMULATION_CONFIG } from '@/shared/config';
import {
  builderDraftToDefinition,
  END_NODE_ID,
  resolveDraftStartId,
  type BuilderQuestion,
  type InterviewBuilderDraft,
} from './builder';
import { FLOWCHART_START_NODE_ID } from './flowchart-layout-engine';

export type FlowItPhase =
  | 'idle'
  | 'loading_audio'
  | 'playing_audio'
  | 'loading_post_media_audio'
  | 'playing_post_media_audio'
  | 'playing_media'
  | 'holding'
  | 'awaiting_branch'
  | 'paused'
  | 'completed';
export type FlowItActivePhase = Exclude<FlowItPhase, 'idle' | 'paused'>;
export type BranchFlickerPolarity = 'positive' | 'negative' | null;

export function isFlowItLoadingAudioPhase(phase: FlowItPhase | null | undefined): boolean {
  return phase === 'loading_audio' || phase === 'loading_post_media_audio';
}

export function isFlowItPlayingAudioPhase(phase: FlowItPhase | null | undefined): boolean {
  return phase === 'playing_audio' || phase === 'playing_post_media_audio';
}

export function isFlowItAudioPhase(phase: FlowItPhase | null | undefined): boolean {
  return isFlowItLoadingAudioPhase(phase) || isFlowItPlayingAudioPhase(phase);
}

export interface FlowItState {
  phase: FlowItPhase;
  pausedFromPhase: FlowItActivePhase | null;
  currentNodeId: string | null;
  visitedNodeIds: ReadonlySet<string>;
  visitedEdgeKeys: ReadonlySet<string>;
  pendingBinaryNodeId: string | null;
  branchFlickerPolarity: BranchFlickerPolarity;
  audioError: string | null;
}

export const INITIAL_FLOW_IT_STATE: FlowItState = {
  phase: 'idle',
  pausedFromPhase: null,
  currentNodeId: null,
  visitedNodeIds: new Set<string>(),
  visitedEdgeKeys: new Set<string>(),
  pendingBinaryNodeId: null,
  branchFlickerPolarity: null,
  audioError: null,
};

export function makeFlowEdgeKey(
  sourceId: string,
  sourceHandle: 'start' | 'next' | 'positiveNext' | 'negativeNext',
  targetId: string,
): string {
  return `${sourceId}->${sourceHandle}->${targetId}`;
}

export function resolveSelectedFlowStartId(
  questions: readonly BuilderQuestion[],
  selectedQuestionIds: readonly string[],
): string | undefined {
  if (selectedQuestionIds.length === 0) return undefined;
  const selectedSet = new Set(selectedQuestionIds);
  return questions.find((q) => selectedSet.has(q.id))?.id;
}

export function resolveFlowItStartSeed(
  draft: InterviewBuilderDraft,
  fromQuestionId?: string,
): {
  targetId: string;
  currentNodeId: string;
  visitedNodeIds: Set<string>;
  visitedEdgeKeys: Set<string>;
} | null {
  const customTarget = fromQuestionId?.trim();
  const targetId = customTarget || resolveDraftStartId(draft);
  if (!targetId) return null;

  if (customTarget) {
    return {
      targetId,
      currentNodeId: targetId,
      visitedNodeIds: new Set<string>(),
      visitedEdgeKeys: new Set<string>(),
    };
  }
  return {
    targetId,
    currentNodeId: FLOWCHART_START_NODE_ID,
    visitedNodeIds: new Set<string>([FLOWCHART_START_NODE_ID]),
    visitedEdgeKeys: new Set<string>([makeFlowEdgeKey(FLOWCHART_START_NODE_ID, 'start', targetId)]),
  };
}

export function hasQuestionPromptMedia(question: BuilderQuestion): boolean {
  return resolveQuestionMediaPresentation(question.promptMedia) !== null;
}

export function resolveExpectedQuestionAudioSrc(question: BuilderQuestion): string | null {
  const trimmed = question.promptAudioUrl.trim();
  if (!trimmed) return null;
  const valid = validateQuestionAudioUrl(trimmed);
  return valid.ok ? API_ROUTES.ADMIN_QUESTION_AUDIO_PREVIEW(valid.value) : null;
}

export function resolveExpectedPostMediaAudioSrc(question: BuilderQuestion): string | null {
  if (!hasQuestionPromptMedia(question)) return null;
  const trimmed = question.promptMedia?.postMediaAudioUrl?.trim() ?? '';
  if (!trimmed) return null;
  const valid = validateQuestionAudioUrl(trimmed);
  return valid.ok ? API_ROUTES.ADMIN_QUESTION_AUDIO_PREVIEW(valid.value) : null;
}

/**
 * Resolves the next active flowchart node while skipping consecutive disabled questions
 * identically to production runtime progression.
 */
export function resolveNextFlowItTarget(
  rawTargetId: string,
  currentDraft: InterviewBuilderDraft,
): { resolvedId: string; skippedEdgeKeys: string[]; skippedNodeIds: string[] } {
  const def = builderDraftToDefinition(currentDraft);
  const byDomainId = new Map<string, Question>(def.questions.map((q) => [q.id, q] as const));
  const builderById = new Map(currentDraft.questions.map((q) => [q.id, q] as const));
  const resolvedEndId = currentDraft.endId || END_NODE_ID;

  const visited = new Set<string>();
  const skippedEdgeKeys: string[] = [];
  const skippedNodeIds: string[] = [];
  let cursor = rawTargetId;

  while (!visited.has(cursor)) {
    visited.add(cursor);
    if (cursor === resolvedEndId || cursor === END_NODE_ID) {
      return { resolvedId: resolvedEndId, skippedEdgeKeys, skippedNodeIds };
    }
    const bQuestion = builderById.get(cursor);
    const domainQuestion = byDomainId.get(cursor);
    if (!bQuestion || !domainQuestion) {
      return { resolvedId: cursor, skippedEdgeKeys, skippedNodeIds };
    }
    if (!bQuestion.disabled) {
      return { resolvedId: cursor, skippedEdgeKeys, skippedNodeIds };
    }
    skippedNodeIds.push(bQuestion.id);
    const skippedNext = advanceDisabledQuestion(domainQuestion);
    const handle: 'next' | 'negativeNext' =
      bQuestion.type === 'binary' ? 'negativeNext' : 'next';
    skippedEdgeKeys.push(makeFlowEdgeKey(bQuestion.id, handle, skippedNext));
    cursor = skippedNext;
  }

  return { resolvedId: cursor, skippedEdgeKeys, skippedNodeIds };
}

export function scheduleFlowItBranchFlicker(params: {
  token: number;
  runTokenRef: RefObject<number>;
  flickerTimersRef: RefObject<number[]>;
  setState: Dispatch<SetStateAction<FlowItState>>;
}) {
  const { token, runTokenRef, flickerTimersRef, setState } = params;
  if (typeof window === 'undefined') return;
  const totalAlternations = FLOWCHART_SIMULATION_CONFIG.BRANCH_FLICKER_CYCLES * 2;
  for (let step = 1; step < totalAlternations; step += 1) {
    const polarity: BranchFlickerPolarity = step % 2 === 0 ? 'positive' : 'negative';
    const tid = window.setTimeout(() => {
      if (runTokenRef.current !== token) return;
      setState((prev) =>
        prev.phase === 'awaiting_branch' ? { ...prev, branchFlickerPolarity: polarity } : prev,
      );
    }, step * FLOWCHART_SIMULATION_CONFIG.BRANCH_FLICKER_STEP_MS);
    flickerTimersRef.current.push(tid);
  }
  const settleTid = window.setTimeout(() => {
    if (runTokenRef.current !== token) return;
    setState((prev) =>
      prev.phase === 'awaiting_branch' ? { ...prev, branchFlickerPolarity: null } : prev,
    );
  }, totalAlternations * FLOWCHART_SIMULATION_CONFIG.BRANCH_FLICKER_STEP_MS);
  flickerTimersRef.current.push(settleTid);
}

export function clearTimeoutArrayRef(ref: RefObject<number[]>): void {
  for (const tid of ref.current) {
    window.clearTimeout(tid);
  }
  ref.current = [];
}

export function clearTimedHoldRefs(
  timerRef: RefObject<number | null>,
  deadlineRef: RefObject<number | null>,
): void {
  if (timerRef.current !== null) {
    window.clearTimeout(timerRef.current);
    timerRef.current = null;
  }
  deadlineRef.current = null;
}

export function withVisitedFlowItEntries(
  prev: FlowItState,
  addedNodeIds: readonly string[],
  addedEdgeKeys: readonly string[],
  overrides: Partial<FlowItState>,
): FlowItState {
  const visitedNodeIds = new Set(prev.visitedNodeIds);
  addedNodeIds.forEach((id) => visitedNodeIds.add(id));
  const visitedEdgeKeys = new Set(prev.visitedEdgeKeys);
  addedEdgeKeys.forEach((key) => visitedEdgeKeys.add(key));
  return { ...prev, ...overrides, visitedNodeIds, visitedEdgeKeys };
}
