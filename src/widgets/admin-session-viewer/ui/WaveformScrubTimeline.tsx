'use client';

import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { formatDurationMmSs } from '@/shared/lib/utils';
import { WAVEFORM_BAR_COUNT } from '@/shared/lib/voice';

export type TrackDecodeStatus = 'idle' | 'loading' | 'ready' | 'error';

interface WaveformScrubTimelineProps {
  status: TrackDecodeStatus;
  peaks: number[] | null;
  currentTime: number;
  duration: number;
  onEnsureLoaded?: () => void;
  onSeekRatio: (ratio: number) => void;
}

const LOADING_PLACEHOLDER_BARS = Array.from({ length: WAVEFORM_BAR_COUNT }, () => 0.18);
const PLAYED_TOP_GRADIENT = 'linear-gradient(to top, #2653F5 0%, #62B1FF 65%, #C4F6FF 100%)';
const PLAYED_BOTTOM_GRADIENT = 'linear-gradient(to bottom, #3B6ED9 0%, #1B2F6B 100%)';
const HOVER_TOP_GRADIENT = 'linear-gradient(to top, #3148FA 0%, #8FD4FF 100%)';

export function WaveformScrubTimeline({
  status,
  peaks,
  currentTime,
  duration,
  onEnsureLoaded,
  onSeekRatio,
}: WaveformScrubTimelineProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const draggingPointerIdRef = useRef<number | null>(null);
  const suppressNextClickRef = useRef(false);

  const [hoverRatio, setHoverRatio] = useState<number | null>(null);
  const [dragRatio, setDragRatio] = useState<number | null>(null);

  const safeDuration = Number.isFinite(duration) && duration > 0 ? duration : 0;
  const playbackRatio =
    safeDuration > 0 ? Math.min(1, Math.max(0, currentTime / safeDuration)) : 0;
  const activeRatio = dragRatio ?? playbackRatio;
  const previewRatio = dragRatio ?? hoverRatio;
  const bars = status === 'ready' && peaks && peaks.length > 0 ? peaks : LOADING_PLACEHOLDER_BARS;
  const isLoadingBars = status !== 'ready' || !peaks;

  function ratioFromClientX(clientX: number): number {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return 0;
    return Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
  }

  function handlePointerDown(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    draggingPointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic pointer events in tests may not map to an active browser pointer ID.
    }
    const nextRatio = ratioFromClientX(e.clientX);
    setDragRatio(nextRatio);
    setHoverRatio(nextRatio);
    onEnsureLoaded?.();
  }

  function handlePointerMove(e: PointerEvent<HTMLDivElement>) {
    const nextRatio = ratioFromClientX(e.clientX);
    setHoverRatio(nextRatio);
    if (draggingPointerIdRef.current === e.pointerId) {
      setDragRatio(nextRatio);
    }
  }

  function finishPointerScrub(e: PointerEvent<HTMLDivElement>, commitSeek: boolean) {
    if (draggingPointerIdRef.current !== e.pointerId) return;
    draggingPointerIdRef.current = null;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Safe no-op when pointer capture wasn't established.
    }
    const finalRatio = ratioFromClientX(e.clientX);
    setDragRatio(null);
    if (commitSeek) {
      suppressNextClickRef.current = true;
      onSeekRatio(finalRatio);
    }
  }

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const nextRatio =
        safeDuration > 0
          ? Math.min(1, (currentTime + 5) / safeDuration)
          : Math.min(1, activeRatio + 0.1);
      onSeekRatio(nextRatio);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const nextRatio =
        safeDuration > 0
          ? Math.max(0, (currentTime - 5) / safeDuration)
          : Math.max(0, activeRatio - 0.1);
      onSeekRatio(nextRatio);
    } else if (e.key === 'Home') {
      e.preventDefault();
      onSeekRatio(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      onSeekRatio(0.99);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSeekRatio(activeRatio);
    }
  }

  if (status === 'error') {
    return (
      <div className="flex items-center justify-between gap-2 pt-1 text-xs text-muted-foreground">
        <span>Spektrum audio gagal dimuat. Klik tombol putar untuk mencoba lagi.</span>
      </div>
    );
  }

  const displayedCurrentSec =
    previewRatio !== null ? previewRatio * safeDuration : currentTime;

  return (
    <div className="relative w-full pt-1 select-none">
      <div
        ref={containerRef}
        role="slider"
        tabIndex={0}
        aria-label="Garis waktu pemutar audio"
        aria-valuemin={0}
        aria-valuemax={Math.max(1, Math.floor(safeDuration))}
        aria-valuenow={Math.floor(currentTime)}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(e) => finishPointerScrub(e, true)}
        onPointerCancel={(e) => finishPointerScrub(e, false)}
        onMouseLeave={() => {
          if (draggingPointerIdRef.current === null) setHoverRatio(null);
        }}
        onClick={(e) => {
          if (suppressNextClickRef.current) {
            suppressNextClickRef.current = false;
            return;
          }
          onSeekRatio(ratioFromClientX(e.clientX));
        }}
        onKeyDown={handleKeyDown}
        className="group relative w-full touch-none cursor-pointer rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <div
          className={
            isLoadingBars
              ? 'skeleton-shimmer flex h-10 w-full items-end gap-[1.5px] rounded-sm opacity-75'
              : 'flex h-10 w-full items-end gap-[1.5px]'
          }
        >
          {bars.map((height, idx) => {
            const barPos = (idx + 0.5) / bars.length;
            const isPlayed = !isLoadingBars && barPos <= activeRatio;
            const isHoverAhead =
              !isLoadingBars &&
              previewRatio !== null &&
              barPos > activeRatio &&
              barPos <= previewRatio;

            return (
              <span
                key={`top-${idx}`}
                style={{
                  height: `${Math.round(height * 100)}%`,
                  background: isPlayed
                    ? PLAYED_TOP_GRADIENT
                    : isHoverAhead
                      ? HOVER_TOP_GRADIENT
                      : undefined,
                }}
                className={
                  isPlayed || isHoverAhead
                    ? 'min-w-[1px] flex-1'
                    : 'min-w-[1px] flex-1 bg-muted-foreground/35 transition-[height] duration-300'
                }
              />
            );
          })}
        </div>

        <div className="h-[1.5px] w-full bg-background/80" />

        <div
          className={
            isLoadingBars
              ? 'skeleton-shimmer flex h-4 w-full items-start gap-[1.5px] rounded-sm opacity-50'
              : 'flex h-4 w-full items-start gap-[1.5px]'
          }
        >
          {bars.map((height, idx) => {
            const barPos = (idx + 0.5) / bars.length;
            const isPlayed = !isLoadingBars && barPos <= activeRatio;

            return (
              <span
                key={`btm-${idx}`}
                style={{
                  height: `${Math.round(height * 100)}%`,
                  background: isPlayed ? PLAYED_BOTTOM_GRADIENT : undefined,
                }}
                className={
                  isPlayed
                    ? 'min-w-[1px] flex-1'
                    : 'min-w-[1px] flex-1 bg-muted-foreground/20 transition-[height] duration-300'
                }
              />
            );
          })}
        </div>

        <span className="pointer-events-none absolute top-[26px] left-0 rounded bg-background/95 px-1.5 py-0.5 font-mono text-[11px] leading-none font-medium text-[#62B1FF]">
          {formatDurationMmSs(displayedCurrentSec * 1000)}
        </span>

        <span className="pointer-events-none absolute top-[26px] right-0 rounded bg-background/95 px-1.5 py-0.5 font-mono text-[11px] leading-none font-medium text-muted-foreground">
          {safeDuration > 0 ? formatDurationMmSs(safeDuration * 1000) : '--:--'}
        </span>
      </div>
    </div>
  );
}
