'use client';

import { forwardRef, useImperativeHandle, useMemo, useRef, useState } from 'react';
import {
  FileTextIcon,
  KeyboardIcon,
  MessageSquareTextIcon,
  RotateCcwIcon,
  Volume2Icon,
} from 'lucide-react';
import { isPreviouslyAnsweredRecord, type ActiveAnswerRecord } from '@/entities/answer';
import type { ActiveAnswer, InterviewDefinition, Question } from '@/entities/interview';
import { QuestionCard } from '@/entities/question';
import {
  MicButton,
  PermissionDenied,
  PermissionPrimer,
  UnsupportedBrowser,
} from '@/features/record-answer';
import { useT } from '@/shared/i18n';
import { parseSrtCues, type TimedSrtWord } from '@/shared/lib/stt';
import { cn } from '@/shared/lib/utils';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import { RetroGhostMascot, buildGhostExternalBubble } from '@/shared/ui/retro-ghost';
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
  isPromptAudioBlocked?: boolean;
  promptAudioLoadFailed?: boolean;
  hasPromptAudioFinished?: boolean;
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
      isPromptAudioBlocked = false,
      promptAudioLoadFailed = false,
      hasPromptAudioFinished = false,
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
    const [bypassedQuestionId, setBypassedQuestionId] = useState<string | null>(null);

    const srtCues = useMemo(
      () => (targetQuestion.promptAudioSrt ? parseSrtCues(targetQuestion.promptAudioSrt) : []),
      [targetQuestion.promptAudioSrt],
    );
    const audioBypassed = bypassedQuestionId === targetQuestion.id;
    const controlsUnlocked =
      !hasPromptAudio ||
      audioBypassed ||
      (!isPromptAudioPlaying && (hasPromptAudioFinished || Boolean(existingAnswer)));
    const hideCenterPrompt = hasPromptAudio && srtCues.length > 0;
    const isAudiblePlaying = isPromptAudioPlaying && promptAudioTimeSec > 0;
    const activeSrtBubble = useMemo(
      () =>
        hideCenterPrompt
          ? buildGhostExternalBubble({
              cues: srtCues,
              currentTimeSec: promptAudioTimeSec,
              irWords: promptAudioWords,
              fallbackText: targetQuestion.prompt,
              isPlaying: isAudiblePlaying,
            })
          : null,
      [hideCenterPrompt, isAudiblePlaying, promptAudioTimeSec, promptAudioWords, srtCues, targetQuestion.prompt],
    );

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
        ? isPreviouslyAnsweredRecord(existingAnswer)
          ? t.previouslyAnsweredNote
          : t.skippedAnswerNote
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
            className="relative h-48 w-full max-w-md shrink-0 sm:h-56"
            aria-hidden="true"
          />

          <RetroGhostMascot
            confinement="strip"
            anchorRef={ghostStripRef}
            decoyEnabled={!modalOrDrawerOpen && !isPromptAudioPlaying}
            wanderEnabled={!modalOrDrawerOpen && !isPromptAudioPlaying}
            enableBubble={hideCenterPrompt && !modalOrDrawerOpen}
            externalBubble={hideCenterPrompt ? activeSrtBubble : undefined}
            voiceReactive={isAudiblePlaying}
            voiceLevel={0}
            elevatedOverlay={false}
            size={{ mobile: 204, desktop: 236 }}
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
              visuallyHidden={hideCenterPrompt || !controlsUnlocked}
              skipLabel={controlsUnlocked ? t.skipQuestion : undefined}
              onSkip={ctrl.handleSkipOptional}
              disabled={ctrl.isDrawerOpen || !controlsUnlocked}
            />
          </div>

          {hasPromptAudio && !controlsUnlocked && !isPromptAudioPlaying && !ctrl.isDrawerOpen ? (
            <div className="flex flex-col items-center gap-2 text-center">
              {promptAudioLoadFailed ? (
                <>
                  <p className="max-w-xs text-xs text-amber-300/90">{t.audioLoadErrorHint}</p>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {onReplayPromptAudio ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="min-h-11 gap-2 border-white/20 bg-white/5 text-white hover:bg-white/10"
                        onClick={onReplayPromptAudio}
                      >
                        <RotateCcwIcon className="size-4" aria-hidden="true" />
                        {t.retryAudio}
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="min-h-11 text-white/80 hover:bg-white/10 hover:text-white"
                      onClick={() => setBypassedQuestionId(targetQuestion.id)}
                    >
                      {t.answerWithoutAudio}
                    </Button>
                  </div>
                </>
              ) : isPromptAudioBlocked && onReplayPromptAudio ? (
                <Button
                  type="button"
                  size="lg"
                  className="min-h-12 gap-2 rounded-full bg-white px-5 text-slate-950 hover:bg-white/90"
                  onClick={onReplayPromptAudio}
                >
                  <Volume2Icon className="size-4" aria-hidden="true" />
                  {t.playQuestionAudio}
                </Button>
              ) : null}
            </div>
          ) : null}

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
            <div className="flex w-full max-w-md flex-col items-center gap-3">
              <UnsupportedBrowser locale={definition.locale} />
              {ctrl.openInputMode === 'per_question' ? (
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 rounded-xl border-white/15 bg-white/[0.06] text-white hover:bg-white/[0.12]"
                  onClick={() => {
                    ctrl.recorder.resetRecord();
                    ctrl.chooseTextInput();
                  }}
                >
                  <KeyboardIcon className="size-4" aria-hidden="true" />
                  {t.inputChoiceTextLabel}
                </Button>
              ) : null}
            </div>
          ) : targetQuestion.type === 'open' && ctrl.blockedReason ? (
            <div className="flex w-full max-w-md flex-col items-center gap-3">
              <PermissionDenied
                locale={definition.locale}
                reason={ctrl.blockedReason}
                onRetry={() => {
                  ctrl.recorder.resetRecord();
                  void ctrl.recorder.tapMic();
                }}
              />
              {ctrl.openInputMode === 'per_question' ? (
                <Button
                  type="button"
                  variant="outline"
                  className="h-11 rounded-xl border-white/15 bg-white/[0.06] text-white hover:bg-white/[0.12]"
                  onClick={() => {
                    ctrl.recorder.resetRecord();
                    ctrl.chooseTextInput();
                  }}
                >
                  <KeyboardIcon className="size-4" aria-hidden="true" />
                  {t.inputChoiceTextLabel}
                </Button>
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

          {hideCenterPrompt && controlsUnlocked ? (
            <Button
              type="button"
              variant="ghost"
              size="default"
              className="min-h-11 gap-2 px-4 text-sm font-medium text-foreground/80 hover:bg-transparent hover:text-foreground"
              disabled={ctrl.isDrawerOpen}
              onClick={() => setTextDrawerOpen(true)}
            >
              <FileTextIcon className="size-4" aria-hidden="true" />
              {t.viewQuestionText}
            </Button>
          ) : null}

          {!controlsUnlocked ? null : targetQuestion.type === 'binary' ? (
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
              label={
                existingAnswer
                  ? t.reviewSavedAnswer
                  : ctrl.openInputMode === 'text_only'
                    ? t.tapToType
                    : ctrl.openInputMode === 'per_question'
                      ? t.tapToChooseInput
                      : t.tapToAnswer
              }
              icon={
                !existingAnswer && ctrl.openInputMode === 'text_only' ? (
                  <KeyboardIcon className="size-7" aria-hidden="true" />
                ) : !existingAnswer && ctrl.openInputMode === 'per_question' ? (
                  <MessageSquareTextIcon className="size-7" aria-hidden="true" />
                ) : undefined
              }
              disabled={ctrl.isDrawerOpen}
              onClick={() => {
                if (existingAnswer) {
                  ctrl.openSavedAnswerReview();
                  return;
                }
                ctrl.openOpenAnswerEntry();
              }}
            />
          ) : null}
        </div>

        <StageDrawerOverlays
          open={ctrl.isDrawerOpen}
          mode={ctrl.drawerMode}
          locale={definition.locale}
          openInputMode={ctrl.openInputMode}
          targetQuestion={targetQuestion}
          elapsedMs={ctrl.recorder.state.context.elapsedMs}
          maxAnswerSeconds={ctrl.maxAnswerSeconds}
          bars={ctrl.recorder.state.context.bars}
          caption={ctrl.recorder.state.context.caption}
          silenceHint={ctrl.recorder.state.context.silenceHint}
          degraded={
            Boolean(ctrl.recorder.state.context.degradedReason) ||
            ctrl.recorder.state.context.strategy === 'audio_only'
          }
          hasConfirmContent={Boolean(ctrl.draft) || (ctrl.reviewingSaved && Boolean(existingAnswer))}
          hasUnsavedDraft={
            Boolean(ctrl.draft) ||
            (ctrl.drawerMode === 'text_input' && ctrl.textDraft.trim().length > 0)
          }
          showLiveCaption={ctrl.liveSttEnabled}
          textDraftValue={ctrl.textDraft}
          onTextDraftChange={ctrl.setTextDraft}
          onChooseVoiceInput={ctrl.chooseVoiceInput}
          onChooseTextInput={ctrl.chooseTextInput}
          onSubmitTextAnswer={ctrl.handleSubmitTextAnswer}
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
          onConfirmPreviouslyAnswered={() => void ctrl.handleConfirmPreviouslyAnswered()}
          onDeclinePreviouslyAnswered={ctrl.handleDeclinePreviouslyAnswered}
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
