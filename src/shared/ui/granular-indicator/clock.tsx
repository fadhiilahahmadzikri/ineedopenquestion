'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  type ReactNode,
} from 'react';
import { useReducedMotion } from 'motion/react';
import type { MatrixShape } from './types';

export type GranularClockSubscriber = (tSec: number, dtSec: number, isReset: boolean) => void;

interface GranularClockContextValue {
  subscribe: (cb: GranularClockSubscriber) => () => void;
  getTime: () => number;
  isPlaying: boolean;
  speed: number;
  matrixShape?: MatrixShape;
}

const GranularClockContext = createContext<GranularClockContextValue | null>(null);

interface GranularClockProviderProps {
  children: ReactNode;
  isPlaying?: boolean;
  speed?: number;
  matrixShape?: MatrixShape;
  resetToken?: number;
}

/**
 * Shared 60fps requestAnimationFrame clock context allowing multiple GranularProcessingIndicator
 * instances to stay phase-locked without extra RAF loops.
 */
export function GranularClockProvider({
  children,
  isPlaying = true,
  speed = 1,
  matrixShape,
  resetToken = 0,
}: GranularClockProviderProps) {
  const subscribersRef = useRef<Set<GranularClockSubscriber>>(new Set());
  const simTimeRef = useRef(0);
  const isPlayingRef = useRef(isPlaying);
  const speedRef = useRef(speed);
  const rafRef = useRef<number | null>(null);
  const lastNowRef = useRef<number | null>(null);
  const prefersReducedMotion = useReducedMotion();

  useLayoutEffect(() => {
    isPlayingRef.current = isPlaying;
    speedRef.current = speed;
  }, [isPlaying, speed]);

  useEffect(() => {
    simTimeRef.current = 0;
    subscribersRef.current.forEach((cb) => cb(0, 0.016, true));
  }, [resetToken]);

  useEffect(() => {
    const motionScale = prefersReducedMotion ? 0.25 : 1;
    const tick = (now: number) => {
      if (lastNowRef.current === null) {
        lastNowRef.current = now;
      }
      const rawDt = Math.min(0.05, (now - lastNowRef.current) / 1000);
      lastNowRef.current = now;

      if (isPlayingRef.current && rawDt > 0) {
        const dt = rawDt * speedRef.current * motionScale;
        simTimeRef.current += dt;
        const t = simTimeRef.current;
        subscribersRef.current.forEach((cb) => cb(t, dt, false));
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [prefersReducedMotion]);

  const subscribe = useCallback((cb: GranularClockSubscriber) => {
    subscribersRef.current.add(cb);
    return () => {
      subscribersRef.current.delete(cb);
    };
  }, []);

  const getTime = useCallback(() => simTimeRef.current, []);

  const value = useMemo<GranularClockContextValue>(
    () => ({ subscribe, getTime, isPlaying, speed, matrixShape }),
    [subscribe, getTime, isPlaying, speed, matrixShape],
  );

  return <GranularClockContext.Provider value={value}>{children}</GranularClockContext.Provider>;
}

/**
 * Subscribes a frame callback to a parent GranularClockProvider if present, or automatically
 * manages an isolated RAF clock when the indicator is mounted standalone.
 */
export function useGranularClockSubscription(
  cb: GranularClockSubscriber,
  { paused = false, speed = 1 }: { paused?: boolean; speed?: number },
): void {
  const ctx = useContext(GranularClockContext);
  const prefersReducedMotion = useReducedMotion();
  const pausedRef = useRef(paused);
  const speedRef = useRef(speed);

  useLayoutEffect(() => {
    pausedRef.current = paused;
    speedRef.current = speed;
  }, [paused, speed]);

  useEffect(() => {
    if (ctx) {
      cb(ctx.getTime(), 0.016, false);
      return ctx.subscribe((t, dt, isReset) => {
        if (!pausedRef.current || isReset) {
          cb(t, dt, isReset);
        }
      });
    }

    let simTime = 0;
    let lastNow: number | null = null;
    let rafId = 0;
    const motionScale = prefersReducedMotion ? 0.25 : 1;

    cb(0, 0.016, false);

    const tick = (now: number) => {
      if (lastNow === null) lastNow = now;
      const rawDt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;
      if (!pausedRef.current && rawDt > 0) {
        const dt = rawDt * speedRef.current * motionScale;
        simTime += dt;
        cb(simTime, dt, false);
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [cb, ctx, prefersReducedMotion]);
}

export function useOptionalGranularClockShape(): MatrixShape | undefined {
  return useContext(GranularClockContext)?.matrixShape;
}
