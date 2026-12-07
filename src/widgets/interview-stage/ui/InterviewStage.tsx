'use client';

import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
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
  sendSessionEventsBeacon,
  transcribeUploadedAudio,
  uploadAnswerAudio,
  type CommitAnswerRequest,
} from '@/features/submit-answer';
import { useT } from '@/shared/i18n';
import { staggeredToast } from '@/shared/lib/toast';
import { cn } from '@/shared/lib/utils';
import { Alert, AlertDescription } from '@/shared/ui/alert';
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
    const [postRecordMode, setPostRecordMode] = useState<
      'closed' | 'ready' | 'transcribing' | 'picking' | 'confirming'
    >('closed');
    const [draft, setDraft] = useState<PendingDraft | null>(null);
    const [branchDialogCount, setBranchDialogCount] = useState<number | null>(null);

    const targetRef = useRef(targetQuestion);
    const resetRecordRef = useRef<(() => void) | null>(null);
    useEffect(() => {
      targetRef.current = targetQuestion;
    });

    useImperativeHandle(
      ref,
      () => ({
        openAfterPromptAudio: () => {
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
        let transcriptSource: TranscriptSource = transcript ? 'web_speech' : 'none';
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
          } catch {
            // Audio stays safely queued in outbox; continue gracefully to confirmation.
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

        setDraft(nextDraft);

        if (definition.settings.review.perAnswerConfirm) {
          setPostRecordMode('confirming');
          return;
        }

        await commitDraftOptimistically(nextDraft);
      },
      [commitDraftOptimistically, definition.settings.review.perAnswerConfirm, sessionId],
    );

    const recorder = useRecordAnswer({
      locale: definition.locale,
      maxAnswerSeconds:
        targetQuestion.type === 'open' && targetQuestion.maxAnswerSeconds
          ? targetQuestion.maxAnswerSeconds
          : definition.settings.maxAnswerSeconds,
      onCaptured: handleCaptured,
    });

    useEffect(() => {
      resetRecordRef.current = recorder.resetRecord;
    }, [recorder.resetRecord]);

    const drawerMode = recorder.state.matches('recording') ? 'recording' : postRecordMode;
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

    function handleChangeDraft() {
      sendSessionEventsBeacon(sessionId, [
        { type: 'answer.redone', payload: { questionId: targetQuestion.id } },
      ]);
      onStopPromptAudio();
      setDraft(null);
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
                onStopPromptAudio();
                setPostRecordMode('picking');
              }}
            >
              {t.tapToChoose}
            </Button>
          ) : !showPrimer && !blockedReason ? (
            <MicButton
              label={t.tapToAnswer}
              disabled={isDrawerOpen}
              onClick={() => {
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
          degraded={Boolean(recorder.state.context.degradedReason)}
          hasDraft={Boolean(draft)}
          draftTranscript={draft?.transcript ?? null}
          branchDialogCount={branchDialogCount}
          onFinishRecording={() => void recorder.finishAnswer()}
          onCancelRecording={() => {
            recorder.cancelAnswer();
            setPostRecordMode('closed');
          }}
          onStartFromReady={() => {
            onStopPromptAudio();
            setPostRecordMode('closed');
            void recorder.tapMic();
          }}
          onDismissReady={() => setPostRecordMode('closed')}
          onSelectBinary={handleSelectBinaryChoice}
          onKeepDraft={() => {
            if (draft) void finalizeDraftWithBranchGuard(draft);
          }}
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
