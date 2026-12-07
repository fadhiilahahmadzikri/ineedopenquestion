'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';
import { RETRO_BUBBLE_MASKS, renderBubbleFrame } from './bubble-mask';
import { BUBBLE_H, BUBBLE_W, type RetroBubbleMeta } from './constants';

interface RetroGhostBubbleProps {
  bubble: RetroBubbleMeta | null;
  bubbleWrapRef: RefObject<HTMLDivElement | null>;
  onBubbleOpen?: () => void;
  onTypeChar?: (charIndex: number) => void;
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
  const [visibleCount, setVisibleCount] = useState(0);
  const bubbleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const onBubbleOpenRef = useRef(onBubbleOpen);
  const onTypeCharRef = useRef(onTypeChar);

  useEffect(() => {
    onBubbleOpenRef.current = onBubbleOpen;
    onTypeCharRef.current = onTypeChar;
  }, [onBubbleOpen, onTypeChar]);

  useEffect(() => {
    onBubbleOpenRef.current?.();

    let index = 0;
    let timerId: number | null = null;

    const tick = () => {
      index += 1;
      setVisibleCount(index);
      const ch = bubble.text[index - 1];
      if (ch && ch !== ' ') {
        onTypeCharRef.current?.(index);
      }
      if (index < bubble.text.length) {
        const delay = ch === '.' || ch === '!' || ch === '?' ? 115 : 40 + (index % 3) * 10;
        timerId = window.setTimeout(tick, delay);
      }
    };

    timerId = window.setTimeout(tick, 95);
    return () => {
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [bubble.text]);

  useEffect(() => {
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
  }, [bubble]);

  const isSpoof = bubble.variant === 'spoof';
  const typedText = bubble.text.slice(0, visibleCount);
  const isTyping = visibleCount < bubble.text.length;

  return (
    <div className="retro-bubble-pop" style={{ transformOrigin: `${tipOriginX.toFixed(1)}% 100%` }}>
      <div className="retro-bubble-float relative flex h-[91px] w-[204px] items-center justify-center sm:h-[100px] sm:w-[224px]">
        <canvas
          ref={bubbleCanvasRef}
          width={BUBBLE_W}
          height={BUBBLE_H}
          aria-hidden="true"
          className="absolute inset-0 h-full w-full"
          style={{ imageRendering: 'pixelated' }}
        />

        <p
          className={`relative z-10 px-5 pt-1 pb-4 text-center font-mono leading-tight tracking-tight ${
            isSpoof
              ? 'text-[12px] font-black text-[#121629] sm:text-[13px]'
              : 'text-[11px] font-bold text-[#1a2038] sm:text-[12px]'
          }`}
        >
          {typedText.split('').map((char, idx) => (
            <span
              key={`${bubble.id}-${idx}`}
              className="retro-kinetic-char inline-block"
              style={{ animationDelay: `${Math.min(idx * 12, 120)}ms` }}
            >
              {char === ' ' ? '\u00A0' : char}
            </span>
          ))}
          {isTyping ? (
            <span
              className="ml-0.5 inline-block h-[11px] w-[6px] animate-pulse bg-[#1a2038] align-middle"
              aria-hidden="true"
            />
          ) : null}
        </p>
      </div>
    </div>
  );
}

/**
 * Persistent pixel-dithered speech bubble overlay with kinetic typewriter reveal.
 * Keeps one stable DOM wrapper so React typing re-renders never override RAF transforms.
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
          key={bubble.id}
          bubble={bubble}
          tipOriginX={tipOriginX}
          onBubbleOpen={onBubbleOpen}
          onTypeChar={onTypeChar}
        />
      ) : null}
    </div>
  );
}
