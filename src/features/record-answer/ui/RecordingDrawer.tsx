'use client';

import type { ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import { RotateCcwIcon } from 'lucide-react';
import { AUDIO_DEFAULT_MAX_SECONDS, isLiveSttEnabled } from '@/shared/config';
import { useT } from '@/shared/i18n';
import { staggeredToast } from '@/shared/lib/toast';
import { cn, formatDurationMmSs } from '@/shared/lib/utils';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/shared/ui/alert-dialog';
import { AudioWaveform } from '@/shared/ui/audio-waveform';
import { Button } from '@/shared/ui/button';
import {
  Drawer,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from '@/shared/ui/drawer';
import { LiveCaption } from './LiveCaption';
import { RecordingProgressBar, type RecordingProgressPhase } from './RecordingProgressBar';

export type ActiveDrawerMode =
  | 'ready'
  | 'input_choice'
  | 'text_input'
  | 'skepticism_check'
  | 'recording'
  | 'transcribing'
  | 'confirming'
  | 'picking'
  | 'completing_check'
  | 'completing_message';

interface RecordingDrawerProps {
  open: boolean;
  mode: 'closed' | ActiveDrawerMode;
  locale: string;
  elapsedMs: number;
  maxAnswerSeconds?: number;
  bars: number[];
  caption: string;
  silenceHint: boolean;
  degraded: boolean;
  onFinish: () => void;
  onCancelConfirmed: () => void;
  hasUnsavedDraft?: boolean;
  showLiveCaption?: boolean;
  hasPromptAudio?: boolean;
  onReplayQuestion?: () => void;
  children?: ReactNode;
}

const EMPTY_WAVE_LEVELS: number[] = [];

export function RecordingDrawer({
  open,
  mode,
  locale,
  elapsedMs,
  maxAnswerSeconds = AUDIO_DEFAULT_MAX_SECONDS,
  bars,
  caption,
  silenceHint,
  degraded,
  onFinish,
  onCancelConfirmed,
  hasUnsavedDraft = false,
  showLiveCaption = isLiveSttEnabled(),
  hasPromptAudio = false,
  onReplayQuestion,
  children,
}: RecordingDrawerProps) {
  const t = useT(locale);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [retainedMode, setRetainedMode] = useState<ActiveDrawerMode>('recording');
  const lastAnnouncementRef = useRef<number>(0);
  const [srAnnouncement, setSrAnnouncement] = useState('');

  if (mode !== 'closed' && mode !== retainedMode) {
    setRetainedMode(mode);
    if (confirmCancelOpen) {
      setConfirmCancelOpen(false);
    }
  }
  const activeMode = mode === 'closed' ? retainedMode : mode;
  const isCompleting =
    activeMode === 'completing_check' || activeMode === 'completing_message';
  const showRecordingSurface = activeMode === 'recording' || isCompleting;

  useEffect(() => {
    const sec = Math.floor(elapsedMs / 1000);
    if (sec === 30 && lastAnnouncementRef.current !== 30) {
      lastAnnouncementRef.current = 30;
      setSrAnnouncement('00:30');
    }
  }, [elapsedMs]);

  useEffect(() => {
    if (open && activeMode === 'recording' && silenceHint) {
      staggeredToast.enqueue({
        id: 'recording-silence',
        scope: 'recording-context',
        kind: 'warning',
        message: t.speakCloser,
        durationMs: 4500,
      });
    }
    if (!open || activeMode !== 'recording') {
      staggeredToast.dismissScope('recording-context');
    }
    return () => {
      staggeredToast.dismissScope('recording-context');
    };
  }, [activeMode, open, silenceHint, t.speakCloser]);

  const isLockedMode = activeMode === 'transcribing' || isCompleting;
  const showQuickReplay = Boolean(hasPromptAudio && onReplayQuestion && !isLockedMode);
  const showCancelDialog = confirmCancelOpen && open && !isLockedMode;

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) return;
    if (isLockedMode) return;
    if (
      activeMode === 'recording' ||
      ((activeMode === 'confirming' || activeMode === 'text_input') && hasUnsavedDraft)
    ) {
      setConfirmCancelOpen(true);
      return;
    }
    setConfirmCancelOpen(false);
    onCancelConfirmed();
  }

  const totalDurationMs = Math.max(1000, maxAnswerSeconds * 1000);
  const displayElapsedMs = isCompleting ? totalDurationMs : elapsedMs;
  const progressPhase: RecordingProgressPhase =
    activeMode === 'completing_message'
      ? 'completing_message'
      : activeMode === 'completing_check'
        ? 'completing_check'
        : 'recording';

  return (
    <>
      <Drawer
        open={open}
        onOpenChange={handleOpenChange}
        swipeDirection="down"
        showSwipeHandle
        modal
        disablePointerDismissal={isLockedMode || showCancelDialog}
      >
        <DrawerContent className="mx-auto max-w-md rounded-t-[28px] border border-b-0 border-white/12 bg-[linear-gradient(180deg,#25262D_0%,#1C1D22_40%,#18191E_100%)] shadow-[inset_0_1px_0_rgba(255,255,255,0.1),0_-18px_40px_-14px_rgba(0,0,0,0.8)]">
          <DrawerHeader
            className={cn(
              'pt-2',
              showQuickReplay ? 'flex flex-row items-center justify-end px-4 pb-1.5' : 'pb-1',
            )}
          >
            <DrawerTitle className="sr-only">{t.appName}</DrawerTitle>
            {showQuickReplay ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onReplayQuestion}
                className="min-h-9 gap-1.5 rounded-full border border-white/10 bg-white/[0.06] px-3 text-xs font-medium text-white/85 hover:bg-white/[0.12] hover:text-white"
              >
                <RotateCcwIcon className="size-3.5" aria-hidden="true" />
                {t.repeatQuestion}
              </Button>
            ) : null}
          </DrawerHeader>

          {showRecordingSurface ? (
            <>
              <div className="flex flex-col gap-3 px-4 pb-2">
                {/* Skeuomorphic panel wrapper enclosing both flush spectrum container and duration progress bar */}
                <div
                  data-slot="recording-stage-shell"
                  className="overflow-hidden rounded-2xl border border-white/12 bg-gradient-to-b from-[#232938] via-[#141822] to-[#090c12] shadow-[inset_0_2px_5px_rgba(0,0,0,0.78),inset_0_-1px_1px_rgba(255,255,255,0.08),0_1px_0_rgba(255,255,255,0.06)]"
                >
                  {/* Spectrum box meets wrapper left & right walls cleanly with zero horizontal outer padding */}
                  <div
                    data-slot="recording-spectrum-box"
                    className="w-full rounded-2xl border-b border-white/10 bg-[#12151e]/85 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                  >
                    <div className="flex items-center justify-between gap-2 px-3.5 pb-1.5">
                      <div className="flex items-center gap-2">
                        <span
                          aria-hidden="true"
                          className={cn(
                            'size-2.5 rounded-full',
                            isCompleting
                              ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.75)]'
                              : 'animate-pulse bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.75)]',
                          )}
                        />
                        <span className="text-xs font-medium tracking-wide text-foreground">
                          {t.recording}
                        </span>
                      </div>
                      <span className="shrink-0 font-mono text-xs tabular-nums text-muted-foreground">
                        {formatDurationMmSs(displayElapsedMs)}
                      </span>
                    </div>

                    <AudioWaveform
                      levels={isCompleting ? EMPTY_WAVE_LEVELS : bars}
                      colorVariant="white"
                      className="h-16 w-full px-3"
                    />
                  </div>

                  <div className="px-3 py-2.5">
                    <RecordingProgressBar
                      elapsedMs={displayElapsedMs}
                      totalDurationMs={totalDurationMs}
                      locale={locale}
                      phase={progressPhase}
                      thankYouLabel={t.answerSavedThanks}
                    />
                  </div>
                </div>

                {showLiveCaption ? (
                  <LiveCaption
                    label={t.answerLabel}
                    text={caption}
                    placeholder={degraded ? t.listeningFallback : t.listeningNow}
                  />
                ) : null}

                <span className="sr-only" aria-live="polite">
                  {srAnnouncement}
                </span>
              </div>

              <DrawerFooter className="mx-4 mt-1.5 mb-[max(1rem,env(safe-area-inset-bottom))] gap-2 rounded-2xl border border-white/12 bg-gradient-to-b from-[#1e2330] via-[#141720] to-[#0d1017] p-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),inset_0_-1px_1px_rgba(0,0,0,0.6),0_2px_6px_rgba(0,0,0,0.45)]">
                <Button
                  type="button"
                  size="lg"
                  disabled={isCompleting}
                  className="h-12 w-full rounded-xl bg-white text-slate-950 hover:bg-white/90"
                  onClick={onFinish}
                >
                  {t.finishAnswer}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={isCompleting}
                  className="h-11 w-full rounded-xl text-muted-foreground"
                  onClick={() => setConfirmCancelOpen(true)}
                >
                  {t.cancel}
                </Button>
              </DrawerFooter>
            </>
          ) : (
            <div className="px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
              <div className="rounded-2xl border border-white/12 bg-gradient-to-b from-[#202430]/95 via-[#151822] to-[#0f1118] px-4 py-3 shadow-[inset_0_2px_5px_rgba(0,0,0,0.72),inset_0_1px_0_rgba(255,255,255,0.08)]">
                {children}
              </div>
            </div>
          )}
        </DrawerContent>
      </Drawer>

      <AlertDialog open={showCancelDialog} onOpenChange={setConfirmCancelOpen}>
        <AlertDialogContent stacked>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.cancelRecordingTitle}</AlertDialogTitle>
            <AlertDialogDescription>{t.cancelRecordingBody}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>
              {activeMode === 'confirming' || activeMode === 'text_input'
                ? t.keepReviewing
                : t.continueRecording}
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                setConfirmCancelOpen(false);
                onCancelConfirmed();
              }}
            >
              {t.discardRecording}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
