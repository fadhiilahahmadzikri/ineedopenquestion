'use client';

import { forwardRef, type ReactNode } from 'react';
import type { IntentTransitionPalette } from '@/shared/config';
import { cn } from '@/shared/lib/utils';

interface IntentTransitionRootAtomProps {
  mode: 'fixed' | 'contained';
  active: boolean;
  className?: string;
  children: ReactNode;
}

/**
 * Overlay container separating pointer blocking while active from zero-overhead
 * pass-through when idle.
 */
export const IntentTransitionRootAtom = forwardRef<HTMLDivElement, IntentTransitionRootAtomProps>(
  function IntentTransitionRootAtom({ mode, active, className, children }, ref) {
    return (
      <div
        ref={ref}
        data-slot="intent-transition-curtain"
        data-active={active ? 'true' : 'false'}
        aria-hidden="true"
        className={cn(
          mode === 'contained' ? 'absolute inset-0 z-40' : 'fixed inset-0 z-50',
          active ? 'pointer-events-auto' : 'pointer-events-none',
          'overflow-hidden select-none',
          className,
        )}
      >
        {children}
      </div>
    );
  },
);

interface TransitionBackdropFallbackAtomProps {
  durationMs: number;
  palette: IntentTransitionPalette;
}

/**
 * Pure CSS blue radial curtain fallback controlled via `data-stage` (`idle` | `covering` | `revealing`)
 * when WebGL is unavailable, context-lost, or reduced motion is preferred.
 */
export const TransitionBackdropFallbackAtom = forwardRef<
  HTMLDivElement,
  TransitionBackdropFallbackAtomProps
>(function TransitionBackdropFallbackAtom({ durationMs, palette }, ref) {
  const fadeHalfMs = Math.max(120, Math.round(durationMs * 0.42));

  return (
    <div
      ref={ref}
      data-slot="intent-transition-fallback"
      data-stage="idle"
      className="pointer-events-none absolute inset-0 hidden opacity-0 data-[stage=covering]:opacity-100 data-[stage=revealing]:opacity-0"
      style={{
        transition: `opacity ${fadeHalfMs}ms cubic-bezier(0.22, 1, 0.36, 1)`,
        background: `radial-gradient(circle at 50% 38%, ${palette.fallbackGlowHex}40 0%, ${palette.fallbackMidHex}F2 46%, ${palette.fallbackDeepHex}FA 100%)`,
      }}
    />
  );
});
