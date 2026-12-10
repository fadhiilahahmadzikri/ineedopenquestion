'use client';

import { MicIcon } from 'lucide-react';
import type { TranscriptStatus } from '@/entities/answer';
import type { Polarity, Question } from '@/entities/interview';
import { PolarityPicker } from '@/features/classify-binary-answer';
import { ConfirmAnswer } from '@/features/confirm-answer';
import { BranchChangeDialog } from '@/features/edit-answer';
import { RecordingDrawer, type ActiveDrawerMode } from '@/features/record-answer';
import { useT } from '@/shared/i18n';
import { Button } from '@/shared/ui/button';
import { Spinner } from '@/shared/ui/spinner';

export type StageDrawerMode = 'closed' | ActiveDrawerMode;

interface StageDrawerOverlaysProps {
  open: boolean;
  mode: StageDrawerMode;
  locale: string;
  targetQuestion: Extract<Question, { type: 'open' | 'binary' }>;
  elapsedMs: number;
  maxAnswerSeconds: number;
  bars: number[];
  caption: string;
  silenceHint: boolean;
  degraded: boolean;
  hasConfirmContent: boolean;
  hasUnsavedDraft?: boolean;
  showLiveCaption?: boolean;
  confirmTitle?: string;
  confirmTranscript: string | null;
  confirmTranscriptStatus?: TranscriptStatus;
  confirmEmptyTranscriptText?: string;
  confirmPolarity: Polarity | null;
  confirmPolarityLabel: string | null;
  confirmAudioSrc?: string | null;
  confirmAudioDurationMs?: number | null;
  branchDialogCount: number | null;
  onFinishRecording: () => void;
  onCancelRecording: () => void;
  onStartFromReady: () => void;
  onDismissReady: () => void;
  onSelectBinary: (polarity: Polarity) => void;
  onKeepDraft: () => void;
  onChangeDraft: () => void;
  onCancelBranchChange: () => void;
  onConfirmBranchChange: () => void;
}

/** Bottom voice drawer and off-path branch confirmation modal for the interview stage. */
export function StageDrawerOverlays({
  open,
  mode,
  locale,
  targetQuestion,
  elapsedMs,
  maxAnswerSeconds,
  bars,
  caption,
  silenceHint,
  degraded,
  hasConfirmContent,
  hasUnsavedDraft = false,
  showLiveCaption,
  confirmTitle,
  confirmTranscript,
  confirmTranscriptStatus = 'none',
  confirmEmptyTranscriptText,
  confirmPolarity,
  confirmPolarityLabel,
  confirmAudioSrc,
  confirmAudioDurationMs,
  branchDialogCount,
  onFinishRecording,
  onCancelRecording,
  onStartFromReady,
  onDismissReady,
  onSelectBinary,
  onKeepDraft,
  onChangeDraft,
  onCancelBranchChange,
  onConfirmBranchChange,
}: StageDrawerOverlaysProps) {
  const t = useT(locale);

  return (
    <>
      <RecordingDrawer
        open={open}
        mode={mode}
        locale={locale}
        elapsedMs={elapsedMs}
        maxAnswerSeconds={maxAnswerSeconds}
        bars={bars}
        caption={caption}
        silenceHint={silenceHint}
        degraded={degraded}
        onFinish={onFinishRecording}
        onCancelConfirmed={onCancelRecording}
        hasUnsavedDraft={hasUnsavedDraft}
        showLiveCaption={showLiveCaption}
      >
        {mode === 'ready' && targetQuestion.type === 'open' ? (
          <div className="flex flex-col gap-3 py-3 text-left">
            <p className="text-sm font-medium text-foreground">{t.readyToSpeak}</p>
            <Button
              type="button"
              size="lg"
              className="h-12 w-full rounded-xl bg-white text-slate-950 hover:bg-white/90"
              onClick={onStartFromReady}
            >
              <MicIcon data-icon="inline-start" aria-hidden="true" />
              {t.startSpeaking}
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="h-11 w-full rounded-xl text-muted-foreground"
              onClick={onDismissReady}
            >
              {t.cancel}
            </Button>
          </div>
        ) : null}

        {mode === 'transcribing' ? (
          <div className="flex flex-col items-center gap-3 py-8 text-center">
            <Spinner className="size-6" />
            <p className="text-sm text-muted-foreground">{t.transcribing}</p>
          </div>
        ) : null}

        {mode === 'picking' && targetQuestion.type === 'binary' ? (
          <PolarityPicker
            locale={locale}
            question={targetQuestion}
            onSelect={onSelectBinary}
          />
        ) : null}

        {mode === 'confirming' && hasConfirmContent ? (
          <ConfirmAnswer
            locale={locale}
            title={confirmTitle}
            transcript={confirmTranscript}
            transcriptStatus={confirmTranscriptStatus}
            emptyTranscriptText={confirmEmptyTranscriptText}
            polarity={confirmPolarity}
            polarityLabel={confirmPolarityLabel}
            audioSrc={confirmAudioSrc}
            audioDurationMs={confirmAudioDurationMs}
            onKeep={onKeepDraft}
            onChange={onChangeDraft}
          />
        ) : null}
      </RecordingDrawer>

      <BranchChangeDialog
        open={branchDialogCount !== null}
        locale={locale}
        supersededCount={branchDialogCount ?? 0}
        onCancel={onCancelBranchChange}
        onConfirm={onConfirmBranchChange}
      />
    </>
  );
}
