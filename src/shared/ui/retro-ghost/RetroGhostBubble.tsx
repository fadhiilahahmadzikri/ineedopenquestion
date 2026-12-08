'use client';

import { Fragment, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { cn } from 'cn';
import { QUESTION_SRT_CONFIG } from '@/shared/config';
import {
  deriveCueWordsWithTimings,
  splitTextIntoBubblePages,
  splitTimedWordsIntoBubblePages,
} from '@/shared/lib/stt';
import { RETRO_BUBBLE_MASKS, renderBubbleFrame } from './bubble-mask';
import {
  BUBBLE_H,
  BUBBLE_W,
  type RetroBubbleMeta,
  type RetroGhostPositioning,
} from './constants';

interface RetroGhostBubbleProps {
  bubble: RetroBubbleMeta | null;
  bubbleWrapRef: RefObject<HTMLDivElement | null>;
  positioning?: RetroGhostPositioning;
  onBubbleOpen?: () => void;
  onTypeChar?: (charIndex: number) => void;
}

function SubtitleBubbleText({ bubble }: { bubble: RetroBubbleMeta }) {
  const timedWords = useMemo(() => {
    if (bubble.words && bubble.words.length > 0) return bubble.words;
    return deriveCueWordsWithTimings({
      index: 1,
      startSec: bubble.cueStartSec ?? 0,
      endSec: bubble.cueEndSec ?? Math.max((bubble.cueStartSec ?? 0) + 2, 2),
      text: bubble.text,
    });
  }, [bubble.cueEndSec, bubble.cueStartSec, bubble.text, bubble.words]);

  const pages = useMemo(
    () => splitTimedWordsIntoBubblePages(timedWords, QUESTION_SRT_CONFIG.BUBBLE_PAGE_CHARS),
    [timedWords],
  );
  const [fallbackPageIdx, setFallbackPageIdx] = useState(0);
  const hasClock = bubble.currentTimeSec !== undefined;

  useEffect(() => {
    if (hasClock || pages.length <= 1) return undefined;
    const id = window.setInterval(() => {
      setFallbackPageIdx((prev) => (prev + 1) % pages.length);
    }, QUESTION_SRT_CONFIG.BUBBLE_PAGE_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [hasClock, pages.length]);

  if (pages.length === 0) return null;

  let activePageIdx = fallbackPageIdx % pages.length;
  if (hasClock && pages.length > 1) {
    const t = bubble.currentTimeSec!;
    let matchedIdx = 0;
    for (let i = 0; i < pages.length; i++) {
      const firstWord = pages[i]!.words[0];
      if (firstWord && t >= firstWord.startSec - 0.05) {
        matchedIdx = i;
      }
    }
    activePageIdx = matchedIdx;
  }

  const activePage = pages[activePageIdx]!;
  const visibleWords = hasClock
    ? activePage.words.filter((w, idx) => idx === 0 || bubble.currentTimeSec! >= w.startSec - 0.05)
    : activePage.words;

  return (
    <p className="relative z-10 line-clamp-3 px-4 pt-1.5 pb-4 text-center font-sans text-[13px] font-medium leading-[1.32] tracking-tight text-[#1a2038] sm:text-[14px]">
      {visibleWords.map((w, idx) => (
        <Fragment key={`${bubble.id}:${activePageIdx}:${idx}:${w.text}`}>
          {idx > 0 ? ' ' : ''}
          <span className={hasClock ? 'retro-kinetic-word inline-block' : 'inline-block'}>
            {w.text}
          </span>
        </Fragment>
      ))}
    </p>
  );
}

function IdleOrSpoofBubbleText({
  bubble,
  onTypeChar,
}: {
  bubble: RetroBubbleMeta;
  onTypeChar?: (charIndex: number) => void;
}) {
  const isSpoof = bubble.variant === 'spoof';
  const pages = useMemo(
    () => splitTextIntoBubblePages(bubble.text, QUESTION_SRT_CONFIG.BUBBLE_PAGE_CHARS),
    [bubble.text],
  );
  const [pageIndex, setPageIndex] = useState(0);
  const [visibleCount, setVisibleCount] = useState(0);
  const onTypeCharRef = useRef(onTypeChar);

  useEffect(() => {
    onTypeCharRef.current = onTypeChar;
  }, [onTypeChar]);

  useEffect(() => {
    if (pages.length <= 1) return undefined;
    const intervalId = window.setInterval(() => {
      setPageIndex((prev) => (prev + 1) % pages.length);
    }, QUESTION_SRT_CONFIG.BUBBLE_PAGE_INTERVAL_MS);
    return () => window.clearInterval(intervalId);
  }, [pages.length]);

  const currentPage = pages[pageIndex % Math.max(1, pages.length)] ?? bubble.text;

  useEffect(() => {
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
  }, [currentPage]);

  const shownText = currentPage.slice(0, visibleCount);
  const isTyping = visibleCount < currentPage.length;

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

function ActiveRetroGhostBubble({
  bubble,
  tipOriginX,
  isContained,
  onBubbleOpen,
  onTypeChar,
}: {
  bubble: RetroBubbleMeta;
  tipOriginX: number;
  isContained: boolean;
  onBubbleOpen?: () => void;
  onTypeChar?: (charIndex: number) => void;
}) {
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

  const sizeClass = isContained
    ? 'h-[116px] w-[256px]'
    : 'h-[116px] w-[256px] sm:h-[128px] sm:w-[288px]';

  return (
    <div className="retro-bubble-pop" style={{ transformOrigin: `${tipOriginX.toFixed(1)}% 100%` }}>
      <div className={cn('retro-bubble-float relative flex items-center justify-center', sizeClass)}>
        <canvas
          ref={bubbleCanvasRef}
          width={BUBBLE_W}
          height={BUBBLE_H}
          aria-hidden="true"
          className="absolute inset-0 h-full w-full"
          style={{ imageRendering: 'pixelated' }}
        />

        {bubble.variant === 'subtitle' ? (
          <SubtitleBubbleText key={`${bubble.id}:${bubble.text}`} bubble={bubble} />
        ) : (
          <IdleOrSpoofBubbleText
            key={`${bubble.id}:${bubble.text}`}
            bubble={bubble}
            onTypeChar={onTypeChar}
          />
        )}
      </div>
    </div>
  );
}

/**
 * Pixel-dithered speech bubble overlay with clean sans-serif typography,
 * word-synced kinetic entrance, and 3-line bounded pagination.
 */
export function RetroGhostBubble({
  bubble,
  bubbleWrapRef,
  positioning = 'viewport',
  onBubbleOpen,
  onTypeChar,
}: RetroGhostBubbleProps) {
  const isContained = positioning === 'container';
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
      className={cn(
        'pointer-events-none top-0 left-0 z-30 opacity-0 will-change-transform select-none',
        isContained ? 'absolute' : 'fixed',
      )}
      style={{ transformOrigin: `${tipOriginX.toFixed(1)}% 100%` }}
    >
      {bubble ? (
        <ActiveRetroGhostBubble
          key={bubble.variant === 'subtitle' ? 'subtitle-active' : bubble.id}
          bubble={bubble}
          tipOriginX={tipOriginX}
          isContained={isContained}
          onBubbleOpen={onBubbleOpen}
          onTypeChar={onTypeChar}
        />
      ) : null}
    </div>
  );
}
