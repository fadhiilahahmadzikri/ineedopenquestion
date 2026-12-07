'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { ActiveAnswerRecord, TranscriptSource } from '@/entities/answer';
import {
  classifyBinary,
  getQuestionLexicon,
  offPathAnswerIds,
  type ActiveAnswer,
  type InterviewDefinition,
  type Polarity,
  type Question,
} from '@/entities/interview';
import { QuestionCard } from '@/entities/question';
import { PolarityPicker } from '@/features/classify-binary-answer';
import { ConfirmAnswer } from '@/features/confirm-answer';
import { BranchChangeDialog } from '@/features/edit-answer';
import {
  MicButton,
  PermissionDenied,
  PermissionPrimer,
  RecordingDrawer,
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
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Spinner } from '@/shared/ui/spinner';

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
  onRetryOutbox: () => void;
  onCommitAnswer: (record: ActiveAnswerRecord, droppedIds: Set<string>) => void;
  onCancelEdit: () => void;
}

export function InterviewStage({
  sessionId,
  definition,
  targetQuestion,
  activeForFlow,
  isEditing,
  outboxPendingCount,
  outboxFailedCount,
  outboxFirstFailedCode,
  onRetryOutbox,
  onCommitAnswer,
  onCancelEdit,
}: InterviewStageProps) {
  const t = useT(definition.locale);
  const [postRecordMode, setPostRecordMode] = useState<
    'closed' | 'transcribing' | 'picking' | 'confirming'
  >('closed');
  const [draft, setDraft] = useState<PendingDraft | null>(null);
  const [branchDialogCount, setBranchDialogCount] = useState<number | null>(null);

  const targetRef = useRef(targetQuestion);
  const resetRecordRef = useRef<(() => void) | null>(null);
  useEffect(() => {
    targetRef.current = targetQuestion;
  });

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
      let polarity: Polarity | null = null;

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
            polarity = stt.polarity;
          }
        } catch {
          // Audio remains safely uploaded or queued; continue gracefully to picker/confirm.
        }
      }

      if (question.type === 'binary' && !polarity && transcript) {
        const cls = classifyBinary(transcript, getQuestionLexicon(definition.locale, question));
        if (cls.kind === 'match') {
          polarity = cls.polarity;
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
        polarity,
        strategy: captured.strategy,
        degradedReason: captured.degraded,
      };

      setDraft(nextDraft);

      if (question.type === 'binary' && !polarity) {
        setPostRecordMode('picking');
        return;
      }

      if (definition.settings.review.perAnswerConfirm) {
        setPostRecordMode('confirming');
        return;
      }

      await commitDraftOptimistically(nextDraft);
    },
    [
      commitDraftOptimistically,
      definition.locale,
      definition.settings.review.perAnswerConfirm,
      sessionId,
    ],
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

  async function handleKeepDraft() {
    if (!draft) return;
    if (isEditing) {
      const candidate: ActiveAnswer[] = [
        ...activeForFlow.filter((a) => a.questionId !== draft.questionId),
        { questionId: draft.questionId, polarity: draft.polarity },
      ];
      const offCount = offPathAnswerIds(definition, candidate).length;
      if (offCount > 0) {
        setBranchDialogCount(offCount);
        return;
      }
    }
    await commitDraftOptimistically(draft);
  }

  function handleChangeDraft() {
    sendSessionEventsBeacon(sessionId, [
      { type: 'answer.redone', payload: { questionId: targetQuestion.id } },
    ]);
    setDraft(null);
    setPostRecordMode('closed');
    recorder.resetRecord();
    void recorder.tapMic();
  }

  async function handleSkipOptional() {
    if (targetQuestion.type !== 'open' || !targetQuestion.optional) return;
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

  const polarityLabel =
    targetQuestion.type === 'binary' && draft?.polarity
      ? targetQuestion[draft.polarity].label
      : null;

  const showPrimer = recorder.state.matches('primer');
  const blockedReason = recorder.state.matches('blocked')
    ? recorder.state.context.errorReason
    : null;

  return (
    <>
      <main className="flex flex-1 flex-col items-center justify-center gap-8 px-2">
        <QuestionCard
          question={targetQuestion}
          skipLabel={t.skipQuestion}
          onSkip={handleSkipOptional}
          disabled={drawerMode !== 'closed'}
        />

        {isEditing ? (
          <button
            type="button"
            onClick={() => {
              recorder.resetRecord();
              onCancelEdit();
            }}
            className="text-xs text-muted-foreground underline underline-offset-4"
          >
            {t.cancel}
          </button>
        ) : null}

        {showPrimer ? (
          <PermissionPrimer
            locale={definition.locale}
            onAllow={() => void recorder.allowMic()}
            onCancel={recorder.resetRecord}
          />
        ) : blockedReason === 'in-app' ? (
          <UnsupportedBrowser locale={definition.locale} />
        ) : blockedReason ? (
          <div className="flex w-full flex-col gap-3">
            <PermissionDenied
              locale={definition.locale}
              reason={blockedReason}
              onRetry={() => {
                recorder.resetRecord();
                void recorder.tapMic();
              }}
            />
            {targetQuestion.type === 'binary' ? (
              <PolarityPicker
                locale={definition.locale}
                question={targetQuestion}
                onSelect={(polarity) => {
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
                    degradedReason: blockedReason,
                  };
                  void commitDraftOptimistically(tapDraft);
                }}
              />
            ) : null}
          </div>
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

        {!showPrimer && !blockedReason ? (
          <MicButton
            label={t.tapToAnswer}
            disabled={drawerMode !== 'closed'}
            onClick={() => void recorder.tapMic()}
          />
        ) : null}
      </div>

      <RecordingDrawer
        open={drawerMode !== 'closed'}
        mode={drawerMode}
        locale={definition.locale}
        elapsedMs={recorder.state.context.elapsedMs}
        bars={recorder.state.context.bars}
        caption={recorder.state.context.caption}
        silenceHint={recorder.state.context.silenceHint}
        degraded={Boolean(recorder.state.context.degradedReason)}
        onFinish={() => void recorder.finishAnswer()}
        onCancelConfirmed={() => {
          recorder.cancelAnswer();
          setPostRecordMode('closed');
        }}
      >
        {drawerMode === 'transcribing' ? (
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <Spinner className="size-6" />
            <p className="text-sm text-muted-foreground">{t.transcribing}</p>
          </div>
        ) : null}

        {drawerMode === 'picking' && targetQuestion.type === 'binary' ? (
          <PolarityPicker
            locale={definition.locale}
            question={targetQuestion}
            onSelect={(polarity) => {
              if (!draft) return;
              const updated = { ...draft, polarity };
              setDraft(updated);
              if (definition.settings.review.perAnswerConfirm) {
                setPostRecordMode('confirming');
              } else {
                void commitDraftOptimistically(updated);
              }
            }}
          />
        ) : null}

        {drawerMode === 'confirming' && draft ? (
          <ConfirmAnswer
            locale={definition.locale}
            transcript={draft.transcript}
            polarity={draft.polarity}
            polarityLabel={polarityLabel}
            onKeep={() => void handleKeepDraft()}
            onChange={handleChangeDraft}
          />
        ) : null}
      </RecordingDrawer>

      <BranchChangeDialog
        open={branchDialogCount !== null}
        locale={definition.locale}
        supersededCount={branchDialogCount ?? 0}
        onCancel={() => setBranchDialogCount(null)}
        onConfirm={() => {
          setBranchDialogCount(null);
          if (draft) void commitDraftOptimistically(draft);
        }}
      />
    </>
  );
}
