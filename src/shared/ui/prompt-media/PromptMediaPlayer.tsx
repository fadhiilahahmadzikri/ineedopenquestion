'use client';

import { useState } from 'react';
import { ExternalLinkIcon, Maximize2Icon } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';

export interface PromptMediaPlayerSpec {
  mode: 'video' | 'image' | 'embed';
  src: string;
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
  const [imageLoadFailed, setImageLoadFailed] = useState(false);

  if (media.mode === 'image' && !imageLoadFailed) {
    return (
      <div
        className={cn(
          'relative flex size-full items-center justify-center overflow-hidden bg-black/90',
          className,
        )}
      >
        {/* Native <img> supports arbitrary HTTPS/Drive thumbnail URLs cleanly in client players */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={media.src}
          alt={title}
          onError={() => setImageLoadFailed(true)}
          className="max-h-full max-w-full object-contain select-none"
        />
      </div>
    );
  }

  if (media.mode === 'video') {
    return (
      <div className={cn('relative flex size-full items-center justify-center bg-black', className)}>
        <video
          key={media.src}
          src={media.src}
          controls={controls}
          autoPlay={autoPlay}
          playsInline
          preload="metadata"
          onEnded={onMediaEnded}
          className="max-h-full max-w-full bg-black object-contain"
        />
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
        key={media.src}
        src={media.src}
        title={title}
        allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
        allowFullScreen
        referrerPolicy="no-referrer"
        className="size-full border-0 bg-black"
      />
      {!compact ? (
        <div className="pointer-events-none absolute right-2 bottom-2 z-10">
          <Button
            render={<a href={media.externalUrl} target="_blank" rel="noopener noreferrer" />}
            nativeButton={false}
            variant="secondary"
            size="sm"
            className="pointer-events-auto min-h-9 gap-1.5 border border-white/15 bg-black/75 text-[11px] text-white backdrop-blur-md hover:bg-black/90"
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
