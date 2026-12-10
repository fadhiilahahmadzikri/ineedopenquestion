'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  advanceDisabledQuestion,
  validateQuestionAudioUrl,
  type Question,
} from '@/entities/interview';
import { API_ROUTES, FLOWCHART_SIMULATION_CONFIG } from '@/shared/config';
import { AudioElementSpectrum } from '@/shared/lib/voice';
import {
  builderDraftToDefinition,
  END_NODE_ID,
  resolveDraftStartId,
  type BuilderQuestion,
  type InterviewBuilderDraft,
} from './builder';
import { FLOWCHART_START_NODE_ID } from './interview-flowchart';

export type FlowItPhase =
  | 'idle'
  | 'loading_audio'
  | 'playing_audio'
  | 'holding'
  | 'awaiting_branch'
  | 'completed';
export type BranchFlickerPolarity = 'positive' | 'negative' | null;

export interface FlowItState {
  phase: FlowItPhase;
  currentNodeId: string | null;
  visitedNodeIds: ReadonlySet<string>;
  visitedEdgeKeys: ReadonlySet<string>;
  pendingBinaryNodeId: string | null;
  branchFlickerPolarity: BranchFlickerPolarity;
  audioError: string | null;
}

const INITIAL_FLOW_IT_STATE: FlowItState = {
  phase: 'idle',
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

export interface UseFlowchartFlowItOptions {
  draft: InterviewBuilderDraft;
  onFocusNode?: (nodeId: string) => void;
}

export interface FlowchartFlowItController {
  state: FlowItState;
  spectrumBars: number[];
  isPlaying: boolean;
  startFlowIt: () => void;
  stopFlowIt: () => void;
  chooseBranch: (questionId: string, polarity: 'positive' | 'negative') => void;
}

/**
 * Drives sequential Flow It canvas traversal with explicit audio initialization feedback
 * (`loading_audio`), proxied audio spectrum updates, timed holds, and branch pauses.
 */
export function useFlowchartFlowIt({
  draft,
  onFocusNode,
}: UseFlowchartFlowItOptions): FlowchartFlowItController {
  const [state, setState] = useState<FlowItState>(INITIAL_FLOW_IT_STATE);
  const [spectrumBars, setSpectrumBars] = useState<number[]>([]);

  const draftRef = useRef(draft);
  const focusRef = useRef(onFocusNode);

  useEffect(() => {
    draftRef.current = draft;
    focusRef.current = onFocusNode;
  }, [draft, onFocusNode]);

  const runTokenRef = useRef(0);
  const timerRef = useRef<number | null>(null);
  const flickerTimersRef = useRef<number[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const spectrumRef = useRef<AudioElementSpectrum | null>(null);

  const clearBranchFlickerTimers = useCallback(() => {
    for (const tid of flickerTimersRef.current) {
      window.clearTimeout(tid);
    }
    flickerTimersRef.current = [];
  }, []);

  const cleanupMedia = useCallback(() => {
    clearBranchFlickerTimers();
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (spectrumRef.current) {
      spectrumRef.current.stop();
      spectrumRef.current = null;
    }
    const audio = audioRef.current;
    if (audio) {
      audio.onended = null;
      audio.onerror = null;
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      audioRef.current = null;
    }
  }, [clearBranchFlickerTimers]);

  const stopFlowIt = useCallback(() => {
    runTokenRef.current += 1;
    cleanupMedia();
    setSpectrumBars([]);
    setState(INITIAL_FLOW_IT_STATE);
  }, [cleanupMedia]);

  useEffect(() => cleanupMedia, [cleanupMedia]);

  const enterNodeRef = useRef<(targetId: string, token: number) => void>(() => {});

  const completeQuestionStep = useCallback(
    (question: BuilderQuestion, token: number) => {
      if (runTokenRef.current !== token) return;

      if (question.type === 'open') {
        const edgeKey = makeFlowEdgeKey(question.id, 'next', question.next);
        setSpectrumBars([]);
        setState((prev) => {
          const nextEdges = new Set(prev.visitedEdgeKeys);
          nextEdges.add(edgeKey);
          return {
            ...prev,
            visitedEdgeKeys: nextEdges,
          };
        });
        enterNodeRef.current(question.next, token);
        return;
      }

      clearBranchFlickerTimers();
      const totalAlternations = FLOWCHART_SIMULATION_CONFIG.BRANCH_FLICKER_CYCLES * 2;
      const reducedMotion =
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      setSpectrumBars([]);
      setState((prev) => ({
        ...prev,
        phase: 'awaiting_branch',
        pendingBinaryNodeId: question.id,
        branchFlickerPolarity: reducedMotion ? null : 'positive',
        audioError: null,
      }));

      if (!reducedMotion) {
        for (let step = 1; step < totalAlternations; step += 1) {
          const polarity: BranchFlickerPolarity = step % 2 === 0 ? 'positive' : 'negative';
          const tid = window.setTimeout(() => {
            if (runTokenRef.current !== token) return;
            setState((prev) =>
              prev.phase === 'awaiting_branch'
                ? { ...prev, branchFlickerPolarity: polarity }
                : prev,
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
    },
    [clearBranchFlickerTimers],
  );

  const scheduleTimedHold = useCallback(
    (durationMs: number, fn: () => void, token: number) => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        if (runTokenRef.current !== token) return;
        fn();
      }, durationMs);
    },
    [],
  );

  const resolveNextActiveTarget = useCallback(
    (
      rawTargetId: string,
      currentDraft: InterviewBuilderDraft,
    ): { resolvedId: string; skippedEdgeKeys: string[]; skippedNodeIds: string[] } => {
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
    },
    [],
  );

  const enterNode = useCallback(
    (rawTargetId: string, token: number) => {
      if (runTokenRef.current !== token) return;
      cleanupMedia();

      const currentDraft = draftRef.current;
      const resolvedEndId = currentDraft.endId || END_NODE_ID;
      const { resolvedId, skippedEdgeKeys, skippedNodeIds } = resolveNextActiveTarget(
        rawTargetId,
        currentDraft,
      );

      if (resolvedId === resolvedEndId || resolvedId === END_NODE_ID || !resolvedId) {
        setSpectrumBars([]);
        setState((prev) => {
          const nextNodes = new Set(prev.visitedNodeIds);
          skippedNodeIds.forEach((id) => nextNodes.add(id));
          nextNodes.add(resolvedEndId);
          const nextEdges = new Set(prev.visitedEdgeKeys);
          skippedEdgeKeys.forEach((key) => nextEdges.add(key));
          return {
            ...prev,
            phase: 'completed',
            currentNodeId: resolvedEndId,
            visitedNodeIds: nextNodes,
            visitedEdgeKeys: nextEdges,
            pendingBinaryNodeId: null,
            audioError: null,
          };
        });
        focusRef.current?.(resolvedEndId);
        scheduleTimedHold(
          FLOWCHART_SIMULATION_CONFIG.END_SCREEN_HOLD_MS,
          () => {
            if (runTokenRef.current === token) {
              stopFlowIt();
            }
          },
          token,
        );
        return;
      }

      const question = currentDraft.questions.find((item) => item.id === resolvedId);
      if (!question) {
        stopFlowIt();
        return;
      }

      setState((prev) => {
        const nextNodes = new Set(prev.visitedNodeIds);
        skippedNodeIds.forEach((id) => nextNodes.add(id));
        nextNodes.add(question.id);
        const nextEdges = new Set(prev.visitedEdgeKeys);
        skippedEdgeKeys.forEach((key) => nextEdges.add(key));
        return {
          ...prev,
          currentNodeId: question.id,
          visitedNodeIds: nextNodes,
          visitedEdgeKeys: nextEdges,
          pendingBinaryNodeId: null,
          audioError: null,
        };
      });
      focusRef.current?.(question.id);

      const audioTrimmed = question.promptAudioUrl.trim();
      if (!audioTrimmed) {
        setSpectrumBars([]);
        setState((prev) => ({
          ...prev,
          phase: 'holding',
          audioError: null,
        }));
        scheduleTimedHold(
          FLOWCHART_SIMULATION_CONFIG.SILENT_STEP_HOLD_MS,
          () => completeQuestionStep(question, token),
          token,
        );
        return;
      }

      const validUrlRes = validateQuestionAudioUrl(audioTrimmed);
      if (!validUrlRes.ok) {
        setSpectrumBars([]);
        setState((prev) => ({
          ...prev,
          phase: 'holding',
          audioError: validUrlRes.error.message,
        }));
        scheduleTimedHold(
          FLOWCHART_SIMULATION_CONFIG.SILENT_STEP_HOLD_MS,
          () => completeQuestionStep(question, token),
          token,
        );
        return;
      }

      const audioSrc = API_ROUTES.ADMIN_QUESTION_AUDIO_PREVIEW(validUrlRes.value);
      const audio = new Audio(audioSrc);
      audio.crossOrigin = 'anonymous';
      audioRef.current = audio;

      const spectrum = new AudioElementSpectrum();
      spectrumRef.current = spectrum;

      setSpectrumBars([]);
      setState((prev) => ({
        ...prev,
        phase: 'loading_audio',
        audioError: null,
      }));

      const markAudioPlaying = () => {
        if (runTokenRef.current !== token) return;
        setState((prev) =>
          prev.phase === 'loading_audio' ? { ...prev, phase: 'playing_audio' } : prev,
        );
      };

      audio.onplaying = markAudioPlaying;
      audio.oncanplay = markAudioPlaying;

      audio.onended = () => {
        if (runTokenRef.current !== token) return;
        spectrum.stop();
        setSpectrumBars([]);
        completeQuestionStep(question, token);
      };

      audio.onerror = () => {
        if (runTokenRef.current !== token) return;
        spectrum.stop();
        setSpectrumBars([]);
        setState((prev) => ({
          ...prev,
          phase: 'holding',
          audioError: 'Audio tidak dapat diputar, melanjutkan alur.',
        }));
        scheduleTimedHold(
          FLOWCHART_SIMULATION_CONFIG.SILENT_STEP_HOLD_MS,
          () => completeQuestionStep(question, token),
          token,
        );
      };

      spectrum.start(audio, ({ bars }) => {
        if (runTokenRef.current !== token) return;
        setSpectrumBars(bars);
      });

      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          if (runTokenRef.current !== token) return;
          spectrum.stop();
          setSpectrumBars([]);
          setState((prev) => ({
            ...prev,
            phase: 'holding',
            audioError: 'Pemutaran audio ditahan browser, melanjutkan alur.',
          }));
          scheduleTimedHold(
            FLOWCHART_SIMULATION_CONFIG.SILENT_STEP_HOLD_MS,
            () => completeQuestionStep(question, token),
            token,
          );
        });
      }
    },
    [
      cleanupMedia,
      completeQuestionStep,
      resolveNextActiveTarget,
      scheduleTimedHold,
      stopFlowIt,
    ],
  );

  useEffect(() => {
    enterNodeRef.current = enterNode;
  }, [enterNode]);

  const startFlowIt = useCallback(() => {
    const currentDraft = draftRef.current;
    const startId = resolveDraftStartId(currentDraft);
    if (!startId) return;

    cleanupMedia();
    const token = runTokenRef.current + 1;
    runTokenRef.current = token;

    const startEdgeKey = makeFlowEdgeKey(FLOWCHART_START_NODE_ID, 'start', startId);
    setSpectrumBars([]);
    setState({
      phase: 'holding',
      currentNodeId: FLOWCHART_START_NODE_ID,
      visitedNodeIds: new Set<string>([FLOWCHART_START_NODE_ID]),
      visitedEdgeKeys: new Set<string>([startEdgeKey]),
      pendingBinaryNodeId: null,
      branchFlickerPolarity: null,
      audioError: null,
    });

    enterNode(startId, token);
  }, [cleanupMedia, enterNode]);

  const chooseBranch = useCallback(
    (questionId: string, polarity: 'positive' | 'negative') => {
      if (state.phase !== 'awaiting_branch' || state.pendingBinaryNodeId !== questionId) {
        return;
      }
      const currentDraft = draftRef.current;
      const question = currentDraft.questions.find(
        (item) => item.id === questionId && item.type === 'binary',
      );
      if (!question || question.type !== 'binary') return;

      const handleId: 'positiveNext' | 'negativeNext' =
        polarity === 'positive' ? 'positiveNext' : 'negativeNext';
      const targetId = polarity === 'positive' ? question.positiveNext : question.negativeNext;
      const edgeKey = makeFlowEdgeKey(question.id, handleId, targetId);
      const token = runTokenRef.current;

      clearBranchFlickerTimers();
      setState((prev) => {
        const nextEdges = new Set(prev.visitedEdgeKeys);
        nextEdges.add(edgeKey);
        return {
          ...prev,
          pendingBinaryNodeId: null,
          branchFlickerPolarity: null,
          visitedEdgeKeys: nextEdges,
        };
      });

      enterNode(targetId, token);
    },
    [clearBranchFlickerTimers, enterNode, state.pendingBinaryNodeId, state.phase],
  );

  return {
    state,
    spectrumBars,
    isPlaying: state.phase !== 'idle',
    startFlowIt,
    stopFlowIt,
    chooseBranch,
  };
}
