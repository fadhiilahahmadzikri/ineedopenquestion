'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ImageOffIcon } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { Skeleton } from '@/shared/ui/skeleton';

interface ShimmerImageProps {
  src: string;
  alt: string;
  aspectRatio: number | string;
  className?: string;
  containerStyle?: CSSProperties;
  imgClassName?: string;
  errorLabel?: string;
}

/**
 * Renders an `<img>` inside a pre-sized aspect-ratio box with a directional GPU shimmer
 * placeholder so dialogs and cards open directly at their final contour without layout shift.
 */
export function ShimmerImage({
  src,
  alt,
  aspectRatio,
  className,
  containerStyle,
  imgClassName,
  errorLabel = 'Gambar gagal dimuat',
}: ShimmerImageProps) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const [errorSrc, setErrorSrc] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const node = imgRef.current;
    if (node?.complete && node.naturalWidth > 0) {
      Promise.resolve().then(() => {
        if (!cancelled) setLoadedSrc(src);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [src]);

  const isLoaded = loadedSrc === src;
  const hasError = errorSrc === src;

  return (
    <div
      data-slot="shimmer-image-frame"
      style={{ aspectRatio: String(aspectRatio), ...containerStyle }}
      className={cn('relative w-full overflow-hidden rounded-lg bg-muted/80', className)}
    >
      {!isLoaded && !hasError ? (
        <Skeleton className="absolute inset-0 size-full rounded-none" />
      ) : null}

      {hasError ? (
        <div className="flex size-full flex-col items-center justify-center gap-2 px-4 text-center text-xs text-muted-foreground">
          <ImageOffIcon className="size-5 opacity-70" aria-hidden="true" />
          <span>{errorLabel}</span>
        </div>
      ) : (
        // Authenticated proxy endpoints or local ObjectURLs bypass Next.js image optimization.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          onLoad={() => setLoadedSrc(src)}
          onError={() => setErrorSrc(src)}
          className={cn(
            'size-full object-contain transition-opacity duration-200',
            isLoaded ? 'opacity-100' : 'opacity-0',
            imgClassName,
          )}
        />
      )}
    </div>
  );
}
