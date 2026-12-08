'use client';

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Volume2Icon } from 'lucide-react';
import type { ActiveAnswerRecord, TranscriptSource } from '@/entities/answer';
import {
  offPathAnswerIds,
  type ActiveAnswer,
  type InterviewDefinition,
  type Polarity,
  type Question,
} from '@/entities/interview';
import { QuestionCard } from '@/entities/question';
import {
  MicButton,
  PermissionDenied,
  PermissionPrimer,
  UnsupportedBrowser,
  useRecordAnswer,
  type RecordedDraft,
} from '@/features/record-answer';
import {
  enqueueOutboxAnswer,
  getOutboxAnswerAudioBlob,
  sendSessionEventsBeacon,
  transcribeLiveAudioChunk,
  transcribeUploadedAudio,
  uploadAnswerAudio,
  type CommitAnswerRequest,
} from '@/features/submit-answer';
import { API_ROUTES, isLiveSttEnabled } from '@/shared/config';
import { useT } from '@/shared/i18n';
import { ApiHttpError } from '@/shared/api';
import { ERROR_CODES } from '@/shared/lib/errors';
import { staggeredToast } from '@/shared/lib/toast';
import { cn } from '@/shared/lib/utils';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { StageDrawerOverlays } from './StageDrawerOverlays';

export interface InterviewStageHandle {
  openAfterPromptAudio: () => void;
}

interface PendingDraft {
  questionId: string;
  answerId: string;
  blob: Blob | null;
  mime: string;
  durationMs: number;
  audioPath: string | null;
  audioSizeBytes: number | null;
  audioUploaded: boolean;
  transcript: string | null;
  transcriptSource: TranscriptSource;
  confidence: number | null;
  polarity: Polarity | null;
  strategy: 'concurrent' | 'audio_only' | 'tap_only';
  degradedReason: string | null;
}

interface InterviewStageProps {
  sessionId: string;
  definition: InterviewDefinition;
  targetQuestion: Extract<Question, { type: 'open' | 'binary' }>;
  activeForFlow: ActiveAnswer[];
  existingAnswer?: ActiveAnswerRecord | null;
  isEditing: boolean;
  outboxPendingCount: number;
  outboxFailedCount: number;
  outboxFirstFailedCode: string | null;
  onStopPromptAudio: () => void;
  onRetryOutbox: () => void;
  onCommitAnswer: (record: ActiveAnswerRecord, droppedIds: Set<string>) => void;
  onCancelEdit: () => void;
}

export const InterviewStage = forwardRef<InterviewStageHandle, InterviewStageProps>(
  function InterviewStage(
    {
      sessionId,
      definition,
      targetQuestion,
      activeForFlow,
      existingAnswer = null,
      isEditing,
      outboxPendingCount,
      outboxFailedCount,
      outboxFirstFailedCode,
      onStopPromptAudio,
      onRetryOutbox,
      onCommitAnswer,
      onCancelEdit,
    },
    ref,
  ) {
    const t = useT(definition.locale);
    const [prevQuestionId, setPrevQuestionId] = useState(targetQuestion.id);
    const [postRecordMode, setPostRecordMode] = useState<
      'closed' | 'ready' | 'transcribing' | 'picking' | 'confirming'
    >('closed');
    const [draft, setDraft] = useState<PendingDraft | null>(null);
    const [outboxAudio, setOutboxAudio] = useState<{ answerId: string; url: string } | null>(null);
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
    useEffect(() => {
      targetRef.current = targetQuestion;
      hasExistingRef.current = Boolean(existingAnswer);
    });

    const draftAudioSrc = useMemo(
      () => (draft?.blob ? URL.createObjectURL(draft.blob) : null),
      [draft?.blob],
    );

    useEffect(() => {
      if (!draftAudioSrc) return undefined;
      return () => {
        URL.revokeObjectURL(draftAudioSrc);
      };
    }, [draftAudioSrc]);

    // Prefer local outbox blob if still offline/uploading; fall back to authenticated session stream.
    useEffect(() => {
      if (!existingAnswer) return undefined;

      const targetAnswerId = existingAnswer.id;
      let active = true;
      let objectUrl: string | null = null;

      void getOutboxAnswerAudioBlob(sessionId, targetAnswerId).then((blob) => {
        if (!active || !blob) return;
        objectUrl = URL.createObjectURL(blob);
        setOutboxAudio({ answerId: targetAnswerId, url: objectUrl });
      });

      return () => {
        active = false;
        if (objectUrl) {
          URL.revokeObjectURL(objectUrl);
        }
      };
    }, [existingAnswer, sessionId]);

    const savedAudioSrc = existingAnswer
      ? outboxAudio?.answerId === existingAnswer.id
        ? outboxAudio.url
        : existingAnswer.audioPath
          ? API_ROUTES.SESSION_ANSWER_AUDIO(sessionId, existingAnswer.id)
          : null
      : null;

    useImperativeHandle(
      ref,
      () => ({
        openAfterPromptAudio: () => {
          if (hasExistingRef.current) return;
          const current = targetRef.current;
          setPostRecordMode((prev) => {
            if (prev !== 'closed') return prev;
            return current.type === 'binary' ? 'picking' : 'ready';
          });
        },
      }),
      [],
    );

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
          audio: pending.audioPath
            ? {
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
          transcriptConfidence: pending.confidence,
          audioPath: pending.audioPath,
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

    const handleCaptured = useCallback(
      async (captured: RecordedDraft) => {
        const question = targetRef.current;
        let transcript = captured.browserTranscript;
        let transcriptSource: TranscriptSource = transcript ? captured.transcriptSource : 'none';
        let confidence = captured.confidence;
        let audioPath: string | null = null;
        let audioSizeBytes: number | null = captured.blob ? captured.blob.size : null;
        let audioUploaded = false;

        if (!transcript && captured.blob) {
          setPostRecordMode('transcribing');
          try {
            const uploaded = await uploadAnswerAudio(
              sessionId,
              captured.answerId,
              captured.blob,
              captured.mime,
            );
            audioPath = uploaded.path;
            audioSizeBytes = uploaded.sizeBytes;
            audioUploaded = true;

            const stt = await transcribeUploadedAudio(sessionId, {
              answerId: captured.answerId,
              audioPath: uploaded.path,
              questionId: question.id,
              mime: uploaded.mime,
            });
            if (stt.transcript.trim().length > 0) {
              transcript = stt.transcript.trim();
              transcriptSource = 'server_stt';
              confidence = stt.confidence;
            }
          } catch (error) {
            const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
            if (!offline) {
              const code = error instanceof ApiHttpError ? error.code : ERROR_CODES.STT_FAILED;
              console.warn('[voice-stt] Server transcription failed:', code, error);
              sendSessionEventsBeacon(sessionId, [
                { type: 'stt.failed', payload: { questionId: question.id, code } },
              ]);
              staggeredToast.enqueue({
                id: `stt-error:${captured.answerId}`,
                scope: 'question-context',
                kind: 'warning',
                message:
                  t.errors[code] ?? t.errors[ERROR_CODES.STT_FAILED] ?? t.syncFailedHint,
                durationMs: 5500,
              });
            }
          }
        }

        const nextDraft: PendingDraft = {
          questionId: question.id,
          answerId: captured.answerId,
          blob: captured.blob,
          mime: captured.mime,
          durationMs: captured.durationMs,
          audioPath,
          audioSizeBytes,
          audioUploaded,
          transcript,
          transcriptSource,
          confidence,
          polarity: null,
          strategy: captured.strategy,
          degradedReason: captured.degraded,
        };

        setReviewingSaved(false);
        setDraft(nextDraft);

        if (definition.settings.review.perAnswerConfirm) {
          setPostRecordMode('confirming');
          return;
        }

        await commitDraftOptimistically(nextDraft);
      },
      [
        commitDraftOptimistically,
        definition.settings.review.perAnswerConfirm,
        sessionId,
        t.errors,
        t.syncFailedHint,
      ],
    );

    const liveSttEnabled = isLiveSttEnabled();

    const transcribeLiveChunk = useCallback(
      (wavBlob: Blob, signal: AbortSignal) => transcribeLiveAudioChunk(sessionId, wavBlob, signal),
      [sessionId],
    );

    const recorder = useRecordAnswer({
      locale: definition.locale,
      maxAnswerSeconds:
        targetQuestion.type === 'open' && targetQuestion.maxAnswerSeconds
          ? targetQuestion.maxAnswerSeconds
          : definition.settings.maxAnswerSeconds,
      onCaptured: handleCaptured,
      transcribeLiveChunk: liveSttEnabled ? transcribeLiveChunk : undefined,
    });

    useEffect(() => {
      resetRecordRef.current = recorder.resetRecord;
    }, [recorder.resetRecord]);

    const drawerMode = recorder.state.matches('recording')
      ? 'recording'
      : recorder.state.matches('finalizing')
        ? 'transcribing'
        : postRecordMode;
    const isDrawerOpen = drawerMode !== 'closed';

    async function finalizeDraftWithBranchGuard(pending: PendingDraft) {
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
      await commitDraftOptimistically(pending);
    }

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
        transcriptConfidence: null,
        audioPath: null,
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
        audioSizeBytes: null,
        audioUploaded: true,
        transcript: targetQuestion[polarity].label,
        transcriptSource: 'none',
        confidence: null,
        polarity,
        strategy: 'tap_only',
        degradedReason: null,
      };
      void finalizeDraftWithBranchGuard(tapDraft);
    }

    const showPrimer = recorder.state.matches('primer');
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

    const savedPolarityLabel =
      existingAnswer && targetQuestion.type === 'binary' && existingAnswer.polarity
        ? targetQuestion[existingAnswer.polarity].label
        : null;

    const confirmTranscript = draft
      ? draft.transcript
      : reviewingSaved && existingAnswer
        ? existingAnswer.transcript
        : null;
    const confirmEmptyTranscriptText =
      reviewingSaved && existingAnswer?.inputMethod === 'skip' ? t.skippedAnswerNote : undefined;
    const confirmPolarity = draft
      ? draft.polarity
      : reviewingSaved && existingAnswer
        ? existingAnswer.polarity
        : null;
    const confirmPolarityLabel = draft ? null : reviewingSaved ? savedPolarityLabel : null;
    const confirmAudioSrc = draft ? draftAudioSrc : reviewingSaved ? savedAudioSrc : null;
    const confirmAudioDurationMs = draft
      ? draft.durationMs
      : reviewingSaved
        ? (existingAnswer?.audioDurationMs ?? null)
        : null;

    const hasSavedPreview = Boolean(existingAnswer && !isDrawerOpen);

    return (
      <>
        <main className="flex flex-1 flex-col items-center justify-center gap-6 px-2">
          <div
            className={cn(
              'w-full transition-all duration-300',
              isDrawerOpen && 'pointer-events-none opacity-35 blur-[1px]',
            )}
          >
            <QuestionCard
              question={targetQuestion}
              skipLabel={t.skipQuestion}
              onSkip={handleSkipOptional}
              disabled={isDrawerOpen}
            />
          </div>

          {hasSavedPreview && existingAnswer ? (
            <div className="w-full max-w-md rounded-2xl border border-white/[0.1] bg-[#191A1E]/85 p-3.5 text-left">
              <div className="flex items-center justify-between gap-2">
                <Badge variant="secondary">{t.savedAnswerBadge}</Badge>
                {savedPolarityLabel ? (
                  <Badge variant={existingAnswer.polarity === 'positive' ? 'default' : 'outline'}>
                    {savedPolarityLabel}
                  </Badge>
                ) : null}
              </div>
              <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-foreground/90">
                {existingAnswer.inputMethod === 'skip'
                  ? t.skippedAnswerNote
                  : existingAnswer.transcript && existingAnswer.transcript.trim().length > 0
                    ? `“${existingAnswer.transcript}”`
                    : t.noSpeechDetected}
              </p>
              <div className="mt-2.5 flex justify-end">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="border border-white/[0.08] bg-white/[0.08] text-white hover:bg-white/[0.14]"
                  onClick={openSavedAnswerReview}
                >
                  <Volume2Icon data-icon="inline-start" aria-hidden="true" />
                  {t.reviewSavedAnswer}
                </Button>
              </div>
            </div>
          ) : null}

          {isEditing && !isDrawerOpen ? (
            <button
              type="button"
              onClick={() => {
                onStopPromptAudio();
                recorder.resetRecord();
                onCancelEdit();
              }}
              className="text-xs text-muted-foreground underline underline-offset-4"
            >
              {t.cancel}
            </button>
          ) : null}

          {targetQuestion.type === 'open' && showPrimer ? (
            <PermissionPrimer
              locale={definition.locale}
              onAllow={() => void recorder.allowMic()}
              onCancel={recorder.resetRecord}
            />
          ) : targetQuestion.type === 'open' && blockedReason === 'in-app' ? (
            <UnsupportedBrowser locale={definition.locale} />
          ) : targetQuestion.type === 'open' && blockedReason ? (
            <PermissionDenied
              locale={definition.locale}
              reason={blockedReason}
              onRetry={() => {
                recorder.resetRecord();
                void recorder.tapMic();
              }}
            />
          ) : null}
        </main>

        <div className="flex flex-col items-center gap-4">
          {outboxPendingCount > 0 ? (
            <p className="text-xs text-muted-foreground">{t.saving(outboxPendingCount)}</p>
          ) : null}

          {outboxFailedCount > 0 ? (
            <Alert variant="destructive" className="w-full">
              <AlertDescription className="flex items-center justify-between gap-2">
                <span className="text-xs">
                  {outboxFirstFailedCode
                    ? (t.errors[outboxFirstFailedCode] ?? t.syncFailedHint)
                    : t.syncFailedHint}
                </span>
                <button
                  type="button"
                  onClick={onRetryOutbox}
                  className="shrink-0 text-xs font-medium underline underline-offset-4"
                >
                  {t.retrySync}
                </button>
              </AlertDescription>
            </Alert>
          ) : null}

          {targetQuestion.type === 'binary' ? (
            <Button
              type="button"
              size="lg"
              className="mb-2 h-12 w-full max-w-xs rounded-xl bg-white text-slate-950 hover:bg-white/90"
              disabled={isDrawerOpen}
              onClick={() => {
                if (existingAnswer) {
                  openSavedAnswerReview();
                  return;
                }
                onStopPromptAudio();
                setPostRecordMode('picking');
              }}
            >
              {existingAnswer ? t.reviewSavedAnswer : t.tapToChoose}
            </Button>
          ) : !showPrimer && !blockedReason ? (
            <MicButton
              label={existingAnswer ? t.reviewSavedAnswer : t.tapToAnswer}
              disabled={isDrawerOpen}
              onClick={() => {
                if (existingAnswer) {
                  openSavedAnswerReview();
                  return;
                }
                onStopPromptAudio();
                void recorder.tapMic();
              }}
            />
          ) : null}
        </div>

        <StageDrawerOverlays
          open={isDrawerOpen}
          mode={drawerMode}
          locale={definition.locale}
          targetQuestion={targetQuestion}
          elapsedMs={recorder.state.context.elapsedMs}
          bars={recorder.state.context.bars}
          caption={recorder.state.context.caption}
          silenceHint={recorder.state.context.silenceHint}
          degraded={
            Boolean(recorder.state.context.degradedReason) ||
            recorder.state.context.strategy === 'audio_only'
          }
          hasConfirmContent={Boolean(draft) || (reviewingSaved && Boolean(existingAnswer))}
          hasUnsavedDraft={Boolean(draft)}
          showLiveCaption={liveSttEnabled}
          confirmTitle={draft ? undefined : reviewingSaved ? t.savedAnswerTitle : undefined}
          confirmTranscript={confirmTranscript}
          confirmEmptyTranscriptText={confirmEmptyTranscriptText}
          confirmPolarity={confirmPolarity}
          confirmPolarityLabel={confirmPolarityLabel}
          confirmAudioSrc={confirmAudioSrc}
          confirmAudioDurationMs={confirmAudioDurationMs}
          branchDialogCount={branchDialogCount}
          onFinishRecording={() => void recorder.finishAnswer()}
          onCancelRecording={handleDismissDrawer}
          onStartFromReady={() => {
            onStopPromptAudio();
            setPostRecordMode('closed');
            void recorder.tapMic();
          }}
          onDismissReady={handleDismissDrawer}
          onSelectBinary={handleSelectBinaryChoice}
          onKeepDraft={handleKeepConfirmed}
          onChangeDraft={handleChangeDraft}
          onCancelBranchChange={() => {
            setBranchDialogCount(null);
            if (targetQuestion.type === 'binary') {
              setPostRecordMode('picking');
            }
          }}
          onConfirmBranchChange={() => {
            setBranchDialogCount(null);
            if (draft) void commitDraftOptimistically(draft);
          }}
        />
      </>
    );
  },
);
