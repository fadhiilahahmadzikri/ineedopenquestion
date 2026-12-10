'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { ActiveAnswerRecord, TranscriptSource, TranscriptStatus } from '@/entities/answer';
import {
  offPathAnswerIds,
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
  type CommitAnswerRequest,
} from '@/features/submit-answer';
import { isLiveSttEnabled, RECORDING_PROGRESS_CONFIG } from '@/shared/config';
import { useT } from '@/shared/i18n';
import { staggeredToast } from '@/shared/lib/toast';
import { computeSpectrumEnergy } from '@/shared/lib/voice';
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
  onCommitAnswer,
  onCancelEdit,
}: UseInterviewStageControllerParams) {
  const t = useT(definition.locale);
  const [prevQuestionId, setPrevQuestionId] = useState(targetQuestion.id);
  const [postRecordMode, setPostRecordMode] = useState<PostRecordMode>('closed');
  const [draft, setDraft] = useState<PendingDraft | null>(null);
  const [reviewingSaved, setReviewingSaved] = useState(false);
  const [branchDialogCount, setBranchDialogCount] = useState<number | null>(null);

  if (targetQuestion.id !== prevQuestionId) {
    setPrevQuestionId(targetQuestion.id);
    setDraft(null);
    setReviewingSaved(false);
    setPostRecordMode('closed');
    setBranchDialogCount(null);
  }

  const targetRef = useRef(targetQuestion);
  const hasExistingRef = useRef(Boolean(existingAnswer));
  const resetRecordRef = useRef<(() => void) | null>(null);
  const pendingCompletionDraftRef = useRef<PendingDraft | null>(null);
  const choreoTimersRef = useRef<number[]>([]);
  useEffect(() => {
    targetRef.current = targetQuestion;
    hasExistingRef.current = Boolean(existingAnswer);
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
    setPostRecordMode((prev) => {
      if (prev !== 'closed') return prev;
      return current.type === 'binary' ? 'picking' : 'ready';
    });
  }, []);

  const commitDraftOptimistically = useCallback(
    async (pending: PendingDraft) => {
      const payload: CommitAnswerRequest = {
        answerId: pending.answerId,
        questionId: pending.questionId,
        inputMethod: pending.blob ? 'voice' : 'tap',
        polarity: pending.polarity,
        transcript: pending.transcript,
        transcriptSource: pending.transcriptSource,
        transcriptConfidence: pending.confidence,
        audio:
          pending.audioPath && pending.audioStorageProvider
            ? {
                provider: pending.audioStorageProvider,
                path: pending.audioPath,
                mime: pending.mime,
                durationMs: pending.durationMs,
                sizeBytes: pending.audioSizeBytes ?? pending.blob?.size ?? 0,
              }
            : null,
        capture: {
          strategy: pending.strategy,
          degradedReason: pending.degradedReason,
        },
      };

      const candidateActive: ActiveAnswer[] = [
        ...activeForFlow.filter((a) => a.questionId !== pending.questionId),
        { questionId: pending.questionId, polarity: pending.polarity },
      ];
      const droppedIds = new Set(offPathAnswerIds(definition, candidateActive));

      const nextRecord: ActiveAnswerRecord = {
        id: pending.answerId,
        questionId: pending.questionId,
        inputMethod: payload.inputMethod,
        polarity: pending.polarity,
        transcript: pending.transcript,
        transcriptSource: pending.transcriptSource,
        transcriptStatus: pending.transcriptStatus,
        transcriptError: null,
        transcriptConfidence: pending.confidence,
        audioPath: pending.audioPath,
        audioStorageProvider: pending.audioStorageProvider,
        audioMime: pending.mime || null,
        audioDurationMs: pending.durationMs,
        audioSizeBytes: pending.audioSizeBytes ?? pending.blob?.size ?? null,
        audioArchivedAt: null,
        createdAt: new Date().toISOString(),
      };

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
    setReviewingSaved(false);
    setPostRecordMode('closed');
  }

  function handleChangeDraft() {
    sendSessionEventsBeacon(sessionId, [
      { type: 'answer.redone', payload: { questionId: targetQuestion.id } },
    ]);
    onStopPromptAudio();
    setDraft(null);
    setReviewingSaved(false);

    if (targetQuestion.type === 'binary') {
      setPostRecordMode('picking');
      return;
    }

    setPostRecordMode('closed');
    recorder.resetRecord();
    void recorder.tapMic();
  }

  async function handleSkipOptional() {
    if (targetQuestion.type !== 'open' || !targetQuestion.optional) return;
    onStopPromptAudio();
    const answerId = crypto.randomUUID();
    const nextRecord: ActiveAnswerRecord = {
      id: answerId,
      questionId: targetQuestion.id,
      inputMethod: 'skip',
      polarity: null,
      transcript: null,
      transcriptSource: 'none',
      transcriptStatus: 'none',
      transcriptError: null,
      transcriptConfidence: null,
      audioPath: null,
      audioStorageProvider: null,
      audioMime: null,
      audioDurationMs: null,
      audioSizeBytes: null,
      audioArchivedAt: null,
      createdAt: new Date().toISOString(),
    };
    onCommitAnswer(nextRecord, new Set());
    resetRecordRef.current?.();
    await enqueueOutboxAnswer({
      sessionId,
      payload: {
        answerId,
        questionId: targetQuestion.id,
        inputMethod: 'skip',
        polarity: null,
        transcript: null,
        transcriptSource: 'none',
        transcriptConfidence: null,
        audio: null,
        capture: { strategy: 'tap_only', degradedReason: null },
      },
      audioBlob: null,
      audioMime: '',
      audioUploaded: true,
    });
  }

  function handleSelectBinaryChoice(polarity: Polarity) {
    if (targetQuestion.type !== 'binary') return;
    onStopPromptAudio();
    const tapDraft: PendingDraft = {
      questionId: targetQuestion.id,
      answerId: crypto.randomUUID(),
      blob: null,
      mime: '',
      durationMs: 0,
      audioPath: null,
      audioStorageProvider: null,
      audioSizeBytes: null,
      audioUploaded: true,
      transcript: targetQuestion[polarity].label,
      transcriptSource: 'none',
      transcriptStatus: 'done',
      confidence: null,
      polarity,
      strategy: 'tap_only',
      degradedReason: null,
    };
    void finalizeDraftWithBranchGuard(tapDraft);
  }

  return {
    draft,
    reviewingSaved,
    branchDialogCount,
    draftAudioSrc,
    savedAudioSrc,
    liveSttEnabled,
    maxAnswerSeconds: effectiveMaxAnswerSeconds,
    recorder,
    showPrimer: recorder.state.matches('primer'),
    blockedReason,
    drawerMode,
    isDrawerOpen,
    voiceLevel,
    openAfterPromptAudio,
    openSavedAnswerReview,
    handleKeepConfirmed,
    handleDismissDrawer,
    handleChangeDraft,
    handleSkipOptional,
    handleSelectBinaryChoice,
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
