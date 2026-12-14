'use client';

import { forwardRef, useImperativeHandle, useMemo, useRef, useState } from 'react';
import {
  FileTextIcon,
  KeyboardIcon,
  MessageSquareTextIcon,
  PlayCircleIcon,
} from 'lucide-react';
import { isPreviouslyAnsweredRecord, type ActiveAnswerRecord } from '@/entities/answer';
import {
  resolveQuestionMediaPresentation,
  type ActiveAnswer,
  type InterviewDefinition,
  type Question,
} from '@/entities/interview';
import { QuestionCard } from '@/entities/question';
import { MicButton } from '@/features/record-answer';
import { useT } from '@/shared/i18n';
import { parseSrtCues, type TimedSrtWord } from '@/shared/lib/stt';
import { cn } from '@/shared/lib/utils';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import { RetroGhostMascot, buildGhostExternalBubble } from '@/shared/ui/retro-ghost';
import { useInterviewStageController } from '../model/use-interview-stage-controller';
import { useStageMediaGate } from '../model/use-stage-media-gate';
import { PromptMediaFullscreenModal } from './PromptMediaFullscreenModal';
import { QuestionTextDrawer } from './QuestionTextDrawer';
import { SavedAnswerPreviewCard } from './SavedAnswerPreviewCard';
import { StageDrawerOverlays } from './StageDrawerOverlays';
import { StagePromptRecoveryControls } from './StagePromptRecoveryControls';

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

    const promptMedia = useMemo(
      () => resolveQuestionMediaPresentation(targetQuestion.promptMedia),
      [targetQuestion.promptMedia],
    );

    const mediaGate = useStageMediaGate({
      questionId: targetQuestion.id,
      media: promptMedia,
      hasPromptAudio,
      hasExistingAnswer: Boolean(existingAnswer),
      onStopPromptAudio,
      onProceedToAnswer: ctrl.openAfterPromptAudio,
    });

    useImperativeHandle(
      ref,
      () => ({
        openAfterPromptAudio: mediaGate.handleAfterAudio,
      }),
      [mediaGate.handleAfterAudio],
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
    const modalOrDrawerOpen = ctrl.isDrawerOpen || textDrawerOpen || mediaGate.isMediaModalOpen;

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

          <StagePromptRecoveryControls
            locale={definition.locale}
            isOpenQuestion={targetQuestion.type === 'open'}
            openInputMode={ctrl.openInputMode}
            hasPromptAudio={hasPromptAudio}
            controlsUnlocked={controlsUnlocked}
            isPromptAudioPlaying={isPromptAudioPlaying}
            isDrawerOpen={ctrl.isDrawerOpen}
            promptAudioLoadFailed={promptAudioLoadFailed}
            isPromptAudioBlocked={isPromptAudioBlocked}
            showPrimer={ctrl.showPrimer}
            blockedReason={ctrl.blockedReason}
            onReplayPromptAudio={onReplayPromptAudio}
            onBypassPromptAudio={() => setBypassedQuestionId(targetQuestion.id)}
            onAllowMic={() => void ctrl.recorder.allowMic()}
            onResetRecord={ctrl.recorder.resetRecord}
            onRetryMic={() => {
              ctrl.recorder.resetRecord();
              void ctrl.recorder.tapMic();
            }}
            onChooseTextInput={() => {
              ctrl.recorder.resetRecord();
              ctrl.chooseTextInput();
            }}
          />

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

          {(hideCenterPrompt && controlsUnlocked) || (promptMedia && controlsUnlocked) ? (
            <div className="flex flex-wrap items-center justify-center gap-2">
              {hideCenterPrompt ? (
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
              {promptMedia ? (
                <Button
                  type="button"
                  variant="outline"
                  size="default"
                  className="min-h-11 gap-2 rounded-xl border-white/15 bg-white/[0.06] px-4 text-sm font-medium text-white hover:bg-white/[0.12]"
                  disabled={ctrl.isDrawerOpen}
                  onClick={mediaGate.handleReplayMedia}
                >
                  <PlayCircleIcon className="size-4" aria-hidden="true" />
                  {promptMedia.mode === 'image' ? t.promptMediaViewImage : t.promptMediaOpenReplay}
                </Button>
              ) : null}
            </div>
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

        <PromptMediaFullscreenModal
          open={mediaGate.isMediaModalOpen}
          locale={definition.locale}
          media={promptMedia}
          questionPrompt={targetQuestion.prompt}
          onComplete={mediaGate.handleCompleteMedia}
        />
      </>
    );
  },
);
