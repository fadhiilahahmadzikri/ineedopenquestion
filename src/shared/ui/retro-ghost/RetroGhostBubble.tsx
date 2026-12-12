'use client';

import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type RefObject,
} from 'react';
import { cn } from 'cn';
import { QUESTION_SRT_CONFIG } from '@/shared/config';
import {
  deriveCueWordsWithTimings,
  splitTextIntoBubblePages,
  splitTimedWordsIntoBubblePages,
  type TimedSrtWord,
} from '@/shared/lib/stt';
import {
  buildUnifiedBubbleMask,
  renderUnifiedBubblePixelFrame,
  resolveBubbleTextColorHex,
  resolveBubbleTipRatioX,
  resolveUnifiedBubbleGridMetrics,
} from './bubble-mask';
import type { RetroBubbleMeta, RetroGhostPositioning } from './constants';
import { charToMouthViseme, type GhostEmotion, type MouthVisemeKey } from './viseme';

interface RetroGhostBubbleProps {
  bubble: RetroBubbleMeta | null;
  bubbleWrapRef: RefObject<HTMLDivElement | null>;
  tipOffsetRef?: MutableRefObject<number | null>;
  positioning?: RetroGhostPositioning;
  emotion?: GhostEmotion;
  onBubbleOpen?: () => void;
  onTypeChar?: (ch: string, charIndex: number, emotion: GhostEmotion) => void;
  onTypingViseme?: (viseme: MouthVisemeKey, energy: number, isTyping: boolean) => void;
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
  textColorHex,
}: {
  bubble: RetroBubbleMeta;
  timedWords: readonly TimedSrtWord[];
  textColorHex: string;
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
  const startedWords = hasClock
    ? activePage.words.filter((w) => bubble.currentTimeSec! >= w.startSec)
    : activePage.words;
  const visibleWords =
    hasClock &&
    startedWords.length === 0 &&
    bubble.cueStartSec !== undefined &&
    bubble.currentTimeSec! >= bubble.cueStartSec &&
    activePage.words[0]
      ? [activePage.words[0]]
      : startedWords;

  if (visibleWords.length === 0) return null;

  return (
    <p
      className="relative z-10 px-4 py-2.5 text-center font-sans text-[13px] font-medium leading-[1.35] tracking-tight sm:text-[14px]"
      style={{ color: textColorHex }}
    >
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

function IdleBubbleText({
  bubble,
  emotion,
  textColorHex,
  onTypeChar,
  onTypingViseme,
}: {
  bubble: RetroBubbleMeta;
  emotion: GhostEmotion;
  textColorHex: string;
  onTypeChar?: (ch: string, charIndex: number, emotion: GhostEmotion) => void;
  onTypingViseme?: (viseme: MouthVisemeKey, energy: number, isTyping: boolean) => void;
}) {
  const pages = useMemo(
    () => splitTextIntoBubblePages(bubble.text, QUESTION_SRT_CONFIG.BUBBLE_PAGE_CHARS),
    [bubble.text],
  );
  const [pageIndex, setPageIndex] = useState(0);
  const [visibleCount, setVisibleCount] = useState(0);
  const onTypeCharRef = useRef(onTypeChar);
  const onTypingVisemeRef = useRef(onTypingViseme);
  const emotionRef = useRef(emotion);

  useEffect(() => {
    onTypeCharRef.current = onTypeChar;
  }, [onTypeChar]);

  useEffect(() => {
    onTypingVisemeRef.current = onTypingViseme;
  }, [onTypingViseme]);

  useEffect(() => {
    emotionRef.current = emotion;
  }, [emotion]);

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
    let closeMouthTimer: number | null = null;

    const tick = () => {
      index += 1;
      setVisibleCount(index);
      const ch = currentPage[index - 1];
      const viseme = charToMouthViseme(ch);
      const activeEmo = emotionRef.current;

      if (ch && ch !== ' ') {
        onTypeCharRef.current?.(ch, index, activeEmo);
        const energy =
          ch === '!' || ch === '?' ? 1.0 : 'aiueoAIUEO'.includes(ch) ? 0.92 : 0.55;
        onTypingVisemeRef.current?.(viseme, energy, true);
      } else {
        onTypingVisemeRef.current?.('CLOSED', 0.12, true);
      }

      if (index < currentPage.length) {
        const isPause = ch === '.' || ch === '!' || ch === '?' || ch === ',';
        const baseDelay = activeEmo === 'sleepy' ? 68 : 44;
        const delay = isPause ? baseDelay + 85 : baseDelay + (index % 3) * 10;
        timerId = window.setTimeout(tick, delay);
      } else {
        closeMouthTimer = window.setTimeout(() => {
          onTypingVisemeRef.current?.('CLOSED', 0, false);
        }, 160);
      }
    };

    timerId = window.setTimeout(tick, 90);
    return () => {
      if (timerId !== null) window.clearTimeout(timerId);
      if (closeMouthTimer !== null) window.clearTimeout(closeMouthTimer);
      onTypingVisemeRef.current?.('CLOSED', 0, false);
    };
  }, [currentPage]);

  const shownText = currentPage.slice(0, visibleCount);
  const isTyping = visibleCount < currentPage.length;
  const wordTokens = shownText.split(' ');

  return (
    <p
      className="relative z-10 px-4 py-2.5 text-center font-sans text-[13px] font-medium leading-[1.35] tracking-tight sm:text-[14px]"
      style={{ color: textColorHex }}
    >
      {wordTokens.map((word, wordIdx) => (
        <Fragment key={`${bubble.id}:${pageIndex}:w:${wordIdx}`}>
          {wordIdx > 0 ? ' ' : ''}
          <span className="inline-block whitespace-nowrap">{word}</span>
        </Fragment>
      ))}
      {isTyping ? (
        <span
          className="ml-0.5 inline-block h-[12px] w-[2px] animate-pulse align-middle"
          style={{ backgroundColor: textColorHex }}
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
  tipOffsetRef,
  isContained,
  emotion,
  onBubbleOpen,
  onTypeChar,
  onTypingViseme,
}: {
  bubble: RetroBubbleMeta;
  subtitleWords?: readonly TimedSrtWord[];
  tipOriginX: number;
  tipOffsetRef?: MutableRefObject<number | null>;
  isContained: boolean;
  emotion: GhostEmotion;
  onBubbleOpen?: () => void;
  onTypeChar?: (ch: string, charIndex: number, emotion: GhostEmotion) => void;
  onTypingViseme?: (viseme: MouthVisemeKey, energy: number, isTyping: boolean) => void;
}) {
  const bubbleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const measureRef = useRef<HTMLDivElement | null>(null);
  const [boxSize, setBoxSize] = useState<{ width: number; height: number }>({
    width: 156,
    height: 42,
  });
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
          prev.width === w && prev.height === h ? prev : { width: w, height: h },
        );
      }
    };

    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const resolvedEmotion = bubble.emotion ?? emotion;
  const bubbleTheme = useMemo(
    () => ({
      emotion: resolvedEmotion,
      auraColor: bubble.auraColor,
      angryBubbleColor: bubble.angryBubbleColor,
      angryBubbleTextColor: bubble.angryBubbleTextColor,
      darkVoidColor: bubble.darkVoidColor,
    }),
    [
      bubble.angryBubbleColor,
      bubble.angryBubbleTextColor,
      bubble.auraColor,
      bubble.darkVoidColor,
      resolvedEmotion,
    ],
  );
  const textColorHex = useMemo(
    () => resolveBubbleTextColorHex(bubble.variant, bubbleTheme),
    [bubble.variant, bubbleTheme],
  );

  useEffect(() => {
    const canvas = bubbleCanvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return undefined;

    let lastGridKey = '';
    let cachedMask = buildUnifiedBubbleMask(
      resolveUnifiedBubbleGridMetrics({
        width: boxSize.width,
        height: boxSize.height,
        tailSide: bubble.tailSide,
        tipOffsetPx: tipOffsetRef?.current ?? undefined,
      }),
    );
    let imageData = ctx.createImageData(
      cachedMask.metrics.gridWidth,
      cachedMask.metrics.gridHeight,
    );
    const startMs = performance.now();

    const drawDitherFrame = (nowMs: number) => {
      const tipPx = tipOffsetRef?.current ?? undefined;
      const metrics = resolveUnifiedBubbleGridMetrics({
        width: boxSize.width,
        height: boxSize.height,
        tailSide: bubble.tailSide,
        tipOffsetPx: tipPx,
      });
      const gridKey = `${metrics.gridWidth}x${metrics.gridHeight}:${metrics.tipGridX}`;
      if (gridKey !== lastGridKey) {
        lastGridKey = gridKey;
        cachedMask = buildUnifiedBubbleMask(metrics);
        canvas.width = metrics.gridWidth;
        canvas.height = metrics.gridHeight;
        canvas.style.width = `${metrics.cssWidth}px`;
        canvas.style.height = `${metrics.cssHeight}px`;
        imageData = ctx.createImageData(metrics.gridWidth, metrics.gridHeight);
      }
      renderUnifiedBubblePixelFrame(
        imageData.data,
        cachedMask,
        (nowMs - startMs) / 1000,
        bubble.variant,
        bubbleTheme,
      );
      ctx.putImageData(imageData, 0, 0);
    };

    drawDitherFrame(startMs);
    const intervalId = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      drawDitherFrame(performance.now());
    }, 75);

    return () => window.clearInterval(intervalId);
  }, [boxSize.height, boxSize.width, bubble.tailSide, bubble.variant, bubbleTheme, tipOffsetRef]);

  const initialMetrics = useMemo(
    () =>
      resolveUnifiedBubbleGridMetrics({
        width: boxSize.width,
        height: boxSize.height,
        tailSide: bubble.tailSide,
      }),
    [boxSize.height, boxSize.width, bubble.tailSide],
  );

  // Fluid HUG sizing: keep short prompts compact while expanding cleanly up to 96% width.
  const widthCapClass = isContained ? 'max-w-[96%]' : 'max-w-[96vw]';

  return (
    <div className="retro-bubble-pop" style={{ transformOrigin: `${tipOriginX.toFixed(1)}% 100%` }}>
      <div className="relative flex flex-col items-start pb-3">
        <canvas
          ref={bubbleCanvasRef}
          data-slot="retro-bubble-contour"
          data-dither="bayer-2x2"
          width={initialMetrics.gridWidth}
          height={initialMetrics.gridHeight}
          aria-hidden="true"
          className="pointer-events-none absolute -top-[2px] -left-[4px] z-0"
          style={{
            imageRendering: 'pixelated',
            width: `${initialMetrics.cssWidth}px`,
            height: `${initialMetrics.cssHeight}px`,
          }}
        />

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
                textColorHex={textColorHex}
              />
            ) : (
              <IdleBubbleText
                key={`${bubble.id}:${bubble.text}`}
                bubble={bubble}
                emotion={resolvedEmotion}
                textColorHex={textColorHex}
                onTypeChar={onTypeChar}
                onTypingViseme={onTypingViseme}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Seam-free Bayer 2x2 pixel-dithered speech bubble overlay with content-hugging width,
 * crown-locked pointer tail, and word/character synced typing playback.
 */
export function RetroGhostBubble({
  bubble,
  bubbleWrapRef,
  tipOffsetRef,
  positioning = 'viewport',
  emotion = 'happy',
  onBubbleOpen,
  onTypeChar,
  onTypingViseme,
}: RetroGhostBubbleProps) {
  const isContained = positioning === 'container';
  const tipOriginX = bubble ? resolveBubbleTipRatioX(bubble.tailSide) * 100 : 50;

  const resolvedSubtitleWords = useMemo(
    () => (bubble && bubble.variant === 'subtitle' ? resolveSubtitleTimedWords(bubble) : null),
    [bubble],
  );

  const canDisplayBubble = useMemo(() => {
    if (!bubble) return false;
    if (bubble.variant === 'subtitle' && bubble.currentTimeSec !== undefined) {
      if (bubble.currentTimeSec <= 0) return false;
      const firstWordStart = resolvedSubtitleWords?.[0]?.startSec;
      const thresholdSec =
        bubble.cueStartSec !== undefined && firstWordStart !== undefined
          ? Math.min(bubble.cueStartSec, firstWordStart)
          : firstWordStart ?? bubble.cueStartSec;
      if (thresholdSec === undefined || bubble.currentTimeSec < thresholdSec) return false;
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
          tipOffsetRef={tipOffsetRef}
          isContained={isContained}
          emotion={emotion}
          onBubbleOpen={onBubbleOpen}
          onTypeChar={onTypeChar}
          onTypingViseme={onTypingViseme}
        />
      ) : null}
    </div>
  );
}
