'use client';

import { forwardRef, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { FileTextIcon } from 'lucide-react';
import type { ActiveAnswerRecord } from '@/entities/answer';
import type { ActiveAnswer, InterviewDefinition, Question } from '@/entities/interview';
import { QuestionCard } from '@/entities/question';
import {
  MicButton,
  PermissionDenied,
  PermissionPrimer,
  UnsupportedBrowser,
} from '@/features/record-answer';
import { useT } from '@/shared/i18n';
import {
  deriveCueWordsWithTimings,
  findActiveSrtCue,
  parseSrtCues,
  type TimedSrtWord,
} from '@/shared/lib/stt';
import { cn } from '@/shared/lib/utils';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import { RetroGhostMascot } from '@/shared/ui/retro-ghost';
import { useInterviewStageController } from '../model/use-interview-stage-controller';
import { QuestionTextDrawer } from './QuestionTextDrawer';
import { SavedAnswerPreviewCard } from './SavedAnswerPreviewCard';
import { StageDrawerOverlays } from './StageDrawerOverlays';

export interface InterviewStageHandle {
  openAfterPromptAudio: () => void;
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
  hasPromptAudio?: boolean;
  isPromptAudioPlaying?: boolean;
  promptAudioTimeSec?: number;
  promptAudioWords?: readonly TimedSrtWord[];
  onReplayPromptAudio?: () => void;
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
      hasPromptAudio = false,
      isPromptAudioPlaying = false,
      promptAudioTimeSec = 0,
      promptAudioWords,
      onReplayPromptAudio,
      onStopPromptAudio,
      onRetryOutbox,
      onCommitAnswer,
      onCancelEdit,
    },
    ref,
  ) {
    const t = useT(definition.locale);
    const ghostStripRef = useRef<HTMLDivElement | null>(null);
    const [textDrawerOpen, setTextDrawerOpen] = useState(false);

    const srtCues = useMemo(
      () => (targetQuestion.promptAudioSrt ? parseSrtCues(targetQuestion.promptAudioSrt) : []),
      [targetQuestion.promptAudioSrt],
    );
    const hideCenterPrompt = hasPromptAudio && srtCues.length > 0;
    const activeSrtBubble = useMemo(() => {
      if (!hideCenterPrompt || !isPromptAudioPlaying) return null;
      const cue = findActiveSrtCue(srtCues, promptAudioTimeSec);
      if (!cue) return null;
      return {
        id: cue.index,
        text: cue.text,
        cueStartSec: cue.startSec,
        cueEndSec: cue.endSec,
        words: deriveCueWordsWithTimings(cue, promptAudioWords),
        currentTimeSec: promptAudioTimeSec,
      };
    }, [hideCenterPrompt, isPromptAudioPlaying, promptAudioTimeSec, promptAudioWords, srtCues]);

    const ctrl = useInterviewStageController({
      sessionId,
      definition,
      targetQuestion,
      activeForFlow,
      existingAnswer,
      isEditing,
      onStopPromptAudio,
      onCommitAnswer,
      onCancelEdit,
    });

    useImperativeHandle(
      ref,
      () => ({
        openAfterPromptAudio: ctrl.openAfterPromptAudio,
      }),
      [ctrl.openAfterPromptAudio],
    );

    const savedPolarityLabel =
      existingAnswer && targetQuestion.type === 'binary' && existingAnswer.polarity
        ? targetQuestion[existingAnswer.polarity].label
        : null;

    const confirmTranscript = ctrl.draft
      ? ctrl.draft.transcript
      : ctrl.reviewingSaved && existingAnswer
        ? existingAnswer.transcript
        : null;
    const confirmTranscriptStatus = ctrl.draft
      ? ctrl.draft.transcriptStatus
      : ctrl.reviewingSaved && existingAnswer
        ? existingAnswer.transcriptStatus
        : 'none';
    const confirmEmptyTranscriptText =
      ctrl.reviewingSaved && existingAnswer?.inputMethod === 'skip'
        ? t.skippedAnswerNote
        : undefined;
    const confirmPolarity = ctrl.draft
      ? ctrl.draft.polarity
      : ctrl.reviewingSaved && existingAnswer
        ? existingAnswer.polarity
        : null;
    const confirmPolarityLabel = ctrl.draft
      ? null
      : ctrl.reviewingSaved
        ? savedPolarityLabel
        : null;
    const confirmAudioSrc = ctrl.draft
      ? ctrl.draftAudioSrc
      : ctrl.reviewingSaved
        ? ctrl.savedAudioSrc
        : null;
    const confirmAudioDurationMs = ctrl.draft
      ? ctrl.draft.durationMs
      : ctrl.reviewingSaved
        ? (existingAnswer?.audioDurationMs ?? null)
        : null;

    const hasSavedPreview = Boolean(existingAnswer && !ctrl.isDrawerOpen);
    const modalOrDrawerOpen = ctrl.isDrawerOpen || textDrawerOpen;

    return (
      <>
        <main className="flex flex-1 flex-col items-center justify-center gap-6 px-2">
          <div
            ref={ghostStripRef}
            data-slot="question-ghost-strip"
            className="relative h-44 w-full max-w-md shrink-0 sm:h-52"
            aria-hidden="true"
          />

          <RetroGhostMascot
            confinement="strip"
            anchorRef={ghostStripRef}
            decoyEnabled={!modalOrDrawerOpen}
            wanderEnabled={!modalOrDrawerOpen && !isPromptAudioPlaying}
            enableBubble={hideCenterPrompt && !modalOrDrawerOpen}
            externalBubble={hideCenterPrompt ? activeSrtBubble : undefined}
            voiceReactive={isPromptAudioPlaying}
            voiceLevel={0}
            elevatedOverlay={false}
            size={{ mobile: 168, desktop: 196 }}
            ariaLabel="Maskot pendamping pertanyaan"
          />

          <div
            className={cn(
              'flex w-full flex-col items-center gap-3 transition-all duration-300',
              ctrl.isDrawerOpen &&
                ctrl.drawerMode !== 'recording' &&
                'pointer-events-none opacity-35 blur-[1px]',
            )}
          >
            <QuestionCard
              question={targetQuestion}
              visuallyHidden={hideCenterPrompt}
              skipLabel={t.skipQuestion}
              onSkip={ctrl.handleSkipOptional}
              disabled={ctrl.isDrawerOpen}
            />
            {hideCenterPrompt ? (
              <Button
                type="button"
                variant="outline"
                size="lg"
                className="min-h-11 gap-2"
                disabled={ctrl.isDrawerOpen}
                onClick={() => setTextDrawerOpen(true)}
              >
                <FileTextIcon className="size-4" />
                {t.viewQuestionText}
              </Button>
            ) : null}
          </div>

          {hasSavedPreview && existingAnswer ? (
            <SavedAnswerPreviewCard
              locale={definition.locale}
              answer={existingAnswer}
              polarityLabel={savedPolarityLabel}
              onReview={ctrl.openSavedAnswerReview}
            />
          ) : null}

          {isEditing && !ctrl.isDrawerOpen ? (
            <button
              type="button"
              onClick={() => {
                onStopPromptAudio();
                ctrl.recorder.resetRecord();
                onCancelEdit();
              }}
              className="text-xs text-muted-foreground underline underline-offset-4"
            >
              {t.cancel}
            </button>
          ) : null}

          {targetQuestion.type === 'open' && ctrl.showPrimer ? (
            <PermissionPrimer
              locale={definition.locale}
              onAllow={() => void ctrl.recorder.allowMic()}
              onCancel={ctrl.recorder.resetRecord}
            />
          ) : targetQuestion.type === 'open' && ctrl.blockedReason === 'in-app' ? (
            <UnsupportedBrowser locale={definition.locale} />
          ) : targetQuestion.type === 'open' && ctrl.blockedReason ? (
            <PermissionDenied
              locale={definition.locale}
              reason={ctrl.blockedReason}
              onRetry={() => {
                ctrl.recorder.resetRecord();
                void ctrl.recorder.tapMic();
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
              disabled={ctrl.isDrawerOpen}
              onClick={() => {
                if (existingAnswer) {
                  ctrl.openSavedAnswerReview();
                  return;
                }
                ctrl.startBinaryPicker();
              }}
            >
              {existingAnswer ? t.reviewSavedAnswer : t.tapToChoose}
            </Button>
          ) : !ctrl.showPrimer && !ctrl.blockedReason ? (
            <MicButton
              label={existingAnswer ? t.reviewSavedAnswer : t.tapToAnswer}
              disabled={ctrl.isDrawerOpen}
              onClick={() => {
                if (existingAnswer) {
                  ctrl.openSavedAnswerReview();
                  return;
                }
                onStopPromptAudio();
                void ctrl.recorder.tapMic();
              }}
            />
          ) : null}
        </div>

        <StageDrawerOverlays
          open={ctrl.isDrawerOpen}
          mode={ctrl.drawerMode}
          locale={definition.locale}
          targetQuestion={targetQuestion}
          elapsedMs={ctrl.recorder.state.context.elapsedMs}
          bars={ctrl.recorder.state.context.bars}
          caption={ctrl.recorder.state.context.caption}
          silenceHint={ctrl.recorder.state.context.silenceHint}
          degraded={
            Boolean(ctrl.recorder.state.context.degradedReason) ||
            ctrl.recorder.state.context.strategy === 'audio_only'
          }
          hasConfirmContent={Boolean(ctrl.draft) || (ctrl.reviewingSaved && Boolean(existingAnswer))}
          hasUnsavedDraft={Boolean(ctrl.draft)}
          showLiveCaption={ctrl.liveSttEnabled}
          confirmTitle={ctrl.draft ? undefined : ctrl.reviewingSaved ? t.savedAnswerTitle : undefined}
          confirmTranscript={confirmTranscript}
          confirmTranscriptStatus={confirmTranscriptStatus}
          confirmEmptyTranscriptText={confirmEmptyTranscriptText}
          confirmPolarity={confirmPolarity}
          confirmPolarityLabel={confirmPolarityLabel}
          confirmAudioSrc={confirmAudioSrc}
          confirmAudioDurationMs={confirmAudioDurationMs}
          branchDialogCount={ctrl.branchDialogCount}
          onFinishRecording={() => void ctrl.recorder.finishAnswer()}
          onCancelRecording={ctrl.handleDismissDrawer}
          onStartFromReady={ctrl.startFromReady}
          onDismissReady={ctrl.handleDismissDrawer}
          onSelectBinary={ctrl.handleSelectBinaryChoice}
          onKeepDraft={ctrl.handleKeepConfirmed}
          onChangeDraft={ctrl.handleChangeDraft}
          onCancelBranchChange={ctrl.cancelBranchChange}
          onConfirmBranchChange={ctrl.confirmBranchChange}
        />

        <QuestionTextDrawer
          open={textDrawerOpen}
          onOpenChange={setTextDrawerOpen}
          locale={definition.locale}
          prompt={targetQuestion.prompt}
          helper={targetQuestion.helper}
          hasPromptAudio={hasPromptAudio}
          onReplayQuestion={onReplayPromptAudio}
        />
      </>
    );
  },
);
