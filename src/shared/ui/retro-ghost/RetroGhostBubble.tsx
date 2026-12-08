'use client';

import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { QUESTION_SRT_CONFIG } from '@/shared/config';
import { splitTextIntoBubblePages } from '@/shared/lib/stt';
import { RETRO_BUBBLE_MASKS, renderBubbleFrame } from './bubble-mask';
import { BUBBLE_H, BUBBLE_W, type BubbleVariant, type RetroBubbleMeta } from './constants';

interface RetroGhostBubbleProps {
  bubble: RetroBubbleMeta | null;
  bubbleWrapRef: RefObject<HTMLDivElement | null>;
  onBubbleOpen?: () => void;
  onTypeChar?: (charIndex: number) => void;
}

interface BubbleTextContentProps {
  text: string;
  variant: BubbleVariant;
  onTypeChar?: (charIndex: number) => void;
}

function BubbleTextContent({ text, variant, onTypeChar }: BubbleTextContentProps) {
  const isSubtitle = variant === 'subtitle';
  const isSpoof = variant === 'spoof';
  const pages = useMemo(
    () => splitTextIntoBubblePages(text, QUESTION_SRT_CONFIG.BUBBLE_PAGE_CHARS),
    [text],
  );
  const [pageIndex, setPageIndex] = useState(0);
  const [visibleCount, setVisibleCount] = useState(0);
  const onTypeCharRef = useRef(onTypeChar);

  useEffect(() => {
    onTypeCharRef.current = onTypeChar;
  }, [onTypeChar]);

  useEffect(() => {
    if (pages.length <= 1) return;
    const intervalId = window.setInterval(() => {
      setPageIndex((prev) => (prev + 1) % pages.length);
    }, QUESTION_SRT_CONFIG.BUBBLE_PAGE_INTERVAL_MS);
    return () => window.clearInterval(intervalId);
  }, [pages.length]);

  const currentPage = pages[pageIndex % Math.max(1, pages.length)] ?? text;

  useEffect(() => {
    if (isSubtitle) return;
    let index = 0;
    let timerId: number | null = null;

    const tick = () => {
      index += 1;
      setVisibleCount(index);
      const ch = currentPage[index - 1];
      if (ch && ch !== ' ') {
        onTypeCharRef.current?.(index);
      }
      if (index < currentPage.length) {
        const delay = ch === '.' || ch === '!' || ch === '?' ? 115 : 40 + (index % 3) * 10;
        timerId = window.setTimeout(tick, delay);
      }
    };

    timerId = window.setTimeout(tick, 95);
    return () => {
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [currentPage, isSubtitle]);

  const shownText = isSubtitle ? currentPage : currentPage.slice(0, visibleCount);
  const isTyping = !isSubtitle && visibleCount < currentPage.length;

  return (
    <p
      className={
        isSpoof
          ? 'relative z-10 line-clamp-3 px-4 pt-1.5 pb-4 text-center font-sans text-[13px] font-semibold leading-[1.32] tracking-tight text-[#121629] sm:text-[14px]'
          : 'relative z-10 line-clamp-3 px-4 pt-1.5 pb-4 text-center font-sans text-[13px] font-medium leading-[1.32] tracking-tight text-[#1a2038] sm:text-[14px]'
      }
    >
      {shownText}
      {isTyping ? (
        <span
          className="ml-0.5 inline-block h-[12px] w-[2px] animate-pulse bg-[#1a2038] align-middle"
          aria-hidden="true"
        />
      ) : null}
    </p>
  );
}

interface ActiveBubbleBodyProps {
  bubble: RetroBubbleMeta;
  tipOriginX: number;
  onBubbleOpen?: () => void;
  onTypeChar?: (charIndex: number) => void;
}

function ActiveRetroGhostBubble({
  bubble,
  tipOriginX,
  onBubbleOpen,
  onTypeChar,
}: ActiveBubbleBodyProps) {
  const bubbleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const onBubbleOpenRef = useRef(onBubbleOpen);

  useEffect(() => {
    onBubbleOpenRef.current = onBubbleOpen;
  }, [onBubbleOpen]);

  useEffect(() => {
    onBubbleOpenRef.current?.();

    const canvas = bubbleCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const tailSide = bubble.tailSide === 'right' ? 'right' : 'left';
    const imageData = ctx.createImageData(BUBBLE_W, BUBBLE_H);
    const isSpoof = bubble.variant === 'spoof';

    let rafId: number | null = null;
    const startMs = performance.now();

    const drawBubbleFrame = (now: number) => {
      rafId = requestAnimationFrame(drawBubbleFrame);
      renderBubbleFrame(imageData.data, tailSide, (now - startMs) / 1000, isSpoof);
      ctx.putImageData(imageData, 0, 0);
    };

    rafId = requestAnimationFrame(drawBubbleFrame);
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [bubble.tailSide, bubble.variant]);

  return (
    <div className="retro-bubble-pop" style={{ transformOrigin: `${tipOriginX.toFixed(1)}% 100%` }}>
      <div className="retro-bubble-float relative flex h-[116px] w-[256px] items-center justify-center sm:h-[128px] sm:w-[288px]">
        <canvas
          ref={bubbleCanvasRef}
          width={BUBBLE_W}
          height={BUBBLE_H}
          aria-hidden="true"
          className="absolute inset-0 h-full w-full"
          style={{ imageRendering: 'pixelated' }}
        />

        <BubbleTextContent
          key={`${bubble.id}:${bubble.text}`}
          text={bubble.text}
          variant={bubble.variant}
          onTypeChar={onTypeChar}
        />
      </div>
    </div>
  );
}

/**
 * Pixel-dithered speech bubble overlay with clean sans-serif typography and 3-line auto-looping pagination.
 * Keeps one stable DOM wrapper so text updates never override RAF transforms.
 */
export function RetroGhostBubble({
  bubble,
  bubbleWrapRef,
  onBubbleOpen,
  onTypeChar,
}: RetroGhostBubbleProps) {
  const tipOriginX = bubble
    ? bubble.tailSide === 'right'
      ? RETRO_BUBBLE_MASKS.tipRightRatioX * 100
      : RETRO_BUBBLE_MASKS.tipLeftRatioX * 100
    : 50;

  return (
    <div
      ref={bubbleWrapRef}
      aria-live="polite"
      aria-hidden={bubble ? undefined : true}
      className="pointer-events-none fixed top-0 left-0 z-30 opacity-0 will-change-transform select-none"
      style={{ transformOrigin: `${tipOriginX.toFixed(1)}% 100%` }}
    >
      {bubble ? (
        <ActiveRetroGhostBubble
          key={bubble.variant === 'subtitle' ? 'subtitle-active' : bubble.id}
          bubble={bubble}
          tipOriginX={tipOriginX}
          onBubbleOpen={onBubbleOpen}
          onTypeChar={onTypeChar}
        />
      ) : null}
    </div>
  );
}
