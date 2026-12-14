'use client';

import { useEffect, useRef, useState } from 'react';
import { ExternalLinkIcon, RotateCwIcon, SkipForwardIcon, XIcon } from 'lucide-react';
import type { ResolvedPromptMedia } from '@/entities/interview';
import { useT } from '@/shared/i18n';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { PromptMediaPlayer } from '@/shared/ui/prompt-media';

interface PromptMediaFullscreenModalProps {
  open: boolean;
  locale: string;
  media: ResolvedPromptMedia | null;
  questionPrompt: string;
  hideQuestionTitle?: boolean;
  hasFollowUpAudio?: boolean;
  onComplete: () => void;
}

type LockableOrientation = ScreenOrientation & {
  lock?: (orientation: 'landscape' | 'portrait' | 'any' | 'natural') => Promise<void>;
  unlock?: () => void;
};

/**
 * Fullscreen modal overlay for question reference media (Google Drive video, YouTube,
 * direct video, or image). Attempts native fullscreen + landscape orientation lock when
 * configured (`orientation === 'landscape'` & `autoRotate`), unlocks on exit, and offers
 * a CSS landscape rotation toggle plus accessible exit triggers so respondents stay in control.
 */
export function PromptMediaFullscreenModal({
  open,
  locale,
  media,
  questionPrompt,
  hideQuestionTitle = false,
  hasFollowUpAudio = false,
  onComplete,
}: PromptMediaFullscreenModalProps) {
  const t = useT(locale);
  const resolvedHeaderTitle = hideQuestionTitle ? t.promptMediaWatchingTitle : questionPrompt;
  const resolvedExitLabel = hasFollowUpAudio
    ? t.promptMediaContinue
    : media?.mode === 'video' || media?.mode === 'embed'
      ? t.promptMediaSkipAndAnswer
      : t.promptMediaDoneAndAnswer;
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [cssRotated, setCssRotated] = useState(false);

  const shouldTryLandscapeLock = Boolean(
    open && media && media.orientation === 'landscape' && media.autoRotate,
  );
  const effectiveCssRotated = Boolean(
    open && media && media.orientation === 'landscape' && cssRotated,
  );

  useEffect(() => {
    if (!open || !media || !shouldTryLandscapeLock) {
      return;
    }

    let released = false;
    const node = stageRef.current;

    const enterLandscape = async () => {
      try {
        if (node?.requestFullscreen && !document.fullscreenElement) {
          await node.requestFullscreen();
        }
      } catch {
        // Browsers without user-gesture allowance silently stay in full-viewport modal.
      }
      try {
        const orientation = screen.orientation as LockableOrientation | undefined;
        if (!released && orientation?.lock) {
          await orientation.lock('landscape');
        }
      } catch {
        // iOS Safari / desktop viewports expose CSS rotate toggle instead.
      }
    };
    void enterLandscape();

    return () => {
      released = true;
      try {
        const orientation = screen.orientation as LockableOrientation | undefined;
        orientation?.unlock?.();
      } catch {
        // Ignore unlock errors outside locked state.
      }
      if (typeof document !== 'undefined' && document.fullscreenElement === node) {
        void document.exitFullscreen?.().catch(() => {});
      }
    };
  }, [media, open, shouldTryLandscapeLock]);

  const handleExit = () => {
    setCssRotated(false);
    onComplete();
  };

  if (!open || !media) {
    return null;
  }

  return (
    <div
      ref={stageRef}
      role="dialog"
      aria-modal="true"
      aria-label={t.promptMediaTitle}
      className="fixed inset-0 z-[100] flex flex-col justify-between bg-[#050811]/95 p-3 text-white backdrop-blur-md sm:p-5"
    >
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-medium tracking-wide text-slate-300 uppercase">
            {t.promptMediaTitle} · {media.providerLabel}
          </p>
          <h2 className="line-clamp-1 text-sm font-semibold text-white sm:text-base">
            {resolvedHeaderTitle}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          {media.orientation === 'landscape' ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setCssRotated((prev) => !prev)}
              className="min-h-11 gap-1.5 border-white/20 bg-white/10 text-xs text-white hover:bg-white/20"
            >
              <RotateCwIcon className="size-4" aria-hidden="true" />
              {effectiveCssRotated ? t.promptMediaResetRotateLabel : t.promptMediaRotateLabel}
            </Button>
          ) : null}

          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t.promptMediaCloseModal}
            onClick={handleExit}
            className="min-h-11 min-w-11 rounded-xl border border-white/20 bg-white/10 text-white hover:bg-white/20"
          >
            <XIcon className="size-5" aria-hidden="true" />
          </Button>
        </div>
      </header>

      <div className="relative my-2 flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-2xl border border-white/12 bg-black">
        <div
          className={cn(
            'flex items-center justify-center transition-transform duration-300',
            effectiveCssRotated
              ? 'h-[calc(100vw-2rem)] w-[calc(100dvh-10.5rem)] rotate-90'
              : 'size-full',
          )}
        >
          <PromptMediaPlayer
            media={media}
            title={resolvedHeaderTitle}
            autoPlay
            controls
            openExternalLabel={t.promptMediaOpenExternal}
            onMediaEnded={handleExit}
            className="size-full"
          />
        </div>
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-2 pb-[env(safe-area-inset-bottom)]">
        <div className="flex items-center gap-2">
          <Button
            render={<a href={media.externalUrl} target="_blank" rel="noopener noreferrer" />}
            nativeButton={false}
            variant="ghost"
            size="sm"
            className="min-h-11 gap-1.5 text-xs text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <ExternalLinkIcon className="size-4" aria-hidden="true" />
            {t.promptMediaOpenExternal}
          </Button>
          {media.orientation === 'landscape' && media.autoRotate ? (
            <span className="hidden text-[11px] text-slate-400 sm:inline">
              {t.promptMediaLandscapeHint}
            </span>
          ) : null}
        </div>

        <Button
          type="button"
          size="lg"
          onClick={handleExit}
          className="min-h-11 gap-2 rounded-xl bg-white px-5 font-semibold text-slate-950 hover:bg-slate-100"
        >
          <SkipForwardIcon className="size-4" aria-hidden="true" />
          {resolvedExitLabel}
        </Button>
      </footer>
    </div>
  );
}
