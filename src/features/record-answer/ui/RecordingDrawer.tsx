'use client';

import type { ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import { isLiveSttEnabled } from '@/shared/config';
import { useT } from '@/shared/i18n';
import { staggeredToast } from '@/shared/lib/toast';
import { formatDurationMmSs } from '@/shared/lib/utils';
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

type ActiveDrawerMode = 'ready' | 'recording' | 'transcribing' | 'confirming' | 'picking';

interface RecordingDrawerProps {
  open: boolean;
  mode: 'closed' | ActiveDrawerMode;
  locale: string;
  elapsedMs: number;
  bars: number[];
  caption: string;
  silenceHint: boolean;
  degraded: boolean;
  onFinish: () => void;
  onCancelConfirmed: () => void;
  hasUnsavedDraft?: boolean;
  showLiveCaption?: boolean;
  children?: ReactNode;
}

export function RecordingDrawer({
  open,
  mode,
  locale,
  elapsedMs,
  bars,
  caption,
  silenceHint,
  degraded,
  onFinish,
  onCancelConfirmed,
  hasUnsavedDraft = false,
  showLiveCaption = isLiveSttEnabled(),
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

  const showCancelDialog = confirmCancelOpen && open && activeMode !== 'transcribing';

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) return;
    if (activeMode === 'transcribing') return;
    if (activeMode === 'recording' || (activeMode === 'confirming' && hasUnsavedDraft)) {
      setConfirmCancelOpen(true);
      return;
    }
    setConfirmCancelOpen(false);
    onCancelConfirmed();
  }

  return (
    <>
      <Drawer
        open={open}
        onOpenChange={handleOpenChange}
        swipeDirection="down"
        showSwipeHandle
        modal
        disablePointerDismissal={activeMode === 'transcribing' || showCancelDialog}
      >
        <DrawerContent className="mx-auto max-w-md rounded-t-[28px] border-t border-white/[0.1] bg-[linear-gradient(180deg,#25262D_0%,#1C1D22_40%,#18191E_100%)] shadow-[0_-18px_40px_-14px_rgba(0,0,0,0.75)]">
          <DrawerHeader className="pb-1 pt-2">
            <DrawerTitle className="sr-only">{t.appName}</DrawerTitle>
          </DrawerHeader>

          {activeMode === 'recording' ? (
            <>
              <div className="flex flex-col gap-3.5 px-4 pb-2">
                {showLiveCaption ? (
                  <>
                    <div className="flex items-center gap-3">
                      <AudioWaveform levels={bars} className="min-w-0 flex-1" />
                      <span className="shrink-0 font-mono text-xs tabular-nums text-muted-foreground">
                        {formatDurationMmSs(elapsedMs)}
                      </span>
                    </div>

                    <span className="sr-only" aria-live="polite">
                      {srAnnouncement}
                    </span>

                    <LiveCaption
                      label={t.answerLabel}
                      text={caption}
                      placeholder={degraded ? t.listeningFallback : t.listeningNow}
                    />
                  </>
                ) : (
                  <div className="flex flex-col gap-3 rounded-2xl border border-white/[0.09] bg-[#191A1E]/90 px-4 py-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          aria-hidden="true"
                          className="size-2.5 animate-pulse rounded-full bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.75)]"
                        />
                        <span className="text-xs font-medium tracking-wide text-foreground">
                          {t.recording}
                        </span>
                      </div>
                      <span className="shrink-0 font-mono text-xs tabular-nums text-muted-foreground">
                        {formatDurationMmSs(elapsedMs)}
                      </span>
                    </div>

                    <AudioWaveform levels={bars} className="h-16 w-full" />

                    <span className="sr-only" aria-live="polite">
                      {srAnnouncement}
                    </span>
                  </div>
                )}
              </div>

              <DrawerFooter className="gap-2 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
                <Button
                  type="button"
                  size="lg"
                  className="h-12 w-full rounded-xl bg-white text-slate-950 hover:bg-white/90"
                  onClick={onFinish}
                >
                  {t.finishAnswer}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="h-11 w-full rounded-xl text-muted-foreground"
                  onClick={() => setConfirmCancelOpen(true)}
                >
                  {t.cancel}
                </Button>
              </DrawerFooter>
            </>
          ) : (
            <div className="px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">{children}</div>
          )}
        </DrawerContent>
      </Drawer>

      <AlertDialog open={showCancelDialog} onOpenChange={setConfirmCancelOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.cancelRecordingTitle}</AlertDialogTitle>
            <AlertDialogDescription>{t.cancelRecordingBody}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>
              {activeMode === 'confirming' ? t.keepReviewing : t.continueRecording}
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
