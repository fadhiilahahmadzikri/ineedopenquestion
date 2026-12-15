'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { ActiveAnswerRecord, TranscriptSource, TranscriptStatus } from '@/entities/answer';
import {
  isQuestionSkepticismActive,
  offPathAnswerIds,
  resolveOpenInputMode,
  type ActiveAnswer,
  type InterviewDefinition,
  type Polarity,
  type Question,
} from '@/entities/interview';
import { useRecordAnswer, type RecordedDraft } from '@/features/record-answer';
import {
  enqueueOutboxAnswer,
  sendSessionEventsBeacon,
  transcribeLiveAudioChunk,
} from '@/features/submit-answer';
import {
  isLiveSttEnabled,
  PREVIOUSLY_ANSWERED_CAPTURE_REASON,
  RECORDING_PROGRESS_CONFIG,
} from '@/shared/config';
import { useT } from '@/shared/i18n';
import { staggeredToast } from '@/shared/lib/toast';
import { computeSpectrumEnergy } from '@/shared/lib/voice';
import {
  buildDraftCommitArtifacts,
  buildSkipCommitArtifacts,
  createNonVoicePendingDraft,
} from './answer-record-builder';
import type { PendingDraft, PostRecordMode } from './types';
import { useStageAudioUrls } from './use-stage-audio-urls';

export interface UseInterviewStageControllerParams {
  sessionId: string;
  definition: InterviewDefinition;
  targetQuestion: Extract<Question, { type: 'open' | 'binary' }>;
  activeForFlow: ActiveAnswer[];
  existingAnswer: ActiveAnswerRecord | null;
  isEditing: boolean;
  onStopPromptAudio: () => void;
  onUnlockPromptAudio?: () => void;
  onCommitAnswer: (record: ActiveAnswerRecord, droppedIds: Set<string>) => void;
  onCancelEdit: () => void;
}

export function useInterviewStageController({
  sessionId,
  definition,
  targetQuestion,
  activeForFlow,
  existingAnswer,
  isEditing,
  onStopPromptAudio,
  onUnlockPromptAudio,
  onCommitAnswer,
  onCancelEdit,
}: UseInterviewStageControllerParams) {
  const t = useT(definition.locale);
  const openInputMode = resolveOpenInputMode(definition);
  const [prevQuestionId, setPrevQuestionId] = useState(targetQuestion.id);
  const [postRecordMode, setPostRecordMode] = useState<PostRecordMode>('closed');
  const [draft, setDraft] = useState<PendingDraft | null>(null);
  const [textDraft, setTextDraft] = useState('');
  const [reviewingSaved, setReviewingSaved] = useState(false);
  const [branchDialogCount, setBranchDialogCount] = useState<number | null>(null);

  if (targetQuestion.id !== prevQuestionId) {
    setPrevQuestionId(targetQuestion.id);
    setDraft(null);
    setTextDraft('');
    setReviewingSaved(false);
    setPostRecordMode('closed');
    setBranchDialogCount(null);
  }

  const targetRef = useRef(targetQuestion);
  const definitionRef = useRef(definition);
  const activeForFlowRef = useRef(activeForFlow);
  const hasExistingRef = useRef(Boolean(existingAnswer));
  const skepticismDeclinedQidRef = useRef<string | null>(null);
  const resetRecordRef = useRef<(() => void) | null>(null);
  const pendingCompletionDraftRef = useRef<PendingDraft | null>(null);
  const choreoTimersRef = useRef<number[]>([]);
  useEffect(() => {
    targetRef.current = targetQuestion;
    definitionRef.current = definition;
    activeForFlowRef.current = activeForFlow;
    hasExistingRef.current = Boolean(existingAnswer);
    if (skepticismDeclinedQidRef.current && skepticismDeclinedQidRef.current !== targetQuestion.id) {
      skepticismDeclinedQidRef.current = null;
    }
  });

  const clearChoreoTimers = useCallback(() => {
    for (const timerId of choreoTimersRef.current) {
      window.clearTimeout(timerId);
    }
    choreoTimersRef.current = [];
    pendingCompletionDraftRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      clearChoreoTimers();
    };
  }, [clearChoreoTimers, targetQuestion.id]);

  const { draftAudioSrc, savedAudioSrc } = useStageAudioUrls(sessionId, draft, existingAnswer);

  const openAfterPromptAudio = useCallback(() => {
    if (hasExistingRef.current) return;
    const current = targetRef.current;
    const priorAnsweredCount = activeForFlowRef.current.filter(
      (a) => a.questionId !== current.id,
    ).length;
    const shouldCheckSkepticism =
      skepticismDeclinedQidRef.current !== current.id &&
      isQuestionSkepticismActive(definitionRef.current, current, priorAnsweredCount);
    const currentOpenMode = resolveOpenInputMode(definitionRef.current);
    setPostRecordMode((prev) => {
      if (prev !== 'closed') return prev;
      if (current.type === 'binary') return 'picking';
      if (shouldCheckSkepticism) return 'skepticism_check';
      if (currentOpenMode === 'per_question') return 'input_choice';
      if (currentOpenMode === 'text_only') return 'text_input';
      return 'ready';
    });
  }, []);

  const commitDraftOptimistically = useCallback(
    async (pending: PendingDraft) => {
      const { payload, nextRecord } = buildDraftCommitArtifacts(pending);
      const candidateActive: ActiveAnswer[] = [
        ...activeForFlow.filter((a) => a.questionId !== pending.questionId),
        { questionId: pending.questionId, polarity: pending.polarity },
      ];
      const droppedIds = new Set(offPathAnswerIds(definition, candidateActive));

      onCommitAnswer(nextRecord, droppedIds);
      setDraft(null);
      setReviewingSaved(false);
      setPostRecordMode('closed');
      resetRecordRef.current?.();

      await enqueueOutboxAnswer({
        sessionId,
        payload,
        audioBlob: pending.blob,
        audioMime: pending.mime,
        audioDurationMs: pending.durationMs,
        audioUploaded: pending.audioUploaded,
      });
    },
    [activeForFlow, definition, onCommitAnswer, sessionId],
  );

  const playCompletionAndCommit = useCallback(
    (pending: PendingDraft) => {
      if (!pending.blob) {
        void commitDraftOptimistically(pending);
        return;
      }

      clearChoreoTimers();
      pendingCompletionDraftRef.current = pending;
      setPostRecordMode('completing_check');

      const messageTimer = window.setTimeout(() => {
        setPostRecordMode('completing_message');
      }, RECORDING_PROGRESS_CONFIG.CHECKMARK_DRAW_MS);

      const commitTimer = window.setTimeout(() => {
        const nextDraft = pendingCompletionDraftRef.current;
        pendingCompletionDraftRef.current = null;
        choreoTimersRef.current = [];
        if (nextDraft) {
          void commitDraftOptimistically(nextDraft);
        }
      }, RECORDING_PROGRESS_CONFIG.CHECKMARK_DRAW_MS + RECORDING_PROGRESS_CONFIG.MESSAGE_HOLD_MS);

      choreoTimersRef.current = [messageTimer, commitTimer];
    },
    [clearChoreoTimers, commitDraftOptimistically],
  );

  const finalizeDraftWithBranchGuard = useCallback(
    async (pending: PendingDraft) => {
      if (isEditing) {
        const candidate: ActiveAnswer[] = [
          ...activeForFlow.filter((a) => a.questionId !== pending.questionId),
          { questionId: pending.questionId, polarity: pending.polarity },
        ];
        const offCount = offPathAnswerIds(definition, candidate).length;
        if (offCount > 0) {
          setDraft(pending);
          setBranchDialogCount(offCount);
          return;
        }
      }
      playCompletionAndCommit(pending);
    },
    [activeForFlow, definition, isEditing, playCompletionAndCommit],
  );

  const handleCaptured = useCallback(
    async (captured: RecordedDraft) => {
      const question = targetRef.current;
      const transcript = captured.browserTranscript?.trim() || null;
      const transcriptSource: TranscriptSource = transcript ? captured.transcriptSource : 'none';
      const transcriptStatus: TranscriptStatus = transcript
        ? 'done'
        : captured.blob
          ? 'pending'
          : 'none';

      const nextDraft: PendingDraft = {
        questionId: question.id,
        answerId: captured.answerId,
        blob: captured.blob,
        mime: captured.mime,
        durationMs: captured.durationMs,
        audioPath: null,
        audioStorageProvider: null,
        audioSizeBytes: captured.blob ? captured.blob.size : null,
        audioUploaded: !captured.blob,
        transcript,
        transcriptSource,
        transcriptStatus,
        confidence: transcript ? captured.confidence : null,
        polarity: null,
        strategy: captured.strategy,
        degradedReason: captured.degraded,
      };

      setReviewingSaved(false);
      setDraft(nextDraft);

      // Only show synchronous confirm sheet when a transcript already exists locally
      // (live STT / Web Speech); server background STT advances straight to the next question.
      if (definition.settings.review.perAnswerConfirm && transcript) {
        setPostRecordMode('confirming');
        return;
      }

      await finalizeDraftWithBranchGuard(nextDraft);
    },
    [definition.settings.review.perAnswerConfirm, finalizeDraftWithBranchGuard],
  );

  const liveSttEnabled = isLiveSttEnabled();

  const transcribeLiveChunk = useCallback(
    (wavBlob: Blob, signal: AbortSignal) => transcribeLiveAudioChunk(sessionId, wavBlob, signal),
    [sessionId],
  );

  const effectiveMaxAnswerSeconds =
    targetQuestion.type === 'open' && targetQuestion.maxAnswerSeconds
      ? targetQuestion.maxAnswerSeconds
      : definition.settings.maxAnswerSeconds;

  const recorder = useRecordAnswer({
    locale: definition.locale,
    maxAnswerSeconds: effectiveMaxAnswerSeconds,
    onCaptured: handleCaptured,
    transcribeLiveChunk: liveSttEnabled ? transcribeLiveChunk : undefined,
  });

  useEffect(() => {
    resetRecordRef.current = recorder.resetRecord;
  }, [recorder.resetRecord]);

  const rawBlockedReason = recorder.state.matches('blocked')
    ? recorder.state.context.errorReason
    : null;
  const blockedReason = rawBlockedReason === 'too-short' ? null : rawBlockedReason;
  const { resetRecord } = recorder;

  useEffect(() => {
    if (rawBlockedReason !== 'too-short') return;
    staggeredToast.enqueue({
      id: 'recording-too-short',
      scope: 'question-context',
      kind: 'warning',
      message: t.nothingHeard,
      durationMs: 4000,
    });
    resetRecord();
  }, [rawBlockedReason, resetRecord, t.nothingHeard]);

  const drawerMode = recorder.state.matches('recording')
    ? ('recording' as const)
    : recorder.state.matches('finalizing')
      ? ('transcribing' as const)
      : postRecordMode;
  const isDrawerOpen = drawerMode !== 'closed';
  const voiceLevel =
    drawerMode === 'recording' ? computeSpectrumEnergy(recorder.state.context.bars) : 0;

  function openSavedAnswerReview() {
    if (!existingAnswer) return;
    onStopPromptAudio();
    setDraft(null);
    setReviewingSaved(true);
    setPostRecordMode('confirming');
  }

  function handleKeepConfirmed() {
    onUnlockPromptAudio?.();
    if (draft) {
      void finalizeDraftWithBranchGuard(draft);
      return;
    }
    if (reviewingSaved) {
      setReviewingSaved(false);
      setPostRecordMode('closed');
      onCancelEdit();
    }
  }

  function openOpenAnswerEntry() {
    onStopPromptAudio();
    if (openInputMode === 'text_only') {
      setPostRecordMode('text_input');
      return;
    }
    if (openInputMode === 'per_question') {
      setPostRecordMode('input_choice');
      return;
    }
    setPostRecordMode('closed');
    void recorder.tapMic();
  }

  function chooseVoiceInput() {
    onStopPromptAudio();
    setPostRecordMode('closed');
    recorder.resetRecord();
    void recorder.tapMic();
  }

  function chooseTextInput() {
    onStopPromptAudio();
    recorder.resetRecord();
    setPostRecordMode('text_input');
  }

  function handleSubmitTextAnswer(rawText: string) {
    const trimmed = rawText.trim();
    if (!trimmed) return;
    onUnlockPromptAudio?.();
    setTextDraft('');
    void finalizeDraftWithBranchGuard(
      createNonVoicePendingDraft({
        questionId: targetQuestion.id,
        transcript: trimmed,
        polarity: null,
        strategy: 'text_only',
      }),
    );
  }

  function handleDismissDrawer() {
    if (postRecordMode === 'completing_check' || postRecordMode === 'completing_message') {
      return;
    }
    if (drawerMode === 'recording') {
      recorder.cancelAnswer();
    } else if (draft) {
      recorder.resetRecord();
    }
    setDraft(null);
    setTextDraft('');
    setReviewingSaved(false);
    setPostRecordMode('closed');
  }

  function handleChangeDraft() {
    sendSessionEventsBeacon(sessionId, [
      { type: 'answer.redone', payload: { questionId: targetQuestion.id } },
    ]);
    onStopPromptAudio();
    const priorTypedText =
      draft?.strategy === 'text_only'
        ? (draft.transcript ?? '')
        : reviewingSaved && existingAnswer?.inputMethod === 'text'
          ? (existingAnswer.transcript ?? '')
          : '';
    setDraft(null);
    setReviewingSaved(false);

    if (targetQuestion.type === 'binary') {
      setPostRecordMode('picking');
      return;
    }

    recorder.resetRecord();
    if (priorTypedText) {
      setTextDraft(priorTypedText);
    }
    if (openInputMode === 'text_only') {
      setPostRecordMode('text_input');
      return;
    }
    if (openInputMode === 'per_question') {
      setPostRecordMode('input_choice');
      return;
    }
    setPostRecordMode('closed');
    void recorder.tapMic();
  }

  async function commitNonVoiceSkip(degradedReason: string | null) {
    if (targetQuestion.type !== 'open') return;
    if (degradedReason === null && !targetQuestion.optional) return;
    onUnlockPromptAudio?.();
    onStopPromptAudio();
    setDraft(null);
    setReviewingSaved(false);
    setPostRecordMode('closed');
    const { payload, nextRecord } = buildSkipCommitArtifacts(targetQuestion.id, degradedReason);
    onCommitAnswer(nextRecord, new Set());
    resetRecordRef.current?.();
    await enqueueOutboxAnswer({
      sessionId,
      payload,
      audioBlob: null,
      audioMime: '',
      audioUploaded: true,
    });
  }

  return {
    openInputMode, draft, textDraft, setTextDraft, reviewingSaved, branchDialogCount,
    draftAudioSrc, savedAudioSrc, liveSttEnabled, maxAnswerSeconds: effectiveMaxAnswerSeconds,
    recorder, showPrimer: recorder.state.matches('primer'), blockedReason, drawerMode, isDrawerOpen,
    voiceLevel, openAfterPromptAudio, openOpenAnswerEntry, chooseVoiceInput, chooseTextInput,
    handleSubmitTextAnswer, openSavedAnswerReview, handleKeepConfirmed, handleDismissDrawer,
    handleChangeDraft,
    handleSkipOptional: () => commitNonVoiceSkip(null),
    handleConfirmPreviouslyAnswered: () =>
      commitNonVoiceSkip(PREVIOUSLY_ANSWERED_CAPTURE_REASON),
    handleDeclinePreviouslyAnswered: () => {
      skepticismDeclinedQidRef.current = targetQuestion.id;
      openOpenAnswerEntry();
    },
    handleSelectBinaryChoice: (polarity: Polarity) => {
      if (targetQuestion.type !== 'binary') return;
      onUnlockPromptAudio?.();
      onStopPromptAudio();
      void finalizeDraftWithBranchGuard(
        createNonVoicePendingDraft({
          questionId: targetQuestion.id,
          transcript: targetQuestion[polarity].label,
          polarity,
          strategy: 'tap_only',
        }),
      );
    },
    startBinaryPicker: () => {
      onStopPromptAudio();
      setPostRecordMode('picking');
    },
    startFromReady: () => {
      onStopPromptAudio();
      setPostRecordMode('closed');
      void recorder.tapMic();
    },
    cancelBranchChange: () => {
      setBranchDialogCount(null);
      if (targetQuestion.type === 'binary') {
        setPostRecordMode('picking');
      }
    },
    confirmBranchChange: () => {
      setBranchDialogCount(null);
      if (draft) playCompletionAndCommit(draft);
    },
  };
}
