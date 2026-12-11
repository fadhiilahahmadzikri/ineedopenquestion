'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import type { GranularReducedMotionPolicy, MatrixShape } from './types';

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

function readPrefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

function subscribeReducedMotion(listener: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {};
  }
  const mq = window.matchMedia(REDUCED_MOTION_QUERY);
  mq.addEventListener?.('change', listener);
  return () => {
    mq.removeEventListener?.('change', listener);
  };
}

function subscribeNoop(): () => void {
  return () => {};
}

function getFalseSnapshot(): boolean {
  return false;
}

function useGranularReducedMotion(policy: GranularReducedMotionPolicy): boolean {
  const subscribe = policy === 'ignore' ? subscribeNoop : subscribeReducedMotion;
  const getSnapshot = policy === 'ignore' ? getFalseSnapshot : readPrefersReducedMotion;
  return useSyncExternalStore(subscribe, getSnapshot, getFalseSnapshot);
}

function resolveGranularMotionScale(
  policy: GranularReducedMotionPolicy,
  prefersReducedMotion: boolean,
): number {
  if (policy === 'ignore' || !prefersReducedMotion) return 1;
  return policy === 'stop' ? 0 : 0.25;
}

function readNowMs(): number | null {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : null;
}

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
  /** How OS prefers-reduced-motion affects animation playback (defaults to `'ignore'`). */
  reducedMotionPolicy?: GranularReducedMotionPolicy;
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
  reducedMotionPolicy = 'ignore',
}: GranularClockProviderProps) {
  const subscribersRef = useRef<Set<GranularClockSubscriber>>(new Set());
  const simTimeRef = useRef(0);
  const isPlayingRef = useRef(isPlaying);
  const speedRef = useRef(speed);
  const rafRef = useRef<number | null>(null);
  const lastNowRef = useRef<number | null>(null);
  const prefersReducedMotion = useGranularReducedMotion(reducedMotionPolicy);
  const motionScale = resolveGranularMotionScale(reducedMotionPolicy, prefersReducedMotion);

  useLayoutEffect(() => {
    isPlayingRef.current = isPlaying;
    speedRef.current = speed;
  }, [isPlaying, speed]);

  useEffect(() => {
    simTimeRef.current = 0;
    lastNowRef.current = null;
    subscribersRef.current.forEach((cb) => cb(0, 0.016, true));
  }, [resetToken]);

  useEffect(() => {
    if (motionScale === 0) {
      return;
    }

    lastNowRef.current = readNowMs();
    const tick = (now: number) => {
      if (lastNowRef.current === null) {
        lastNowRef.current = now;
      }
      const rawDt = Math.min(0.05, Math.max(0, (now - lastNowRef.current) / 1000));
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
      rafRef.current = null;
    };
  }, [motionScale]);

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
  {
    paused = false,
    speed = 1,
    reducedMotionPolicy = 'ignore',
  }: {
    paused?: boolean;
    speed?: number;
    reducedMotionPolicy?: GranularReducedMotionPolicy;
  },
): void {
  const ctx = useContext(GranularClockContext);
  const cbRef = useRef(cb);
  const pausedRef = useRef(paused);
  const speedRef = useRef(speed);
  const prefersReducedMotion = useGranularReducedMotion(reducedMotionPolicy);
  const motionScale = resolveGranularMotionScale(reducedMotionPolicy, prefersReducedMotion);

  useLayoutEffect(() => {
    cbRef.current = cb;
    pausedRef.current = paused;
    speedRef.current = speed;
  }, [cb, paused, speed]);

  useEffect(() => {
    if (ctx) {
      cbRef.current(ctx.getTime(), 0.016, false);
      return ctx.subscribe((t, dt, isReset) => {
        if (!pausedRef.current || isReset) {
          cbRef.current(t, dt, isReset);
        }
      });
    }

    let simTime = 0;
    let lastNow: number | null = readNowMs();
    let rafId = 0;

    cbRef.current(0, 0.016, false);

    if (motionScale === 0) {
      return;
    }

    const tick = (now: number) => {
      if (lastNow === null) lastNow = now;
      const rawDt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
      lastNow = now;
      if (!pausedRef.current && rawDt > 0) {
        const dt = rawDt * speedRef.current * motionScale;
        simTime += dt;
        cbRef.current(simTime, dt, false);
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [ctx, motionScale]);
}

export function useOptionalGranularClockShape(): MatrixShape | undefined {
  return useContext(GranularClockContext)?.matrixShape;
}
