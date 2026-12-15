'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { ExternalLinkIcon, Maximize2Icon, VolumeXIcon } from 'lucide-react';
import { PROMPT_MEDIA_EMBED_POLICY } from '@/shared/config';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import {
  buildPrewarmAwareYouTubeSrc,
  isYouTubeEmbedUrl,
  parseYouTubeIframeMessage,
  postYouTubeCommand,
  registerYouTubeListening,
  resolveEmbedOrigin,
} from './youtube-bridge';

export interface PromptMediaPlayerSpec {
  mode: 'video' | 'image' | 'embed';
  src: string;
  fallbackEmbedSrc?: string | null;
  externalUrl: string;
}

export interface PromptMediaPlayerProps {
  media: PromptMediaPlayerSpec;
  title?: string;
  autoPlay?: boolean;
  prewarm?: boolean;
  controls?: boolean;
  onMediaEnded?: () => void;
  openExternalLabel?: string;
  compact?: boolean;
  showExternalLink?: boolean;
  className?: string;
}

const YOUTUBE_UNMUTED_FALLBACK_DELAY_MS = 450;

function UnmuteOverlayButton({
  compact,
  onClick,
}: {
  compact: boolean;
  onClick: () => void;
}) {
  return (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      onClick={onClick}
      className={cn(
        'absolute bottom-2.5 left-2.5 z-10 gap-1.5 border border-white/25 bg-black/85 text-white backdrop-blur-md hover:bg-black',
        compact ? 'min-h-8 px-2.5 text-[10px]' : 'min-h-11 px-3.5 text-xs',
      )}
    >
      <VolumeXIcon className={compact ? 'size-3' : 'size-4'} aria-hidden="true" />
      {compact ? 'Aktifkan Suara' : 'Suara dibisukan · Ketuk untuk Suara'}
    </Button>
  );
}

/**
 * Shared agnostic media player rendering native HTML5 video, image attachments,
 * or embedded Google Drive / YouTube / Vimeo / HTTPS link previews cleanly.
 * Supports background pre-warming (silent buffer priming) and retries autoplay muted when blocked.
 */
export function PromptMediaPlayer({
  media,
  title = 'Media Pertanyaan',
  autoPlay = false,
  prewarm = false,
  controls = true,
  onMediaEnded,
  openExternalLabel = 'Buka Tautan Asli',
  compact = false,
  showExternalLink = true,
  className,
}: PromptMediaPlayerProps) {
  const [failedImageSrc, setFailedImageSrc] = useState<string | null>(null);
  const [failedVideoSrc, setFailedVideoSrc] = useState<string | null>(null);
  const [autoMutedSrc, setAutoMutedSrc] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const ytChannelId = useId();
  const ytReadyRef = useRef(false);
  const ytStateRef = useRef<number>(-1);
  const ytPrimedRef = useRef(false);
  const ytMutedFallbackTimerRef = useRef<number | null>(null);
  const onMediaEndedRef = useRef(onMediaEnded);
  const autoPlayRef = useRef(autoPlay);
  const prewarmRef = useRef(prewarm);
  const mediaSrcRef = useRef(media.src);

  useEffect(() => {
    onMediaEndedRef.current = onMediaEnded;
    autoPlayRef.current = autoPlay;
    prewarmRef.current = prewarm;
    mediaSrcRef.current = media.src;
  });

  const imageLoadFailed = failedImageSrc === media.src;
  const videoFallbackActive = Boolean(media.fallbackEmbedSrc && failedVideoSrc === media.src);
  const isAutoMuted = autoMutedSrc === media.src;
  const rawEmbedSrc = videoFallbackActive && media.fallbackEmbedSrc ? media.fallbackEmbedSrc : media.src;

  const [embedState, setEmbedState] = useState<{ raw: string; src: string }>(() => ({
    raw: rawEmbedSrc,
    src: buildPrewarmAwareYouTubeSrc(rawEmbedSrc, prewarm, autoPlay),
  }));
  if (embedState.raw !== rawEmbedSrc) {
    setEmbedState({
      raw: rawEmbedSrc,
      src: buildPrewarmAwareYouTubeSrc(rawEmbedSrc, prewarm, autoPlay),
    });
  }
  const embedSrc = embedState.src;
  const isYouTube = media.mode !== 'image' && !(media.mode === 'video' && !videoFallbackActive) && isYouTubeEmbedUrl(embedSrc);
  const embedOrigin = isYouTube ? resolveEmbedOrigin(embedSrc) : null;

  const clearYtFallbackTimer = useCallback(() => {
    if (ytMutedFallbackTimerRef.current !== null) {
      window.clearTimeout(ytMutedFallbackTimerRef.current);
      ytMutedFallbackTimerRef.current = null;
    }
  }, []);

  const triggerYouTubePlayWithFallback = useCallback(() => {
    clearYtFallbackTimer();
    postYouTubeCommand(iframeRef.current, embedOrigin, 'unMute');
    postYouTubeCommand(iframeRef.current, embedOrigin, 'playVideo');

    ytMutedFallbackTimerRef.current = window.setTimeout(() => {
      ytMutedFallbackTimerRef.current = null;
      if (!autoPlayRef.current || ytStateRef.current === 1) return;
      postYouTubeCommand(iframeRef.current, embedOrigin, 'mute');
      postYouTubeCommand(iframeRef.current, embedOrigin, 'playVideo');
      setAutoMutedSrc(mediaSrcRef.current);
    }, YOUTUBE_UNMUTED_FALLBACK_DELAY_MS);
  }, [clearYtFallbackTimer, embedOrigin]);

  useEffect(() => {
    ytReadyRef.current = false;
    ytStateRef.current = -1;
    ytPrimedRef.current = false;
    clearYtFallbackTimer();
  }, [clearYtFallbackTimer, embedSrc]);

  useEffect(() => {
    if (!isYouTube) return undefined;

    const handleWindowMessage = (event: MessageEvent) => {
      const ytEvent = parseYouTubeIframeMessage(event, embedOrigin);
      if (!ytEvent) return;

      if (ytEvent.isReady) {
        ytReadyRef.current = true;
        if (autoPlayRef.current) {
          triggerYouTubePlayWithFallback();
        } else if (prewarmRef.current && !ytPrimedRef.current) {
          postYouTubeCommand(iframeRef.current, embedOrigin, 'mute');
          postYouTubeCommand(iframeRef.current, embedOrigin, 'playVideo');
        }
        return;
      }

      if (typeof ytEvent.playerState === 'number') {
        ytStateRef.current = ytEvent.playerState;
        if (ytEvent.playerState === 1) {
          clearYtFallbackTimer();
          if (prewarmRef.current && !autoPlayRef.current && !ytPrimedRef.current) {
            ytPrimedRef.current = true;
            postYouTubeCommand(iframeRef.current, embedOrigin, 'pauseVideo');
            postYouTubeCommand(iframeRef.current, embedOrigin, 'seekTo', [0, true]);
            postYouTubeCommand(iframeRef.current, embedOrigin, 'unMute');
          }
          return;
        }
        if (ytEvent.playerState === 0 && autoPlayRef.current) {
          onMediaEndedRef.current?.();
        }
      }
    };

    window.addEventListener('message', handleWindowMessage);
    return () => {
      clearYtFallbackTimer();
      window.removeEventListener('message', handleWindowMessage);
    };
  }, [clearYtFallbackTimer, embedOrigin, isYouTube, triggerYouTubePlayWithFallback]);

  useEffect(() => {
    if (!isYouTube || !ytReadyRef.current) return;
    if (autoPlay) {
      triggerYouTubePlayWithFallback();
      return;
    }
    clearYtFallbackTimer();
    if (ytStateRef.current === 1) {
      postYouTubeCommand(iframeRef.current, embedOrigin, 'pauseVideo');
    }
  }, [autoPlay, clearYtFallbackTimer, embedOrigin, isYouTube, triggerYouTubePlayWithFallback]);

  useEffect(() => {
    if (media.mode !== 'video' || videoFallbackActive) {
      return;
    }

    const video = videoRef.current;
    if (!video) return;

    if (!autoPlay) {
      video.pause();
      return;
    }

    let cancelled = false;
    const startPlayback = async () => {
      try {
        await video.play();
      } catch (error) {
        if (cancelled) return;
        if (error instanceof DOMException && error.name === 'NotAllowedError') {
          video.muted = true;
          setAutoMutedSrc(media.src);
          try {
            await video.play();
          } catch {
            // Browser denied autoplay even while muted; native controls remain accessible.
          }
        }
      }
    };

    void startPlayback();
    return () => {
      cancelled = true;
    };
  }, [autoPlay, media.mode, media.src, videoFallbackActive]);

  if (media.mode === 'image' && !imageLoadFailed) {
    return (
      <div
        className={cn(
          'relative flex size-full items-center justify-center overflow-hidden bg-black',
          className,
        )}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={media.src}
          alt={title}
          decoding="async"
          onError={() => setFailedImageSrc(media.src)}
          className="max-h-full max-w-full object-contain select-none"
        />
      </div>
    );
  }

  if (media.mode === 'video' && !videoFallbackActive) {
    return (
      <div className={cn('relative flex size-full items-center justify-center bg-black', className)}>
        <video
          key={media.src}
          ref={videoRef}
          src={media.src}
          controls={controls}
          autoPlay={autoPlay}
          muted={isAutoMuted}
          playsInline
          preload={prewarm || autoPlay ? 'auto' : 'metadata'}
          onEnded={onMediaEnded}
          onPlay={() => {
            if (!videoRef.current?.muted) {
              setAutoMutedSrc(null);
            }
          }}
          onError={() => {
            if (media.fallbackEmbedSrc) {
              setFailedVideoSrc(media.src);
            }
          }}
          className="max-h-full max-w-full bg-black object-contain"
        />

        {isAutoMuted ? (
          <UnmuteOverlayButton
            compact={compact}
            onClick={() => {
              const video = videoRef.current;
              if (!video) return;
              video.muted = false;
              setAutoMutedSrc(null);
              void video.play().catch(() => {});
            }}
          />
        ) : null}
      </div>
    );
  }

  return (
    <div
      className={cn(
        'relative flex size-full flex-col items-center justify-center overflow-hidden bg-black',
        className,
      )}
    >
      <iframe
        ref={iframeRef}
        key={embedSrc}
        src={embedSrc}
        title={title}
        allow={PROMPT_MEDIA_EMBED_POLICY.IFRAME_ALLOW}
        allowFullScreen
        referrerPolicy={PROMPT_MEDIA_EMBED_POLICY.REFERRER_POLICY}
        onLoad={() => {
          if (isYouTube) {
            registerYouTubeListening(iframeRef.current, embedOrigin, ytChannelId);
          }
        }}
        className="size-full border-0 bg-black"
      />
      {isAutoMuted && isYouTube ? (
        <UnmuteOverlayButton
          compact={compact}
          onClick={() => {
            postYouTubeCommand(iframeRef.current, embedOrigin, 'unMute');
            postYouTubeCommand(iframeRef.current, embedOrigin, 'playVideo');
            setAutoMutedSrc(null);
          }}
        />
      ) : null}
      {showExternalLink && !compact ? (
        <div className="pointer-events-none absolute right-2 bottom-2 z-10">
          <Button
            render={<a href={media.externalUrl} target="_blank" rel="noopener noreferrer" />}
            nativeButton={false}
            variant="secondary"
            size="sm"
            className="pointer-events-auto min-h-11 gap-1.5 border border-white/15 bg-black/75 text-xs text-white backdrop-blur-md hover:bg-black/90"
          >
            <ExternalLinkIcon className="size-3.5" aria-hidden="true" />
            {openExternalLabel}
          </Button>
        </div>
      ) : showExternalLink && compact ? (
        <a
          href={media.externalUrl}
          target="_blank"
          rel="noopener noreferrer"
          title={openExternalLabel}
          className="absolute right-1.5 bottom-1.5 z-10 inline-flex items-center gap-1 rounded-md border border-white/15 bg-black/75 px-1.5 py-0.5 text-[10px] text-slate-200 hover:bg-black/90"
        >
          <Maximize2Icon className="size-2.5" aria-hidden="true" />
          Tab
        </a>
      ) : null}
    </div>
  );
}
