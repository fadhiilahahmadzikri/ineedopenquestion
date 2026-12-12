import {
  useCallback,
  useEffect,
  useRef,
  type PointerEvent,
  type RefObject,
} from 'react';

export const LONG_PRESS_DURATION_MS = 420;
export const LONG_PRESS_MOVE_THRESHOLD_PX = 8;
export const HOLD_WAVE_DURATION_MS = 560;
const HOLD_PULL_MAX_PX = 3.5;

export type HoldDistortionState = 'idle' | 'holding' | 'triggered';

export interface HoldDistortionSnapshot {
  state: HoldDistortionState;
  progress: number;
  waveProgress: number;
  originX: number;
  originY: number;
  waveEpoch: number;
  targetEl: HTMLElement | null;
}

export type HoldDistortionListener = (snapshot: HoldDistortionSnapshot) => void;

export interface HoldDistortionStageBridge {
  publish: (sourceId: string, snapshot: HoldDistortionSnapshot) => void;
  clear: (sourceId: string) => void;
}

interface UseLongPressOptions {
  disabled?: boolean;
  onLongPress: () => void;
  targetRef?: RefObject<HTMLElement | null>;
  sourceId?: string;
  stageBridge?: HoldDistortionStageBridge | null;
  reducedMotionPolicy?: 'ignore' | 'respect';
}

const INITIAL_SNAPSHOT: HoldDistortionSnapshot = {
  state: 'idle',
  progress: 0,
  waveProgress: 0,
  originX: 0.5,
  originY: 0.5,
  waveEpoch: 0,
  targetEl: null,
};

function clampUnit(value: number): number {
  if (!Number.isFinite(value)) return 0.5;
  return Math.min(1, Math.max(0, value));
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function applyHoldCssVariables(el: HTMLElement | null, snapshot: HoldDistortionSnapshot): void {
  if (!el) return;
  if (snapshot.state === 'idle') {
    el.removeAttribute('data-hold-state');
    el.style.removeProperty('--hold-progress');
    el.style.removeProperty('--hold-wave');
    el.style.removeProperty('--hold-origin-x');
    el.style.removeProperty('--hold-origin-y');
    el.style.removeProperty('--hold-pull-x');
    el.style.removeProperty('--hold-pull-y');
    return;
  }

  const dx = snapshot.originX - 0.5;
  const dy = snapshot.originY - 0.5;
  const amplitude =
    snapshot.state === 'holding' ? snapshot.progress : (1 - snapshot.waveProgress) * 0.45;
  const pullX = (dx * HOLD_PULL_MAX_PX * amplitude).toFixed(2);
  const pullY = (dy * HOLD_PULL_MAX_PX * amplitude).toFixed(2);

  el.dataset.holdState = snapshot.state;
  el.style.setProperty('--hold-progress', snapshot.progress.toFixed(4));
  el.style.setProperty('--hold-wave', snapshot.waveProgress.toFixed(4));
  el.style.setProperty('--hold-origin-x', `${(snapshot.originX * 100).toFixed(2)}%`);
  el.style.setProperty('--hold-origin-y', `${(snapshot.originY * 100).toFixed(2)}%`);
  el.style.setProperty('--hold-pull-x', `${pullX}px`);
  el.style.setProperty('--hold-pull-y', `${pullY}px`);
}

function resolveRelativeOrigin(
  el: HTMLElement,
  clientX: number,
  clientY: number,
): { x: number; y: number } {
  const rect = el.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) {
    return { x: 0.5, y: 0.5 };
  }
  return {
    x: clampUnit((clientX - rect.left) / rect.width),
    y: clampUnit((clientY - rect.top) / rect.height),
  };
}

/**
 * Reusable stationary pointer long-press recognizer with live hold anticipation telemetry
 * and pointer-origin chromatic distortion wave emissions.
 * Zero 60fps React re-renders: animates via CSS variables and listener subscriptions.
 */
export function useLongPress({
  disabled = false,
  onLongPress,
  targetRef,
  sourceId = 'hold-target',
  stageBridge,
  reducedMotionPolicy = 'ignore',
}: UseLongPressOptions) {
  const timerRef = useRef<number | null>(null);
  const holdRafRef = useRef<number | null>(null);
  const waveRafRef = useRef<number | null>(null);
  const startPosRef = useRef<{ x: number; y: number } | null>(null);
  const holdStartMsRef = useRef<number>(0);
  const firedRef = useRef(false);
  const activeTargetRef = useRef<HTMLElement | null>(null);
  const listenersRef = useRef(new Set<HoldDistortionListener>());
  const snapshotRef = useRef<HoldDistortionSnapshot>({ ...INITIAL_SNAPSHOT });
  const stageBridgeRef = useRef(stageBridge);
  const sourceIdRef = useRef(sourceId);
  const reducedMotionRef = useRef(reducedMotionPolicy);

  useEffect(() => {
    stageBridgeRef.current = stageBridge;
    sourceIdRef.current = sourceId;
    reducedMotionRef.current = reducedMotionPolicy;
  }, [reducedMotionPolicy, sourceId, stageBridge]);

  const stopHoldRaf = useCallback(() => {
    if (holdRafRef.current !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(holdRafRef.current);
      holdRafRef.current = null;
    }
  }, []);

  const stopWaveRaf = useCallback(() => {
    if (waveRafRef.current !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(waveRafRef.current);
      waveRafRef.current = null;
    }
  }, []);

  const emitSnapshot = useCallback((next: HoldDistortionSnapshot) => {
    snapshotRef.current = next;
    applyHoldCssVariables(next.targetEl, next);
    for (const listener of listenersRef.current) {
      listener(next);
    }
    if (next.state === 'idle') {
      stageBridgeRef.current?.clear(sourceIdRef.current);
    } else {
      stageBridgeRef.current?.publish(sourceIdRef.current, next);
    }
  }, []);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    startPosRef.current = null;
    stopHoldRaf();
    if (snapshotRef.current.state === 'holding') {
      emitSnapshot({
        ...snapshotRef.current,
        state: 'idle',
        progress: 0,
      });
    }
  }, [emitSnapshot, stopHoldRaf]);

  useEffect(() => {
    if (disabled) clearTimer();
  }, [clearTimer, disabled]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      stopHoldRaf();
      stopWaveRaf();
      stageBridgeRef.current?.clear(sourceIdRef.current);
    };
  }, [stopHoldRaf, stopWaveRaf]);

  const startWaveDecay = useCallback(
    (originX: number, originY: number, epoch: number, targetEl: HTMLElement | null) => {
      stopHoldRaf();
      stopWaveRaf();

      const prefersReduce =
        reducedMotionRef.current === 'respect' &&
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (
        prefersReduce ||
        typeof window === 'undefined' ||
        typeof window.requestAnimationFrame !== 'function'
      ) {
        emitSnapshot({
          state: 'triggered',
          progress: 1,
          waveProgress: 0.35,
          originX,
          originY,
          waveEpoch: epoch,
          targetEl,
        });
        timerRef.current = window.setTimeout(() => {
          emitSnapshot({
            ...INITIAL_SNAPSHOT,
            waveEpoch: epoch,
            targetEl,
          });
        }, 160);
        return;
      }

      const startTime = performance.now();
      const step = (now: number) => {
        const raw = Math.min(1, Math.max(0, (now - startTime) / HOLD_WAVE_DURATION_MS));
        const eased = easeOutCubic(raw);
        if (raw >= 1) {
          waveRafRef.current = null;
          emitSnapshot({
            ...INITIAL_SNAPSHOT,
            waveEpoch: epoch,
            targetEl,
          });
          return;
        }
        emitSnapshot({
          state: 'triggered',
          progress: 1,
          waveProgress: eased,
          originX,
          originY,
          waveEpoch: epoch,
          targetEl,
        });
        waveRafRef.current = window.requestAnimationFrame(step);
      };

      emitSnapshot({
        state: 'triggered',
        progress: 1,
        waveProgress: 0.001,
        originX,
        originY,
        waveEpoch: epoch,
        targetEl,
      });
      waveRafRef.current = window.requestAnimationFrame(step);
    },
    [emitSnapshot, stopHoldRaf, stopWaveRaf],
  );

  const onPointerDown = useCallback(
    (e: PointerEvent<HTMLElement>) => {
      if (disabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
      firedRef.current = false;
      clearTimer();
      stopWaveRaf();

      const resolvedTarget = targetRef?.current ?? e.currentTarget;
      activeTargetRef.current = resolvedTarget;
      startPosRef.current = { x: e.clientX, y: e.clientY };
      const origin = resolveRelativeOrigin(resolvedTarget, e.clientX, e.clientY);
      holdStartMsRef.current = typeof performance !== 'undefined' ? performance.now() : Date.now();

      emitSnapshot({
        state: 'holding',
        progress: 0.02,
        waveProgress: 0,
        originX: origin.x,
        originY: origin.y,
        waveEpoch: snapshotRef.current.waveEpoch,
        targetEl: resolvedTarget,
      });

      if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
        const tickHold = (now: number) => {
          if (startPosRef.current === null) {
            holdRafRef.current = null;
            return;
          }
          const raw = Math.min(
            1,
            Math.max(0, (now - holdStartMsRef.current) / LONG_PRESS_DURATION_MS),
          );
          const eased = easeInOutQuad(raw);
          emitSnapshot({
            state: 'holding',
            progress: Math.max(0.02, eased),
            waveProgress: 0,
            originX: origin.x,
            originY: origin.y,
            waveEpoch: snapshotRef.current.waveEpoch,
            targetEl: activeTargetRef.current,
          });
          if (raw < 1) {
            holdRafRef.current = window.requestAnimationFrame(tickHold);
          } else {
            holdRafRef.current = null;
          }
        };
        holdRafRef.current = window.requestAnimationFrame(tickHold);
      }

      timerRef.current = window.setTimeout(() => {
        firedRef.current = true;
        timerRef.current = null;
        startPosRef.current = null;
        const nextEpoch = snapshotRef.current.waveEpoch + 1;
        startWaveDecay(origin.x, origin.y, nextEpoch, activeTargetRef.current);
        onLongPress();
      }, LONG_PRESS_DURATION_MS);
    },
    [clearTimer, disabled, emitSnapshot, onLongPress, startWaveDecay, stopWaveRaf, targetRef],
  );

  const onPointerMove = useCallback(
    (e: PointerEvent<HTMLElement>) => {
      const start = startPosRef.current;
      if (!start) return;
      if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > LONG_PRESS_MOVE_THRESHOLD_PX) {
        clearTimer();
      }
    },
    [clearTimer],
  );

  const consumeLongPress = useCallback(() => {
    if (!firedRef.current) return false;
    firedRef.current = false;
    return true;
  }, []);

  const subscribeDistortion = useCallback((listener: HoldDistortionListener) => {
    listenersRef.current.add(listener);
    listener(snapshotRef.current);
    return () => {
      listenersRef.current.delete(listener);
    };
  }, []);

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: clearTimer,
    onPointerCancel: clearTimer,
    onPointerLeave: clearTimer,
    consumeLongPress,
    subscribeDistortion,
  };
}
