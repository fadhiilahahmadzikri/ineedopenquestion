'use client';

import { forwardRef, useImperativeHandle, useMemo, useRef, useState } from 'react';
import type { ActiveAnswerRecord } from '@/entities/answer';
import {
  resolveQuestionMediaPresentation,
  type ActiveAnswer,
  type InterviewDefinition,
  type Question,
} from '@/entities/interview';
import { QuestionCard } from '@/entities/question';
import { useT } from '@/shared/i18n';
import { parseSrtCues, type TimedSrtWord } from '@/shared/lib/stt';
import { cn } from '@/shared/lib/utils';
import { RetroGhostMascot, buildGhostExternalBubble } from '@/shared/ui/retro-ghost';
import { buildStageConfirmOverlayProps } from '../model/answer-record-builder';
import { useInterviewStageController } from '../model/use-interview-stage-controller';
import { useStageMediaGate } from '../model/use-stage-media-gate';
import { InlinePromptMedia } from './InlinePromptMedia';
import { QuestionTextDrawer } from './QuestionTextDrawer';
import { SavedAnswerPreviewCard } from './SavedAnswerPreviewCard';
import { StageBottomActions } from './StageBottomActions';
import { StageDrawerOverlays } from './StageDrawerOverlays';
import { StagePromptRecoveryControls } from './StagePromptRecoveryControls';

export interface InterviewStageHandle {
  openAfterPromptAudio: () => void;
  openAfterPostMediaAudio: () => void;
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
  hasBridgingAudio?: boolean;
  hasPostMediaAudio?: boolean;
  activeAudioBeat?: 'bridging' | 'post_media';
  hasPromptAudio?: boolean;
  isPromptAudioPlaying?: boolean;
  isPromptAudioBlocked?: boolean;
  promptAudioLoadFailed?: boolean;
  promptAudioLoadStalled?: boolean;
  hasPromptAudioFinished?: boolean;
  promptAudioTimeSec?: number;
  promptAudioWords?: readonly TimedSrtWord[];
  onStartPostMediaAudio?: () => void;
  onReplayPromptAudio?: () => void;
  onStopPromptAudio: () => void;
  onUnlockPromptAudio?: () => void;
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
      hasBridgingAudio,
      hasPostMediaAudio = false,
      activeAudioBeat = 'bridging',
      hasPromptAudio = false,
      isPromptAudioPlaying = false,
      isPromptAudioBlocked = false,
      promptAudioLoadFailed = false,
      promptAudioLoadStalled = false,
      hasPromptAudioFinished = false,
      promptAudioTimeSec = 0,
      promptAudioWords,
      onStartPostMediaAudio,
      onReplayPromptAudio,
      onStopPromptAudio,
      onUnlockPromptAudio,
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
    const [endedMediaQuestionId, setEndedMediaQuestionId] = useState<string | null>(null);

    const ctrl = useInterviewStageController({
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
    });

    const promptMedia = useMemo(
      () =>
        resolveQuestionMediaPresentation(targetQuestion.promptMedia, {
          publicInterviewSlug: definition.slug,
          questionId: targetQuestion.id,
        }),
      [definition.slug, targetQuestion.id, targetQuestion.promptMedia],
    );

    const resolvedHasBridgingAudio = hasBridgingAudio ?? hasPromptAudio;
    const resolvedHasPostMediaAudio = Boolean(hasPostMediaAudio && promptMedia?.hasPostMediaAudio);

    const mediaGate = useStageMediaGate({
      questionId: targetQuestion.id,
      media: promptMedia,
      hasBridgingAudio: resolvedHasBridgingAudio,
      hasPostMediaAudio: resolvedHasPostMediaAudio,
      hasExistingAnswer: Boolean(existingAnswer),
      onStopPromptAudio,
      onStartPostMediaAudio: () => onStartPostMediaAudio?.(),
      onProceedToAnswer: ctrl.openAfterPromptAudio,
    });

    const bridgingSrtCues = useMemo(
      () => (targetQuestion.promptAudioSrt ? parseSrtCues(targetQuestion.promptAudioSrt) : []),
      [targetQuestion.promptAudioSrt],
    );
    const activeSrtCues = useMemo(() => {
      if (activeAudioBeat === 'post_media') {
        return promptMedia?.postMediaAudioSrt ? parseSrtCues(promptMedia.postMediaAudioSrt) : [];
      }
      return bridgingSrtCues;
    }, [activeAudioBeat, bridgingSrtCues, promptMedia?.postMediaAudioSrt]);

    const audioBypassed = bypassedQuestionId === targetQuestion.id;
    const isInlineMediaVisible = Boolean(promptMedia && mediaGate.isInlineMediaOpen);
    const hasInlineMediaEnded = endedMediaQuestionId === targetQuestion.id;
    const hasPendingMediaWatch = Boolean(
      promptMedia &&
        !existingAnswer &&
        !audioBypassed &&
        !mediaGate.hasCompletedMedia &&
        resolvedHasPostMediaAudio &&
        (!resolvedHasBridgingAudio || hasPromptAudioFinished),
    );
    const awaitingPostMediaCompletion = Boolean(
      resolvedHasPostMediaAudio &&
        !existingAnswer &&
        !audioBypassed &&
        !mediaGate.hasCompletedPostMedia &&
        (hasPendingMediaWatch || mediaGate.hasCompletedMedia),
    );

    const controlsUnlocked =
      audioBypassed ||
      Boolean(existingAnswer) ||
      (!hasPendingMediaWatch &&
        !awaitingPostMediaCompletion &&
        (!hasPromptAudio ||
          (hasPromptAudioFinished && (!isPromptAudioPlaying || ctrl.isDrawerOpen))));

    const shouldRevealQuestionAfterFlow = Boolean(
      promptMedia &&
        promptMedia.revealQuestionAfterMedia &&
        (resolvedHasPostMediaAudio || targetQuestion.promptMedia?.revealQuestionAfterMedia === true),
    );
    const hideCenterQuestionCard =
      !controlsUnlocked ||
      (!shouldRevealQuestionAfterFlow && resolvedHasBridgingAudio && bridgingSrtCues.length > 0);
    const showQuestionTextButton = hideCenterQuestionCard && controlsUnlocked && bridgingSrtCues.length > 0;
    const hasActiveAudioSrt = hasPromptAudio && activeSrtCues.length > 0;
    const isAudiblePlaying = isPromptAudioPlaying && promptAudioTimeSec > 0;
    const activeSrtBubble = useMemo(
      () =>
        hasActiveAudioSrt
          ? buildGhostExternalBubble({
              cues: activeSrtCues,
              currentTimeSec: promptAudioTimeSec,
              irWords: promptAudioWords,
              fallbackText: targetQuestion.prompt,
              isPlaying: isAudiblePlaying,
            })
          : null,
      [
        activeSrtCues,
        hasActiveAudioSrt,
        isAudiblePlaying,
        promptAudioTimeSec,
        promptAudioWords,
        targetQuestion.prompt,
      ],
    );

    useImperativeHandle(
      ref,
      () => ({
        openAfterPromptAudio: mediaGate.handleAfterAudio,
        openAfterPostMediaAudio: mediaGate.handleAfterPostMediaAudio,
      }),
      [mediaGate.handleAfterAudio, mediaGate.handleAfterPostMediaAudio],
    );

    const { savedPolarityLabel, confirmProps } = buildStageConfirmOverlayProps({
      draft: ctrl.draft,
      draftAudioSrc: ctrl.draftAudioSrc,
      reviewingSaved: ctrl.reviewingSaved,
      existingAnswer,
      savedAudioSrc: ctrl.savedAudioSrc,
      targetQuestion,
      labels: t,
    });

    const hasSavedPreview = Boolean(existingAnswer && !ctrl.isDrawerOpen);
    const modalOrDrawerOpen = ctrl.isDrawerOpen || textDrawerOpen;

    return (
      <>
        <main
          className={cn(
            'flex flex-1 flex-col items-center px-2 transition-all duration-500 ease-out',
            isInlineMediaVisible ? 'justify-start gap-4 pt-1' : 'justify-center gap-6',
          )}
        >
          <div
            ref={ghostStripRef}
            data-slot="question-ghost-strip"
            className={cn(
              'relative w-full max-w-md shrink-0 transition-[height] duration-500 ease-out',
              isInlineMediaVisible ? 'h-28 sm:h-32' : 'h-48 sm:h-56',
            )}
            aria-hidden="true"
          />

          <RetroGhostMascot
            confinement="strip"
            anchorRef={ghostStripRef}
            decoyEnabled={!modalOrDrawerOpen && !isPromptAudioPlaying && !isInlineMediaVisible}
            wanderEnabled={!modalOrDrawerOpen && !isPromptAudioPlaying && !isInlineMediaVisible}
            enableBubble={hasActiveAudioSrt && !ctrl.isDrawerOpen && !textDrawerOpen}
            externalBubble={hasActiveAudioSrt ? activeSrtBubble : undefined}
            voiceReactive={isAudiblePlaying}
            voiceLevel={0}
            elevatedOverlay={false}
            size={isInlineMediaVisible ? { mobile: 112, desktop: 128 } : { mobile: 204, desktop: 236 }}
            ariaLabel="Maskot pendamping pertanyaan"
          />

          {promptMedia && (isInlineMediaVisible || mediaGate.shouldPrewarmMedia) ? (
            <InlinePromptMedia
              locale={definition.locale}
              media={promptMedia}
              visible={isInlineMediaVisible}
              autoPlay={isInlineMediaVisible && !ctrl.isDrawerOpen && !hasInlineMediaEnded}
              prewarm={mediaGate.shouldPrewarmMedia}
              questionPrompt={targetQuestion.prompt}
              showContinueButton={hasPendingMediaWatch}
              onContinue={mediaGate.handleCompleteMedia}
              onClose={
                mediaGate.hasCompletedMedia || Boolean(existingAnswer)
                  ? mediaGate.handleHideInlineMedia
                  : undefined
              }
              onMediaEnded={() => {
                if (hasPendingMediaWatch) {
                  mediaGate.handleCompleteMedia();
                  return;
                }
                setEndedMediaQuestionId(targetQuestion.id);
              }}
            />
          ) : null}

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
              visuallyHidden={hideCenterQuestionCard}
              skipLabel={controlsUnlocked ? t.skipQuestion : undefined}
              onSkip={ctrl.handleSkipOptional}
              disabled={ctrl.isDrawerOpen || !controlsUnlocked}
            />
          </div>

          <StagePromptRecoveryControls
            locale={definition.locale}
            isOpenQuestion={targetQuestion.type === 'open'}
            openInputMode={ctrl.openInputMode}
            audioBeat={activeAudioBeat}
            hasPromptAudio={hasPromptAudio}
            controlsUnlocked={controlsUnlocked}
            isPromptAudioPlaying={isPromptAudioPlaying}
            isDrawerOpen={ctrl.isDrawerOpen}
            promptAudioLoadFailed={promptAudioLoadFailed}
            promptAudioLoadStalled={promptAudioLoadStalled}
            isPromptAudioBlocked={isPromptAudioBlocked}
            showPrimer={ctrl.showPrimer}
            blockedReason={ctrl.blockedReason}
            onReplayPromptAudio={onReplayPromptAudio}
            onBypassPromptAudio={() => {
              setBypassedQuestionId(targetQuestion.id);
              mediaGate.markMediaFlowBypassed();
              ctrl.openAfterPromptAudio();
            }}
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

        <StageBottomActions
          locale={definition.locale}
          questionType={targetQuestion.type}
          openInputMode={ctrl.openInputMode}
          hasExistingAnswer={Boolean(existingAnswer)}
          controlsUnlocked={controlsUnlocked}
          isDrawerOpen={ctrl.isDrawerOpen}
          showPrimer={ctrl.showPrimer}
          hasBlockedReason={Boolean(ctrl.blockedReason)}
          showQuestionTextButton={showQuestionTextButton}
          promptMedia={promptMedia}
          isInlineMediaVisible={isInlineMediaVisible}
          outboxPendingCount={outboxPendingCount}
          outboxFailedCount={outboxFailedCount}
          outboxFirstFailedCode={outboxFirstFailedCode}
          onRetryOutbox={onRetryOutbox}
          onOpenQuestionText={() => setTextDrawerOpen(true)}
          onReplayInlineMedia={() => {
            setEndedMediaQuestionId(null);
            mediaGate.handleToggleInlineMedia();
          }}
          onPrimaryAction={() => {
            onUnlockPromptAudio?.();
            if (existingAnswer) {
              ctrl.openSavedAnswerReview();
              return;
            }
            if (targetQuestion.type === 'binary') {
              ctrl.startBinaryPicker();
              return;
            }
            ctrl.openOpenAnswerEntry();
          }}
        />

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
          hasPromptAudio={hasPromptAudio}
          onReplayQuestion={onReplayPromptAudio}
          textDraftValue={ctrl.textDraft}
          onTextDraftChange={ctrl.setTextDraft}
          onChooseVoiceInput={ctrl.chooseVoiceInput}
          onChooseTextInput={ctrl.chooseTextInput}
          onSubmitTextAnswer={ctrl.handleSubmitTextAnswer}
          {...confirmProps}
          branchDialogCount={ctrl.branchDialogCount}
          onFinishRecording={() => {
            onUnlockPromptAudio?.();
            void ctrl.recorder.finishAnswer();
          }}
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
