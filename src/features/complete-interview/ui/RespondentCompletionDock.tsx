'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { CheckCircle2Icon, InfoIcon } from 'lucide-react';
import { RESPONDENT_COMPLETION_CONFIG } from '@/shared/config';
import { useT } from '@/shared/i18n';
import { Button } from '@/shared/ui/button';
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from '@/shared/ui/drawer';
import { Spinner } from '@/shared/ui/spinner';

interface RespondentCompletionDockProps {
  locale: string;
  pendingUploadCount: number;
  pendingTranscriptCount: number;
  selfieSyncPending?: boolean;
  hasBlockingError?: boolean;
  renderAction: (disabled: boolean) => ReactNode;
  secondaryAction?: ReactNode;
}

/**
 * Sticky bottom dock + arrival status drawer that prevents respondents from leaving
 * or closing the tab before audio uploads and server transcriptions finish.
 */
export function RespondentCompletionDock({
  locale,
  pendingUploadCount,
  pendingTranscriptCount,
  selfieSyncPending = false,
  hasBlockingError = false,
  renderAction,
  secondaryAction,
}: RespondentCompletionDockProps) {
  const t = useT(locale);
  const effectiveUploadPending = pendingUploadCount + (selfieSyncPending ? 1 : 0);
  const [transcriptWaitTimedOut, setTranscriptWaitTimedOut] = useState(false);

  const hasOnlyTranscriptWaiting =
    effectiveUploadPending === 0 && pendingTranscriptCount > 0 && !transcriptWaitTimedOut;

  useEffect(() => {
    if (!hasOnlyTranscriptWaiting) {
      return;
    }
    const timer = window.setTimeout(() => {
      setTranscriptWaitTimedOut(true);
    }, RESPONDENT_COMPLETION_CONFIG.TRANSCRIPT_WAIT_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [hasOnlyTranscriptWaiting]);

  if (pendingTranscriptCount === 0 && transcriptWaitTimedOut) {
    setTranscriptWaitTimedOut(false);
  }

  const isProcessing =
    effectiveUploadPending > 0 || (pendingTranscriptCount > 0 && !transcriptWaitTimedOut);
  const actionDisabled = isProcessing || hasBlockingError;

  const [prevProcessing, setPrevProcessing] = useState(isProcessing);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [becameReadyWhileOpen, setBecameReadyWhileOpen] = useState(false);

  if (isProcessing !== prevProcessing) {
    setPrevProcessing(isProcessing);
    if (prevProcessing && !isProcessing && drawerOpen) {
      setBecameReadyWhileOpen(true);
    }
  }

  const showDrawer = isProcessing ? drawerOpen : drawerOpen && becameReadyWhileOpen;

  return (
    <>
      <div aria-hidden="true" className="h-28 shrink-0" />

      <div
        data-slot="respondent-completion-dock"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-20"
      >
        <div className="pointer-events-auto mx-auto w-full max-w-md space-y-2.5 bg-transparent px-5 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {isProcessing ? (
            <div
              role="status"
              aria-live="polite"
              className="flex items-start justify-between gap-2.5 rounded-xl border border-amber-500/35 bg-amber-500/15 px-3 py-2.5 text-xs backdrop-blur-md"
            >
              <div className="flex min-w-0 flex-1 items-start gap-2.5">
                <Spinner className="mt-0.5 size-4 shrink-0 text-amber-500" />
                <div className="min-w-0 space-y-0.5">
                  <p className="font-semibold text-foreground">{t.reviewStillProcessingTitle}</p>
                  <p className="text-muted-foreground">
                    {t.reviewStillProcessingBody(effectiveUploadPending, pendingTranscriptCount)}
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-9 shrink-0 px-2.5 text-xs underline underline-offset-2"
                onClick={() => {
                  setDrawerOpen(true);
                }}
              >
                {t.reviewOpenStatus}
              </Button>
            </div>
          ) : transcriptWaitTimedOut && pendingTranscriptCount > 0 ? (
            <div
              role="status"
              className="flex items-start gap-2 rounded-xl border border-white/15 bg-black/55 px-3 py-2 text-xs text-muted-foreground backdrop-blur-md"
            >
              <InfoIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <p>{t.reviewSlowSttEscapeHint}</p>
            </div>
          ) : null}

          <div className="flex flex-col gap-2">
            {renderAction(actionDisabled)}
            {secondaryAction}
          </div>
        </div>
      </div>

      <Drawer
        open={showDrawer}
        onOpenChange={(nextOpen) => {
          setDrawerOpen(nextOpen);
          if (!nextOpen) {
            setBecameReadyWhileOpen(false);
          }
        }}
        swipeDirection="down"
        showSwipeHandle
      >
        <DrawerContent className="mx-auto max-w-md rounded-t-3xl pb-[max(1rem,env(safe-area-inset-bottom))]">
          <DrawerHeader className="text-left">
            <div className="flex items-center gap-2.5">
              {isProcessing ? (
                <Spinner className="size-5 shrink-0 text-amber-500" />
              ) : (
                <CheckCircle2Icon className="size-5 shrink-0 text-emerald-500" aria-hidden="true" />
              )}
              <DrawerTitle className="text-base">
                {isProcessing ? t.reviewStillProcessingTitle : t.reviewAllReadyTitle}
              </DrawerTitle>
            </div>
            <DrawerDescription className="pt-1 text-sm">
              {isProcessing
                ? t.reviewStillProcessingBody(effectiveUploadPending, pendingTranscriptCount)
                : t.reviewAllReadyBody}
            </DrawerDescription>
          </DrawerHeader>

          <DrawerFooter className="gap-2 pt-2">
            {renderAction(actionDisabled)}
            <Button
              type="button"
              variant="ghost"
              className="min-h-11 w-full rounded-xl"
              onClick={() => {
                setDrawerOpen(false);
                setBecameReadyWhileOpen(false);
              }}
            >
              {t.reviewHideDrawer}
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    </>
  );
}
