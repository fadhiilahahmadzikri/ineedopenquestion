'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { cn } from '@/shared/lib/utils';

export type HorizontalScrollFadeSurface = 'background' | 'card';

const FADE_SURFACE_CLASSES: Record<
  HorizontalScrollFadeSurface,
  { left: string; right: string }
> = {
  background: {
    left: 'bg-gradient-to-r from-background via-background/90 to-transparent',
    right: 'bg-gradient-to-l from-background via-background/90 to-transparent',
  },
  card: {
    left: 'bg-gradient-to-r from-card via-card/95 to-transparent',
    right: 'bg-gradient-to-l from-card via-card/95 to-transparent',
  },
};

function AnimatedScrollCueButton({
  side,
  ariaLabel,
  onClick,
  prefersReducedMotion,
}: {
  side: 'left' | 'right';
  ariaLabel: string;
  onClick: () => void;
  prefersReducedMotion: boolean | null;
}) {
  const isRight = side === 'right';
  const Icon = isRight ? ChevronRightIcon : ChevronLeftIcon;
  const shiftA = isRight ? [0, 1.5, 0] : [0, -1.5, 0];
  const shiftB = isRight ? [0, 3, 0] : [0, -3, 0];

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      className={cn(
        'absolute top-1/2 z-20 flex size-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg border border-border/75 bg-card/95 text-foreground shadow-[var(--shadow-clerk-card)] transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring',
        isRight ? 'right-0.5' : 'left-0.5',
      )}
    >
      <span className="inline-flex items-center -space-x-2">
        <motion.span
          aria-hidden="true"
          animate={prefersReducedMotion ? undefined : { opacity: [0.3, 1, 0.3], x: shiftA }}
          transition={
            prefersReducedMotion
              ? undefined
              : { duration: 1.4, repeat: Number.POSITIVE_INFINITY, ease: 'easeInOut' }
          }
          className="inline-flex"
        >
          <Icon className="size-3.5" />
        </motion.span>
        <motion.span
          aria-hidden="true"
          animate={prefersReducedMotion ? undefined : { opacity: [0.45, 1, 0.45], x: shiftB }}
          transition={
            prefersReducedMotion
              ? undefined
              : {
                  duration: 1.4,
                  delay: 0.18,
                  repeat: Number.POSITIVE_INFINITY,
                  ease: 'easeInOut',
                }
          }
          className="inline-flex"
        >
          <Icon className="size-3.5" />
        </motion.span>
      </span>
    </button>
  );
}

interface HorizontalScrollStripProps {
  children: ReactNode;
  activeKey?: string;
  scrollStepPx?: number;
  fadeSurface?: HorizontalScrollFadeSurface;
  showLeftCue?: boolean;
  stripSlotName?: string;
  leftCueAriaLabel?: string;
  rightCueAriaLabel?: string;
  stripClassName?: string;
  className?: string;
  dependencies?: readonly unknown[];
}

/**
 * Shared scrollbar-free horizontal overflow strip with edge vignette fades and animated
 * directional chevron cues. Reused across stepper tabs and filter bars to eliminate wrapping.
 */
export function HorizontalScrollStrip({
  children,
  activeKey,
  scrollStepPx = 160,
  fadeSurface = 'background',
  showLeftCue = true,
  stripSlotName = 'horizontal-scroll-strip',
  leftCueAriaLabel = 'Geser ke kiri',
  rightCueAriaLabel = 'Geser ke kanan',
  stripClassName,
  className,
  dependencies = [],
}: HorizontalScrollStripProps) {
  const prefersReducedMotion = useReducedMotion();
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const syncOverflowState = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollWidth - el.clientWidth - el.scrollLeft > 4);
  }, []);

  const depSignature = dependencies.map((d) => String(d)).join('|');

  useEffect(() => {
    const rafId = requestAnimationFrame(syncOverflowState);
    const el = scrollContainerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') {
      return () => cancelAnimationFrame(rafId);
    }
    const observer = new ResizeObserver(() => syncOverflowState());
    observer.observe(el);
    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [depSignature, syncOverflowState]);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const activeItem = el.querySelector<HTMLElement>(
      '[aria-selected="true"], [aria-pressed="true"]',
    );
    if (activeItem && typeof activeItem.scrollIntoView === 'function') {
      activeItem.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
    }
    const rafId = requestAnimationFrame(syncOverflowState);
    return () => cancelAnimationFrame(rafId);
  }, [activeKey, syncOverflowState]);

  const scrollByOffset = (deltaX: number) => {
    const el = scrollContainerRef.current;
    if (!el) return;
    if (typeof el.scrollBy === 'function') {
      el.scrollBy({ left: deltaX, behavior: 'smooth' });
      return;
    }
    el.scrollLeft += deltaX;
    syncOverflowState();
  };

  const fades = FADE_SURFACE_CLASSES[fadeSurface];

  return (
    <div className={cn('relative', className)}>
      <div
        ref={scrollContainerRef}
        onScroll={syncOverflowState}
        data-slot={stripSlotName}
        className={cn(
          'no-scrollbar w-full overflow-x-auto scroll-smooth',
          showLeftCue && canScrollLeft && 'pl-10',
          canScrollRight && 'pr-10',
          stripClassName,
        )}
      >
        {children}
      </div>

      {showLeftCue && canScrollLeft ? (
        <>
          <div
            aria-hidden="true"
            className={cn('pointer-events-none absolute inset-y-0 left-0 z-10 w-14', fades.left)}
          />
          <AnimatedScrollCueButton
            side="left"
            ariaLabel={leftCueAriaLabel}
            onClick={() => scrollByOffset(-scrollStepPx)}
            prefersReducedMotion={prefersReducedMotion}
          />
        </>
      ) : null}

      {canScrollRight ? (
        <>
          <div
            aria-hidden="true"
            className={cn('pointer-events-none absolute inset-y-0 right-0 z-10 w-16', fades.right)}
          />
          <AnimatedScrollCueButton
            side="right"
            ariaLabel={rightCueAriaLabel}
            onClick={() => scrollByOffset(scrollStepPx)}
            prefersReducedMotion={prefersReducedMotion}
          />
        </>
      ) : null}
    </div>
  );
}
