'use client';

import { Fragment, useEffect, useId, useMemo, useRef, useState, type RefObject } from 'react';
import { cn } from 'cn';
import { QUESTION_SRT_CONFIG } from '@/shared/config';
import {
  deriveCueWordsWithTimings,
  splitTextIntoBubblePages,
  splitTimedWordsIntoBubblePages,
  type TimedSrtWord,
} from '@/shared/lib/stt';
import {
  buildUnifiedBubbleSvgPath,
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

function resolveSubtitleTimedWords(bubble: RetroBubbleMeta): readonly TimedSrtWord[] {
  if (bubble.words && bubble.words.length > 0) return bubble.words;
  return deriveCueWordsWithTimings({
    index: 1,
    startSec: bubble.cueStartSec ?? 0,
    endSec: bubble.cueEndSec ?? Math.max((bubble.cueStartSec ?? 0) + 2, 2),
    text: bubble.text,
  });
}

function SubtitleBubbleText({
  bubble,
  timedWords,
}: {
  bubble: RetroBubbleMeta;
  timedWords: readonly TimedSrtWord[];
}) {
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
      if (firstWord && t >= firstWord.startSec) {
        matchedIdx = i;
      }
    }
    activePageIdx = matchedIdx;
  }

  const activePage = pages[activePageIdx]!;
  const visibleWords = hasClock
    ? activePage.words.filter((w) => bubble.currentTimeSec! >= w.startSec)
    : activePage.words;

  if (visibleWords.length === 0) return null;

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
  subtitleWords,
  tipOriginX,
  isContained,
  onBubbleOpen,
  onTypeChar,
}: {
  bubble: RetroBubbleMeta;
  subtitleWords?: readonly TimedSrtWord[];
  tipOriginX: number;
  isContained: boolean;
  onBubbleOpen?: () => void;
  onTypeChar?: (charIndex: number) => void;
}) {
  const gradientId = useId();
  const measureRef = useRef<HTMLDivElement | null>(null);
  const [boxSize, setBoxSize] = useState<{ width: number; height: number } | null>(null);
  const onBubbleOpenRef = useRef(onBubbleOpen);

  useEffect(() => {
    onBubbleOpenRef.current = onBubbleOpen;
  }, [onBubbleOpen]);

  useEffect(() => {
    onBubbleOpenRef.current?.();
  }, []);

  useEffect(() => {
    const el = measureRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;

    const update = () => {
      const w = Math.ceil(el.offsetWidth);
      const h = Math.ceil(el.offsetHeight);
      if (w > 0 && h > 0) {
        setBoxSize((prev) =>
          prev && prev.width === w && prev.height === h ? prev : { width: w, height: h },
        );
      }
    };

    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const contour = useMemo(
    () =>
      buildUnifiedBubbleSvgPath({
        width: boxSize?.width ?? 156,
        height: boxSize?.height ?? 42,
        tailSide: bubble.tailSide,
      }),
    [boxSize?.height, boxSize?.width, bubble.tailSide],
  );

  // Fluid HUG sizing: keep short prompts compact while expanding up to 96% width (2% side margin)
  // without locking measureRef to word-1 dimensions during kinetic playback.
  const widthCapClass = isContained ? 'max-w-[96%]' : 'max-w-[96vw]';
  const fillStops =
    bubble.variant === 'spoof'
      ? { top: '#FFFDF7', mid: '#FFF3DA', bot: '#FFE0AE' }
      : { top: '#FFFFFF', mid: '#EEF2FF', bot: '#CFD9FD' };

  return (
    <div className="retro-bubble-pop" style={{ transformOrigin: `${tipOriginX.toFixed(1)}% 100%` }}>
      <div className="relative flex flex-col items-start pb-3">
        <svg
          data-slot="retro-bubble-contour"
          aria-hidden="true"
          viewBox={contour.viewBox}
          className="pointer-events-none absolute -top-[2px] -left-[2px] z-0 overflow-visible"
          style={{ width: `${contour.svgWidth}px`, height: `${contour.svgHeight}px` }}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={fillStops.top} />
              <stop offset="56%" stopColor={fillStops.mid} />
              <stop offset="100%" stopColor={fillStops.bot} />
            </linearGradient>
          </defs>
          <path d={contour.shadowPathD} fill="rgba(9, 12, 24, 0.36)" />
          <path
            data-slot="retro-bubble-path"
            d={contour.pathD}
            fill={`url(#${gradientId})`}
            stroke="#0C0F1C"
            strokeWidth={1.75}
            strokeLinejoin="round"
          />
        </svg>

        <div className="relative flex items-center justify-center">
          <div
            ref={measureRef}
            className={cn('relative z-10 w-fit min-w-[72px]', widthCapClass)}
          >
            {bubble.variant === 'subtitle' ? (
              <SubtitleBubbleText
                key={`${bubble.id}:${bubble.text}`}
                bubble={bubble}
                timedWords={subtitleWords ?? resolveSubtitleTimedWords(bubble)}
              />
            ) : (
              <IdleOrSpoofBubbleText
                key={`${bubble.id}:${bubble.text}`}
                bubble={bubble}
                onTypeChar={onTypeChar}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Unified SVG contour speech bubble overlay with content-hugging width,
 * integrated slanted pointer tail, and word-synced entrance once audio starts.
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

  const resolvedSubtitleWords = useMemo(
    () => (bubble && bubble.variant === 'subtitle' ? resolveSubtitleTimedWords(bubble) : null),
    [bubble],
  );

  const canDisplayBubble = useMemo(() => {
    if (!bubble) return false;
    if (bubble.variant === 'subtitle' && bubble.currentTimeSec !== undefined) {
      if (bubble.currentTimeSec <= 0) return false;
      const firstStart = resolvedSubtitleWords?.[0]?.startSec;
      if (firstStart === undefined || bubble.currentTimeSec < firstStart) return false;
    }
    return true;
  }, [bubble, resolvedSubtitleWords]);

  return (
    <div
      ref={bubbleWrapRef}
      aria-live="polite"
      aria-hidden={canDisplayBubble ? undefined : true}
      className={cn(
        'pointer-events-none top-0 left-0 z-30 w-fit opacity-0 will-change-transform select-none',
        isContained ? 'absolute' : 'fixed',
      )}
      style={{ transformOrigin: `${tipOriginX.toFixed(1)}% 100%` }}
    >
      {canDisplayBubble && bubble ? (
        <ActiveRetroGhostBubble
          key={bubble.variant === 'subtitle' ? 'subtitle-active' : bubble.id}
          bubble={bubble}
          subtitleWords={resolvedSubtitleWords ?? undefined}
          tipOriginX={tipOriginX}
          isContained={isContained}
          onBubbleOpen={onBubbleOpen}
          onTypeChar={onTypeChar}
        />
      ) : null}
    </div>
  );
}
