'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { validateQuestionAudioUrl } from '@/entities/interview';
import { API_ROUTES, FLOWCHART_SIMULATION_CONFIG } from '@/shared/config';
import { AudioElementSpectrum } from '@/shared/lib/voice';
import {
  END_NODE_ID,
  type BuilderQuestion,
  type InterviewBuilderDraft,
} from './builder';
import {
  attachFlowItAudioPlayback,
  disposeFlowItAudioElement,
  stopFlowItClockLoop,
  suspendActiveAudioOnPause,
} from './flow-it-audio';
import {
  INITIAL_FLOW_IT_STATE,
  hasQuestionPromptMedia,
  makeFlowEdgeKey,
  resolveExpectedQuestionAudioSrc,
  resolveFlowItStartSeed,
  resolveNextFlowItTarget,
  scheduleFlowItBranchFlicker,
  withVisitedFlowItEntries,
  type FlowItActivePhase,
  type FlowItState,
} from './flow-it-traversal';
import { computeMeanAudioLevel, type FlowItMediaFrame } from './flow-it-spectrum-context';

export { makeFlowEdgeKey };
export type { FlowItState };

export interface UseFlowchartFlowItOptions {
  draft: InterviewBuilderDraft;
  onFocusNode?: (nodeId: string) => void;
}

export interface FlowchartFlowItController {
  state: FlowItState;
  spectrumBars: number[];
  mediaFrame: FlowItMediaFrame;
  isActive: boolean;
  isPlaying: boolean;
  isPaused: boolean;
  startFlowIt: (fromQuestionId?: string) => void;
  pauseFlowIt: () => void;
  resumeFlowIt: () => void;
  stopFlowIt: () => void;
  chooseBranch: (questionId: string, polarity: 'positive' | 'negative') => void;
  completeMediaStep: (questionId: string) => void;
}

export function useFlowchartFlowIt({
  draft,
  onFocusNode,
}: UseFlowchartFlowItOptions): FlowchartFlowItController {
  const [state, setState] = useState<FlowItState>(INITIAL_FLOW_IT_STATE);
  const [spectrumBars, setSpectrumBars] = useState<number[]>([]);
  const [audioCurrentTimeSec, setAudioCurrentTimeSec] = useState(0);

  const draftRef = useRef(draft);
  const focusRef = useRef(onFocusNode);
  const stateRef = useRef(state);

  useEffect(() => {
    draftRef.current = draft;
    focusRef.current = onFocusNode;
  }, [draft, onFocusNode]);
  useLayoutEffect(() => {
    stateRef.current = state;
  }, [state]);

  const runTokenRef = useRef(0);
  const timerRef = useRef<number | null>(null);
  const holdDeadlineRef = useRef<number | null>(null);
  const holdRemainingMsRef = useRef<number | null>(null);
  const clockRafRef = useRef<number | null>(null);
  const flickerTimersRef = useRef<number[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioSrcRef = useRef<string | null>(null);
  const spectrumRef = useRef<AudioElementSpectrum | null>(null);

  const clearBranchFlickerTimers = useCallback(() => {
    for (const tid of flickerTimersRef.current) {
      window.clearTimeout(tid);
    }
    flickerTimersRef.current = [];
  }, []);

  const clearHoldTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    holdDeadlineRef.current = null;
  }, []);

  const cleanupMedia = useCallback(() => {
    clearBranchFlickerTimers();
    clearHoldTimer();
    holdRemainingMsRef.current = null;
    stopFlowItClockLoop(clockRafRef);
    if (spectrumRef.current) {
      spectrumRef.current.stop();
      spectrumRef.current = null;
    }
    if (audioRef.current) {
      disposeFlowItAudioElement(audioRef.current);
      audioRef.current = null;
    }
    audioSrcRef.current = null;
    setAudioCurrentTimeSec(0);
  }, [clearBranchFlickerTimers, clearHoldTimer]);

  const stopFlowIt = useCallback(() => {
    runTokenRef.current += 1;
    cleanupMedia();
    setSpectrumBars([]);
    setState(INITIAL_FLOW_IT_STATE);
  }, [cleanupMedia]);

  useEffect(() => cleanupMedia, [cleanupMedia]);

  const scheduleBranchFlicker = useCallback(
    (token: number) => {
      clearBranchFlickerTimers();
      scheduleFlowItBranchFlicker({ token, runTokenRef, flickerTimersRef, setState });
    },
    [clearBranchFlickerTimers],
  );

  const scheduleTimedHold = useCallback(
    (durationMs: number, fn: () => void, token: number) => {
      clearHoldTimer();
      holdDeadlineRef.current = Date.now() + durationMs;
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        holdDeadlineRef.current = null;
        holdRemainingMsRef.current = null;
        if (runTokenRef.current !== token) return;
        fn();
      }, durationMs);
    },
    [clearHoldTimer],
  );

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

      setSpectrumBars([]);
      setState((prev) => ({
        ...prev,
        phase: 'awaiting_branch',
        pausedFromPhase: null,
        pendingBinaryNodeId: question.id,
        branchFlickerPolarity: 'positive',
        audioError: null,
      }));
      scheduleBranchFlicker(token);
    },
    [scheduleBranchFlicker],
  );

  const enterPlayingMediaPhase = useCallback(
    (question: BuilderQuestion, errorMessage: string | null) => {
      setSpectrumBars([]);
      setState((prev) => ({
        ...prev,
        phase: 'playing_media',
        pausedFromPhase: null,
        audioError: errorMessage,
      }));
      focusRef.current?.(question.id);
    },
    [],
  );

  const proceedAfterAudio = useCallback(
    (question: BuilderQuestion, token: number, errorMessage: string | null) => {
      if (runTokenRef.current !== token) return;
      if (hasQuestionPromptMedia(question)) {
        enterPlayingMediaPhase(question, errorMessage);
        return;
      }
      completeQuestionStep(question, token);
    },
    [completeQuestionStep, enterPlayingMediaPhase],
  );

  const startSilentStepHold = useCallback(
    (question: BuilderQuestion, token: number, errorMessage: string | null, durationMs?: number) => {
      if (hasQuestionPromptMedia(question)) {
        enterPlayingMediaPhase(question, errorMessage);
        return;
      }
      setSpectrumBars([]);
      setState((prev) => ({
        ...prev,
        phase: 'holding',
        pausedFromPhase: null,
        audioError: errorMessage,
      }));
      scheduleTimedHold(
        durationMs ?? FLOWCHART_SIMULATION_CONFIG.SILENT_STEP_HOLD_MS,
        () => completeQuestionStep(question, token),
        token,
      );
    },
    [completeQuestionStep, enterPlayingMediaPhase, scheduleTimedHold],
  );

  const wireQuestionAudio = useCallback(
    (audio: HTMLAudioElement, spectrum: AudioElementSpectrum, question: BuilderQuestion, token: number) => {
      attachFlowItAudioPlayback({
        audio,
        spectrum,
        refs: { audioRef, audioSrcRef, spectrumRef, clockRafRef },
        isCurrentRun: () => runTokenRef.current === token,
        onTimeSec: setAudioCurrentTimeSec,
        onBars: setSpectrumBars,
        onAudioPlaying: () => {
          setState((prev) =>
            prev.phase === 'loading_audio' ? { ...prev, phase: 'playing_audio' } : prev,
          );
        },
        onAudioEnded: () => proceedAfterAudio(question, token, null),
        onAudioError: (message) => startSilentStepHold(question, token, message),
      });
    },
    [proceedAfterAudio, startSilentStepHold],
  );

  const enterNode = useCallback(
    (rawTargetId: string, token: number) => {
      if (runTokenRef.current !== token) return;
      cleanupMedia();

      const currentDraft = draftRef.current;
      const resolvedEndId = currentDraft.endId || END_NODE_ID;
      const { resolvedId, skippedEdgeKeys, skippedNodeIds } = resolveNextFlowItTarget(rawTargetId, currentDraft);

      if (resolvedId === resolvedEndId || resolvedId === END_NODE_ID || !resolvedId) {
        setSpectrumBars([]);
        setState((prev) =>
          withVisitedFlowItEntries(prev, [...skippedNodeIds, resolvedEndId], skippedEdgeKeys, {
            phase: 'completed',
            pausedFromPhase: null,
            currentNodeId: resolvedEndId,
            pendingBinaryNodeId: null,
            audioError: null,
          }),
        );
        focusRef.current?.(resolvedEndId);
        scheduleTimedHold(
          FLOWCHART_SIMULATION_CONFIG.END_SCREEN_HOLD_MS,
          () => { if (runTokenRef.current === token) stopFlowIt(); },
          token,
        );
        return;
      }

      const question = currentDraft.questions.find((item) => item.id === resolvedId);
      if (!question) {
        stopFlowIt();
        return;
      }

      setState((prev) =>
        withVisitedFlowItEntries(prev, [...skippedNodeIds, question.id], skippedEdgeKeys, {
          currentNodeId: question.id,
          pendingBinaryNodeId: null,
          audioError: null,
        }),
      );
      focusRef.current?.(question.id);

      const audioTrimmed = question.promptAudioUrl.trim();
      if (!audioTrimmed) {
        startSilentStepHold(question, token, null);
        return;
      }

      const validUrlRes = validateQuestionAudioUrl(audioTrimmed);
      if (!validUrlRes.ok) {
        startSilentStepHold(question, token, validUrlRes.error.message);
        return;
      }

      const audioSrc = API_ROUTES.ADMIN_QUESTION_AUDIO_PREVIEW(validUrlRes.value);
      const audio = new Audio(audioSrc);
      audio.crossOrigin = 'anonymous';
      audioRef.current = audio;
      audioSrcRef.current = audioSrc;

      const spectrum = new AudioElementSpectrum();
      spectrumRef.current = spectrum;

      setSpectrumBars([]);
      setState((prev) => ({
        ...prev,
        phase: 'loading_audio',
        pausedFromPhase: null,
        audioError: null,
      }));
      wireQuestionAudio(audio, spectrum, question, token);
    },
    [cleanupMedia, scheduleTimedHold, startSilentStepHold, stopFlowIt, wireQuestionAudio],
  );

  useEffect(() => {
    enterNodeRef.current = enterNode;
  }, [enterNode]);

  const startFlowIt = useCallback(
    (fromQuestionId?: string) => {
      const seed = resolveFlowItStartSeed(draftRef.current, fromQuestionId);
      if (!seed) return;

      cleanupMedia();
      const token = runTokenRef.current + 1;
      runTokenRef.current = token;

      setSpectrumBars([]);
      setState({
        ...INITIAL_FLOW_IT_STATE,
        phase: 'holding',
        currentNodeId: seed.currentNodeId,
        visitedNodeIds: seed.visitedNodeIds,
        visitedEdgeKeys: seed.visitedEdgeKeys,
      });

      enterNode(seed.targetId, token);
    },
    [cleanupMedia, enterNode],
  );

  const pauseFlowIt = useCallback(() => {
    const live = stateRef.current;
    if (live.phase === 'idle' || live.phase === 'paused') return;

    runTokenRef.current += 1;
    clearBranchFlickerTimers();
    stopFlowItClockLoop(clockRafRef);
    spectrumRef.current?.stop();
    setSpectrumBars([]);

    if (timerRef.current !== null) {
      const remaining = (holdDeadlineRef.current ?? Date.now()) - Date.now();
      holdRemainingMsRef.current = Math.max(
        FLOWCHART_SIMULATION_CONFIG.MIN_RESUME_HOLD_MS,
        remaining,
      );
      clearHoldTimer();
    }

    suspendActiveAudioOnPause(
      live.phase,
      { audioRef, audioSrcRef },
      () => setAudioCurrentTimeSec(0),
    );

    const pausedFrom = live.phase as FlowItActivePhase;
    setState((prev) => ({
      ...prev,
      phase: 'paused',
      pausedFromPhase: pausedFrom,
      branchFlickerPolarity: null,
    }));
  }, [clearBranchFlickerTimers, clearHoldTimer]);

  const resumeFlowIt = useCallback(() => {
    const live = stateRef.current;
    if (live.phase !== 'paused' || !live.pausedFromPhase) return;

    const resumedFrom = live.pausedFromPhase;
    const nodeId = live.currentNodeId;
    if (!nodeId) {
      stopFlowIt();
      return;
    }

    const token = runTokenRef.current + 1;
    runTokenRef.current = token;
    const currentDraft = draftRef.current;

    if (resumedFrom === 'completed') {
      const ms = holdRemainingMsRef.current ?? FLOWCHART_SIMULATION_CONFIG.END_SCREEN_HOLD_MS;
      holdRemainingMsRef.current = null;
      focusRef.current?.(nodeId);
      setState((prev) => ({ ...prev, phase: 'completed', pausedFromPhase: null }));
      scheduleTimedHold(
        ms,
        () => {
          if (runTokenRef.current === token) stopFlowIt();
        },
        token,
      );
      return;
    }

    const question = currentDraft.questions.find((item) => item.id === nodeId);
    if (!question) {
      stopFlowIt();
      return;
    }

    focusRef.current?.(question.id);

    if (resumedFrom === 'awaiting_branch') {
      if (question.type !== 'binary') {
        completeQuestionStep(question, token);
        return;
      }
      setState((prev) => ({
        ...prev,
        phase: 'awaiting_branch',
        pausedFromPhase: null,
        pendingBinaryNodeId: question.id,
        branchFlickerPolarity: 'positive',
      }));
      scheduleBranchFlicker(token);
      return;
    }

    if (resumedFrom === 'holding') {
      if (question.promptAudioUrl.trim() && !live.audioError) {
        enterNode(question.id, token);
        return;
      }
      const ms = holdRemainingMsRef.current ?? FLOWCHART_SIMULATION_CONFIG.SILENT_STEP_HOLD_MS;
      holdRemainingMsRef.current = null;
      startSilentStepHold(question, token, live.audioError, ms);
      return;
    }

    if (resumedFrom === 'playing_media') {
      if (!hasQuestionPromptMedia(question)) {
        completeQuestionStep(question, token);
        return;
      }
      setState((prev) => ({ ...prev, phase: 'playing_media', pausedFromPhase: null }));
      return;
    }

    if (resumedFrom === 'loading_audio') {
      enterNode(question.id, token);
      return;
    }

    const expectedSrc = resolveExpectedQuestionAudioSrc(question);

    if (expectedSrc && audioRef.current && audioSrcRef.current === expectedSrc) {
      const spectrum = spectrumRef.current ?? new AudioElementSpectrum();
      spectrumRef.current = spectrum;
      setState((prev) => ({ ...prev, phase: 'playing_audio', pausedFromPhase: null, audioError: null }));
      wireQuestionAudio(audioRef.current, spectrum, question, token);
      return;
    }

    enterNode(question.id, token);
  }, [completeQuestionStep, enterNode, scheduleBranchFlicker, scheduleTimedHold, startSilentStepHold, stopFlowIt, wireQuestionAudio]);

  const completeMediaStep = useCallback(
    (questionId: string) => {
      const liveState = stateRef.current;
      if (liveState.phase !== 'playing_media' || liveState.currentNodeId !== questionId) {
        return;
      }
      const question = draftRef.current.questions.find((item) => item.id === questionId);
      if (!question) {
        stopFlowIt();
        return;
      }
      completeQuestionStep(question, runTokenRef.current);
    },
    [completeQuestionStep, stopFlowIt],
  );

  const chooseBranch = useCallback(
    (questionId: string, polarity: 'positive' | 'negative') => {
      const liveState = stateRef.current;
      if (liveState.phase !== 'awaiting_branch' || liveState.pendingBinaryNodeId !== questionId) {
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
      setState((prev) => ({
        ...prev,
        pendingBinaryNodeId: null,
        branchFlickerPolarity: null,
        visitedEdgeKeys: new Set([...prev.visitedEdgeKeys, edgeKey]),
      }));
      enterNode(targetId, token);
    },
    [clearBranchFlickerTimers, enterNode],
  );

  const mediaFrame = useMemo<FlowItMediaFrame>(
    () => ({ bars: spectrumBars, currentTimeSec: audioCurrentTimeSec, voiceLevel: computeMeanAudioLevel(spectrumBars) }),
    [audioCurrentTimeSec, spectrumBars],
  );

  const isActive = state.phase !== 'idle';
  const isPaused = state.phase === 'paused';
  const isPlaying = isActive && !isPaused;

  return {
    state, spectrumBars, mediaFrame, isActive, isPlaying, isPaused,
    startFlowIt, pauseFlowIt, resumeFlowIt, stopFlowIt, chooseBranch, completeMediaStep,
  };
}
