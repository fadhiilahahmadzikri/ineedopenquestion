'use client';

import { Fragment, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { cn } from 'cn';
import { QUESTION_SRT_CONFIG } from '@/shared/config';
import {
  deriveCueWordsWithTimings,
  splitTextIntoBubblePages,
  splitTimedWordsIntoBubblePages,
} from '@/shared/lib/stt';
import {
  RETRO_TAIL_MASKS,
  TAIL_H,
  TAIL_W,
  renderBubbleBodyFrame,
  renderBubbleTailFrame,
  resolveBubbleTipRatioX,
} from './bubble-mask';
import type { RetroBubbleMeta, RetroGhostPositioning } from './constants';

interface RetroGhostBubbleProps {
  bubble: RetroBubbleMeta | null;
  bubbleWrapRef: RefObject<HTMLDivElement | null>;
  positioning?: RetroGhostPositioning;
  onBubbleOpen?: () => void;
  onTypeChar?: (charIndex: number) => void;
}

const PIXEL_UNIT_CSS = 2.25;
const TAIL_CSS_W = Math.round(TAIL_W * PIXEL_UNIT_CSS);
const TAIL_CSS_H = Math.round(TAIL_H * PIXEL_UNIT_CSS);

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
    <p className="relative z-10 px-4 py-2.5 text-center font-sans text-[13px] font-medium leading-[1.35] tracking-tight text-[#1a2038] sm:text-[14px]">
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
          ? 'relative z-10 px-4 py-2.5 text-center font-sans text-[13px] font-semibold leading-[1.35] tracking-tight text-[#121629] sm:text-[14px]'
          : 'relative z-10 px-4 py-2.5 text-center font-sans text-[13px] font-medium leading-[1.35] tracking-tight text-[#1a2038] sm:text-[14px]'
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
  const bodyCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const tailCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const measureRef = useRef<HTMLDivElement | null>(null);
  const [boxSize, setBoxSize] = useState<{ width: number; height: number } | null>(null);
  const onBubbleOpenRef = useRef(onBubbleOpen);

  useEffect(() => {
    onBubbleOpenRef.current = onBubbleOpen;
  }, [onBubbleOpen]);

  useEffect(() => {
    const el = measureRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;

    const update = () => {
      const w = Math.ceil(el.offsetWidth);
      const h = Math.ceil(el.offsetHeight);
      if (w > 0 && h > 0) {
        setBoxSize((prev) => (prev && prev.width === w && prev.height === h ? prev : { width: w, height: h }));
      }
    };

    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const gridW = boxSize ? Math.max(36, Math.round(boxSize.width / PIXEL_UNIT_CSS)) : 96;
  const gridH = boxSize ? Math.max(18, Math.round(boxSize.height / PIXEL_UNIT_CSS)) : 28;

  useEffect(() => {
    onBubbleOpenRef.current?.();

    const bodyCanvas = bodyCanvasRef.current;
    const tailCanvas = tailCanvasRef.current;
    if (!bodyCanvas || !tailCanvas) return;

    const bodyCtx = bodyCanvas.getContext('2d', { alpha: true });
    const tailCtx = tailCanvas.getContext('2d', { alpha: true });
    if (!bodyCtx || !tailCtx) return;

    bodyCanvas.width = gridW;
    bodyCanvas.height = gridH;
    const bodyImg = bodyCtx.createImageData(gridW, gridH);
    const tailImg = tailCtx.createImageData(TAIL_W, TAIL_H);
    const isSpoof = bubble.variant === 'spoof';
    const tailSide = bubble.tailSide;

    let rafId: number | null = null;
    const startMs = performance.now();

    const draw = (now: number) => {
      rafId = requestAnimationFrame(draw);
      const t = (now - startMs) / 1000;
      renderBubbleBodyFrame(bodyImg.data, gridW, gridH, t, isSpoof);
      bodyCtx.putImageData(bodyImg, 0, 0);
      renderBubbleTailFrame(tailImg.data, tailSide, t, isSpoof);
      tailCtx.putImageData(tailImg, 0, 0);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [bubble.tailSide, bubble.variant, gridH, gridW]);

  const tailMask =
    bubble.tailSide === 'right' ? RETRO_TAIL_MASKS.right : RETRO_TAIL_MASKS.left;
  const tipOffsetInTailPx = ((tailMask.tipX + 0.5) / TAIL_W) * TAIL_CSS_W;
  const widthCapClass = isContained
    ? 'max-w-[300px]'
    : 'max-w-[min(320px,calc(100vw-32px))]';

  return (
    <div className="retro-bubble-pop" style={{ transformOrigin: `${tipOriginX.toFixed(1)}% 100%` }}>
      <div className="retro-bubble-float relative flex flex-col items-start">
        <div
          className="relative flex items-center justify-center transition-[width,height] duration-200 ease-out"
          style={boxSize ? { width: `${boxSize.width}px`, height: `${boxSize.height}px` } : undefined}
        >
          <canvas
            ref={bodyCanvasRef}
            width={gridW}
            height={gridH}
            aria-hidden="true"
            className="absolute inset-0 h-full w-full"
            style={{ imageRendering: 'pixelated' }}
          />
          <div
            ref={measureRef}
            className={cn('relative z-10 w-fit min-w-[96px]', widthCapClass)}
          >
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

        <div
          className="relative z-20 -mt-[4px]"
          style={{
            width: `${TAIL_CSS_W}px`,
            height: `${TAIL_CSS_H}px`,
            marginLeft: `calc(${tipOriginX.toFixed(1)}% - ${tipOffsetInTailPx.toFixed(1)}px)`,
          }}
        >
          <canvas
            ref={tailCanvasRef}
            width={TAIL_W}
            height={TAIL_H}
            aria-hidden="true"
            className="h-full w-full"
            style={{ imageRendering: 'pixelated' }}
          />
        </div>
      </div>
    </div>
  );
}

/**
 * Pixel-dithered speech bubble overlay with content-hugging width,
 * playful asymmetric slanted pointer, and word-synced kinetic entrance.
 */
export function RetroGhostBubble({
  bubble,
  bubbleWrapRef,
  positioning = 'viewport',
  onBubbleOpen,
  onTypeChar,
}: RetroGhostBubbleProps) {
  const isContained = positioning === 'container';
  const tipOriginX = bubble ? resolveBubbleTipRatioX(bubble.tailSide) * 100 : 44;

  return (
    <div
      ref={bubbleWrapRef}
      aria-live="polite"
      aria-hidden={bubble ? undefined : true}
      className={cn(
        'pointer-events-none top-0 left-0 z-30 w-fit opacity-0 will-change-transform select-none',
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
