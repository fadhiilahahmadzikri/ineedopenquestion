'use client';

import { KeyboardIcon, RotateCcwIcon, Volume2Icon } from 'lucide-react';
import type { OpenInputMode } from '@/shared/config';
import { useT } from '@/shared/i18n';
import { Button } from '@/shared/ui/button';
import {
  PermissionDenied,
  PermissionPrimer,
  UnsupportedBrowser,
  type RecordErrorReason,
} from '@/features/record-answer';

interface StagePromptRecoveryControlsProps {
  locale: string;
  isOpenQuestion: boolean;
  openInputMode: OpenInputMode;
  audioBeat?: 'bridging' | 'post_media';
  hasPromptAudio: boolean;
  controlsUnlocked: boolean;
  isPromptAudioPlaying: boolean;
  isDrawerOpen: boolean;
  promptAudioLoadFailed: boolean;
  promptAudioLoadStalled?: boolean;
  isPromptAudioBlocked: boolean;
  showPrimer: boolean;
  blockedReason: RecordErrorReason | null;
  onReplayPromptAudio?: () => void;
  onBypassPromptAudio: () => void;
  onAllowMic: () => void;
  onResetRecord: () => void;
  onRetryMic: () => void;
  onChooseTextInput: () => void;
}

/**
 * Renders audio playback recovery buttons and microphone permission / unsupported-browser
 * fallbacks for open questions inside the respondent stage.
 */
export function StagePromptRecoveryControls({
  locale,
  isOpenQuestion,
  openInputMode,
  audioBeat = 'bridging',
  hasPromptAudio,
  controlsUnlocked,
  isPromptAudioPlaying,
  isDrawerOpen,
  promptAudioLoadFailed,
  promptAudioLoadStalled = false,
  isPromptAudioBlocked,
  showPrimer,
  blockedReason,
  onReplayPromptAudio,
  onBypassPromptAudio,
  onAllowMic,
  onResetRecord,
  onRetryMic,
  onChooseTextInput,
}: StagePromptRecoveryControlsProps) {
  const t = useT(locale);

  return (
    <>
      {hasPromptAudio && !controlsUnlocked && !isPromptAudioPlaying && !isDrawerOpen ? (
        <div className="flex flex-col items-center gap-2 text-center">
          {promptAudioLoadFailed || promptAudioLoadStalled ? (
            <>
              <p className="max-w-xs text-xs text-amber-300/90">
                {promptAudioLoadFailed ? t.audioLoadErrorHint : t.audioLoadingStalledHint}
              </p>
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
                  onClick={onBypassPromptAudio}
                >
                  {audioBeat === 'post_media' ? t.skipPostMediaAudio : t.answerWithoutAudio}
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
              {audioBeat === 'post_media' ? t.playPostMediaAudio : t.playQuestionAudio}
            </Button>
          ) : null}
        </div>
      ) : null}

      {isOpenQuestion && showPrimer ? (
        <PermissionPrimer locale={locale} onAllow={onAllowMic} onCancel={onResetRecord} />
      ) : isOpenQuestion && blockedReason === 'in-app' ? (
        <div className="flex w-full max-w-md flex-col items-center gap-3">
          <UnsupportedBrowser locale={locale} />
          {openInputMode === 'per_question' ? (
            <Button
              type="button"
              variant="outline"
              className="h-11 rounded-xl border-white/15 bg-white/[0.06] text-white hover:bg-white/[0.12]"
              onClick={onChooseTextInput}
            >
              <KeyboardIcon className="size-4" aria-hidden="true" />
              {t.inputChoiceTextLabel}
            </Button>
          ) : null}
        </div>
      ) : isOpenQuestion && blockedReason ? (
        <div className="flex w-full max-w-md flex-col items-center gap-3">
          <PermissionDenied locale={locale} reason={blockedReason} onRetry={onRetryMic} />
          {openInputMode === 'per_question' ? (
            <Button
              type="button"
              variant="outline"
              className="h-11 rounded-xl border-white/15 bg-white/[0.06] text-white hover:bg-white/[0.12]"
              onClick={onChooseTextInput}
            >
              <KeyboardIcon className="size-4" aria-hidden="true" />
              {t.inputChoiceTextLabel}
            </Button>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
