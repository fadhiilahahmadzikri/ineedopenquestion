'use client';

import { useEffect, useRef, useState } from 'react';
import type { FlowchartNodePositions } from '@/entities/interview';
import { FLOWCHART_SIMULATION_CONFIG } from '@/shared/config';

export type FlowchartPositionTransitionMode =
  | 'instant'
  | 'undo-redo'
  | 'rearrange-stagger'
  | 'preview';

function prefersReducedMotionNow(): boolean {
  try {
    return (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  } catch {
    return false;
  }
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

/**
 * Interpolates node positions across programmatic rearranges (rank-staggered marching soldiers)
 * and Undo/Redo/Preview jumps so React Flow SVG edges move continuously with their cards.
 */
export function useFlowchartPositionTween(params: {
  targetPositions: FlowchartNodePositions;
  rankById: ReadonlyMap<string, number>;
  transitionMode: FlowchartPositionTransitionMode;
  isManualDragging: boolean;
}): FlowchartNodePositions {
  const { targetPositions, rankById, transitionMode, isManualDragging } = params;
  const [tweenState, setTweenState] = useState<{
    forTarget: FlowchartNodePositions;
    positions: FlowchartNodePositions;
  } | null>(null);
  const renderedRef = useRef<FlowchartNodePositions>(targetPositions);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    if (
      isManualDragging ||
      transitionMode === 'instant' ||
      prefersReducedMotionNow() ||
      typeof window === 'undefined' ||
      typeof window.requestAnimationFrame !== 'function'
    ) {
      renderedRef.current = targetPositions;
      return;
    }

    const fromSnapshot = renderedRef.current;
    const keys = Object.keys(targetPositions);
    const anyMoved = keys.some((id) => {
      const next = targetPositions[id];
      const prev = fromSnapshot[id];
      if (!next || !prev) return false;
      return Math.hypot(next.x - prev.x, next.y - prev.y) > 1.5;
    });

    if (!anyMoved) {
      renderedRef.current = targetPositions;
      return;
    }

    const baseDuration =
      transitionMode === 'rearrange-stagger'
        ? FLOWCHART_SIMULATION_CONFIG.REARRANGE_DURATION_MS
        : FLOWCHART_SIMULATION_CONFIG.UNDO_MOVE_DURATION_MS;
    const staggerStep =
      transitionMode === 'rearrange-stagger' ? FLOWCHART_SIMULATION_CONFIG.REARRANGE_STAGGER_MS : 0;

    let maxEndTime: number = baseDuration;
    const nodeTimings = new Map<string, { delay: number; from: { x: number; y: number } }>();
    keys.forEach((id, idx) => {
      const rank = rankById.get(id) ?? idx;
      const delay = staggerStep > 0 ? Math.min(rank * staggerStep, 260) : 0;
      const from = fromSnapshot[id] ?? targetPositions[id]!;
      nodeTimings.set(id, { delay, from });
      maxEndTime = Math.max(maxEndTime, delay + baseDuration);
    });

    let startTs: number | null = null;

    const tick = (now: number) => {
      if (startTs === null) startTs = now;
      const elapsed = now - startTs;
      const framePositions: FlowchartNodePositions = {};

      for (const id of keys) {
        const dest = targetPositions[id]!;
        const timing = nodeTimings.get(id);
        if (!timing) {
          framePositions[id] = dest;
          continue;
        }
        const localElapsed = Math.max(0, elapsed - timing.delay);
        const progress = Math.min(1, localElapsed / baseDuration);
        const eased = easeOutCubic(progress);
        framePositions[id] = {
          x: timing.from.x + (dest.x - timing.from.x) * eased,
          y: timing.from.y + (dest.y - timing.from.y) * eased,
        };
      }

      renderedRef.current = framePositions;

      if (elapsed < maxEndTime) {
        setTweenState({ forTarget: targetPositions, positions: framePositions });
        rafRef.current = window.requestAnimationFrame(tick);
      } else {
        renderedRef.current = targetPositions;
        setTweenState(null);
        rafRef.current = null;
      }
    };

    rafRef.current = window.requestAnimationFrame(tick);

    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [isManualDragging, rankById, targetPositions, transitionMode]);

  if (
    tweenState &&
    tweenState.forTarget === targetPositions &&
    !isManualDragging &&
    transitionMode !== 'instant'
  ) {
    return tweenState.positions;
  }

  return targetPositions;
}
