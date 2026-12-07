'use client';

import type { ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import { useT } from '@/shared/i18n';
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
import { Button } from '@/shared/ui/button';
import {
  Drawer,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from '@/shared/ui/drawer';
import { LiveCaption } from './LiveCaption';
import { Waveform } from './Waveform';

interface RecordingDrawerProps {
  open: boolean;
  mode: 'closed' | 'ready' | 'recording' | 'transcribing' | 'confirming' | 'picking';
  locale: string;
  elapsedMs: number;
  bars: number[];
  caption: string;
  silenceHint: boolean;
  degraded: boolean;
  onFinish: () => void;
  onCancelConfirmed: () => void;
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
  children,
}: RecordingDrawerProps) {
  const t = useT(locale);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const lastAnnouncementRef = useRef<number>(0);
  const [srAnnouncement, setSrAnnouncement] = useState('');

  useEffect(() => {
    const sec = Math.floor(elapsedMs / 1000);
    if (sec === 30 && lastAnnouncementRef.current !== 30) {
      lastAnnouncementRef.current = 30;
      setSrAnnouncement('00:30');
    }
  }, [elapsedMs]);

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) return;
    // Require explicit Cancel confirmation while actively recording; allow dismissing pre-record/pick drawers cleanly.
    if (mode === 'recording') {
      setConfirmCancelOpen(true);
      return;
    }
    if (mode === 'ready' || mode === 'picking') {
      onCancelConfirmed();
    }
  }

  return (
    <>
      <Drawer
        open={open}
        onOpenChange={handleOpenChange}
        swipeDirection="down"
        showSwipeHandle
        modal
        disablePointerDismissal
      >
        <DrawerContent className="mx-auto max-w-md rounded-t-2xl border-border/80 bg-card">
          <DrawerHeader className="pb-2">
            <DrawerTitle className="sr-only">{t.appName}</DrawerTitle>
          </DrawerHeader>

          {mode === 'recording' ? (
            <>
              <div className="flex flex-col gap-4 px-4 pb-2">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                    <span className="size-2 rounded-full bg-destructive animate-pulse" aria-hidden="true" />
                    <span>{t.recording}</span>
                  </div>
                  <span className="font-mono text-xs tabular-nums text-muted-foreground">
                    {formatDurationMmSs(elapsedMs)}
                  </span>
                </div>

                <span className="sr-only" aria-live="polite">
                  {srAnnouncement}
                </span>

                <Waveform levels={bars} />

                <LiveCaption
                  label={t.weHeard}
                  text={caption}
                  placeholder={degraded ? t.listeningFallback : t.tapToAnswer}
                />

                {silenceHint ? (
                  <p className="text-center text-xs text-muted-foreground">{t.speakCloser}</p>
                ) : null}
              </div>

              <DrawerFooter className="pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
                <Button
                  type="button"
                  size="lg"
                  className="h-12 w-full rounded-xl"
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

      <AlertDialog open={confirmCancelOpen} onOpenChange={setConfirmCancelOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.cancelRecordingTitle}</AlertDialogTitle>
            <AlertDialogDescription>{t.cancelRecordingBody}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.continueRecording}</AlertDialogCancel>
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
