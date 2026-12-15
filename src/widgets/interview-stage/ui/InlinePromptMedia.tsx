'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Maximize2Icon, Minimize2Icon, SkipForwardIcon, XIcon } from 'lucide-react';
import type { ResolvedPromptMedia } from '@/entities/interview';
import { useT } from '@/shared/i18n';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { PromptMediaPlayer } from '@/shared/ui/prompt-media';

interface InlinePromptMediaProps {
  locale: string;
  media: ResolvedPromptMedia;
  visible: boolean;
  autoPlay: boolean;
  prewarm: boolean;
  questionPrompt: string;
  showContinueButton?: boolean;
  onContinue?: () => void;
  onClose?: () => void;
  onMediaEnded?: () => void;
}

const COMPACT_LANDSCAPE_MAX_HEIGHT_PX = 560;

function isCompactLandscapeViewport(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.innerWidth > window.innerHeight && window.innerHeight <= COMPACT_LANDSCAPE_MAX_HEIGHT_PX
  );
}

/**
 * Inline companion media box rendered directly beneath the floating mascot.
 * Mounts silently during Beat-1 audio (`visible === false`, `prewarm === true`) so
 * YouTube/video/images finish buffering before reveal, and promotes cleanly into
 * fullscreen either via the manual button or upon rotating into compact landscape.
 */
export function InlinePromptMedia({
  locale,
  media,
  visible,
  autoPlay,
  prewarm,
  questionPrompt,
  showContinueButton = false,
  onContinue,
  onClose,
  onMediaEnded,
}: InlinePromptMediaProps) {
  const t = useT(locale);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const [manualFullscreenSrc, setManualFullscreenSrc] = useState<string | null>(null);
  const [dismissedRotationSrc, setDismissedRotationSrc] = useState<string | null>(null);
  const [compactLandscape, setCompactLandscape] = useState<boolean>(isCompactLandscapeViewport);

  const autoRotateEnabled = media.autoRotate && media.orientation !== 'portrait';
  const manualFullscreen = manualFullscreenSrc === media.src;
  const rotationFullscreen =
    visible && autoRotateEnabled && compactLandscape && dismissedRotationSrc !== media.src;
  const isFullscreen = visible && (manualFullscreen || rotationFullscreen);

  const enterManualFullscreen = useCallback(() => {
    setManualFullscreenSrc(media.src);
    const node = frameRef.current;
    if (node && typeof node.requestFullscreen === 'function' && !document.fullscreenElement) {
      void node.requestFullscreen().catch(() => {
        // Viewport fixed fullscreen overlay still activates when browser API rejects.
      });
    }
  }, [media.src]);

  const exitFullscreen = useCallback(() => {
    setManualFullscreenSrc(null);
    if (compactLandscape) {
      setDismissedRotationSrc(media.src);
    }
    if (typeof document !== 'undefined' && document.fullscreenElement === frameRef.current) {
      void document.exitFullscreen?.().catch(() => {});
    }
  }, [compactLandscape, media.src]);

  useEffect(() => {
    const syncOrientation = () => {
      const nextCompactLandscape = isCompactLandscapeViewport();
      setCompactLandscape(nextCompactLandscape);
      if (!nextCompactLandscape) {
        setDismissedRotationSrc(null);
      }
    };

    window.addEventListener('resize', syncOrientation);
    window.addEventListener('orientationchange', syncOrientation);
    return () => {
      window.removeEventListener('resize', syncOrientation);
      window.removeEventListener('orientationchange', syncOrientation);
    };
  }, []);

  useEffect(() => {
    const node = frameRef.current;
    if (!rotationFullscreen || !node) return;
    if (typeof node.requestFullscreen === 'function' && !document.fullscreenElement) {
      void node.requestFullscreen().catch(() => {});
    }
  }, [rotationFullscreen]);

  useEffect(() => {
    if (!visible && typeof document !== 'undefined' && document.fullscreenElement === frameRef.current) {
      void document.exitFullscreen?.().catch(() => {});
    }
  }, [visible]);

  useEffect(() => {
    const handleFullscreenChange = () => {
      if (typeof document === 'undefined' || document.fullscreenElement) return;
      setManualFullscreenSrc(null);
      if (isCompactLandscapeViewport()) {
        setDismissedRotationSrc(media.src);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && isFullscreen) {
        exitFullscreen();
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [exitFullscreen, isFullscreen, media.src]);

  return (
    <div
      data-slot="inline-prompt-media"
      aria-hidden={!visible}
      inert={!visible ? true : undefined}
      className={cn(
        'w-full max-w-md transition-[max-height,opacity,transform] duration-500 ease-out',
        visible
          ? 'max-h-[540px] translate-y-0 opacity-100'
          : 'pointer-events-none max-h-0 -translate-y-2 overflow-hidden opacity-0',
      )}
    >
      <div
        ref={frameRef}
        data-slot="prompt-media-frame"
        role={isFullscreen ? 'dialog' : undefined}
        aria-modal={isFullscreen ? true : undefined}
        aria-label={isFullscreen ? questionPrompt : undefined}
        className={cn(
          isFullscreen
            ? 'fixed inset-0 z-[100] flex items-center justify-center bg-black p-2 pt-[max(0.5rem,env(safe-area-inset-top))] pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:p-4'
            : 'relative aspect-video w-full overflow-hidden rounded-2xl border border-white/15 bg-black shadow-[0_18px_48px_-14px_rgba(0,0,0,0.85)]',
        )}
      >
        <PromptMediaPlayer
          key={media.src}
          media={media}
          title={questionPrompt}
          autoPlay={visible && autoPlay}
          prewarm={prewarm}
          controls
          openExternalLabel={t.promptMediaOpenExternal}
          compact={!isFullscreen}
          showExternalLink={isFullscreen}
          onMediaEnded={() => {
            if (!visible) return;
            if (isFullscreen) exitFullscreen();
            onMediaEnded?.();
          }}
          className={isFullscreen ? 'size-full max-h-full max-w-full rounded-xl' : 'size-full'}
        />

        {visible ? (
          <div
            className={cn(
              'z-20 flex items-center gap-1.5',
              isFullscreen
                ? 'fixed top-[max(0.75rem,env(safe-area-inset-top))] right-[max(0.75rem,env(safe-area-inset-right))]'
                : 'absolute top-2.5 right-2.5',
            )}
          >
            <Button
              type="button"
              variant="secondary"
              size="icon"
              aria-label={isFullscreen ? t.promptMediaExitFullscreen : t.promptMediaEnterFullscreen}
              title={isFullscreen ? t.promptMediaExitFullscreen : t.promptMediaEnterFullscreen}
              onClick={isFullscreen ? exitFullscreen : enterManualFullscreen}
              className={cn(
                'rounded-xl border border-white/20 bg-black/75 text-white backdrop-blur-md hover:bg-black/90',
                isFullscreen ? 'min-h-11 min-w-11' : 'size-9',
              )}
            >
              {isFullscreen ? (
                <Minimize2Icon className="size-4" aria-hidden="true" />
              ) : (
                <Maximize2Icon className="size-4" aria-hidden="true" />
              )}
            </Button>
            {!isFullscreen && onClose ? (
              <Button
                type="button"
                variant="secondary"
                size="icon"
                aria-label={t.promptMediaHide}
                title={t.promptMediaHide}
                onClick={onClose}
                className="size-9 rounded-xl border border-white/20 bg-black/75 text-white backdrop-blur-md hover:bg-black/90"
              >
                <XIcon className="size-4" aria-hidden="true" />
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      {visible && !isFullscreen && showContinueButton && onContinue ? (
        <Button
          type="button"
          size="lg"
          onClick={onContinue}
          className="mt-3 h-12 w-full rounded-xl bg-white font-semibold text-slate-950 hover:bg-slate-100"
        >
          <SkipForwardIcon className="size-4" aria-hidden="true" />
          {t.promptMediaContinue}
        </Button>
      ) : null}
    </div>
  );
}
