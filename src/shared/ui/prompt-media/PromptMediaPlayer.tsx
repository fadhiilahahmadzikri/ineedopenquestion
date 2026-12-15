'use client';

import { useEffect, useRef, useState } from 'react';
import { ExternalLinkIcon, Maximize2Icon, VolumeXIcon } from 'lucide-react';
import { PROMPT_MEDIA_EMBED_POLICY } from '@/shared/config';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';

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
  controls?: boolean;
  onMediaEnded?: () => void;
  openExternalLabel?: string;
  compact?: boolean;
  className?: string;
}

/**
 * Shared agnostic media player rendering native HTML5 video, image attachments,
 * or embedded Google Drive / YouTube / Vimeo / HTTPS link previews cleanly.
 * Automatically retries autoplay muted when browser policy blocks unmuted playback
 * and falls back to the embed preview URL if direct video streaming fails.
 */
export function PromptMediaPlayer({
  media,
  title = 'Media Pertanyaan',
  autoPlay = false,
  controls = true,
  onMediaEnded,
  openExternalLabel = 'Buka Tautan Asli',
  compact = false,
  className,
}: PromptMediaPlayerProps) {
  const [failedImageSrc, setFailedImageSrc] = useState<string | null>(null);
  const [failedVideoSrc, setFailedVideoSrc] = useState<string | null>(null);
  const [autoMutedSrc, setAutoMutedSrc] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const imageLoadFailed = failedImageSrc === media.src;
  const videoFallbackActive = Boolean(media.fallbackEmbedSrc && failedVideoSrc === media.src);
  const isAutoMuted = autoMutedSrc === media.src;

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
          preload="metadata"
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
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              const video = videoRef.current;
              if (!video) return;
              video.muted = false;
              setAutoMutedSrc(null);
              void video.play().catch(() => {});
            }}
            className={cn(
              'absolute left-2.5 bottom-2.5 z-10 gap-1.5 border border-white/25 bg-black/85 text-white backdrop-blur-md hover:bg-black',
              compact ? 'min-h-8 px-2.5 text-[10px]' : 'min-h-11 px-3.5 text-xs',
            )}
          >
            <VolumeXIcon className={compact ? 'size-3' : 'size-4'} aria-hidden="true" />
            {compact ? 'Aktifkan Suara' : 'Suara dibisukan · Ketuk untuk Suara'}
          </Button>
        ) : null}
      </div>
    );
  }

  const embedSrc = videoFallbackActive && media.fallbackEmbedSrc ? media.fallbackEmbedSrc : media.src;

  return (
    <div
      className={cn(
        'relative flex size-full flex-col items-center justify-center overflow-hidden bg-black',
        className,
      )}
    >
      <iframe
        key={embedSrc}
        src={embedSrc}
        title={title}
        allow={PROMPT_MEDIA_EMBED_POLICY.IFRAME_ALLOW}
        allowFullScreen
        referrerPolicy={PROMPT_MEDIA_EMBED_POLICY.REFERRER_POLICY}
        className="size-full border-0 bg-black"
      />
      {!compact ? (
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
      ) : (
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
      )}
    </div>
  );
}
