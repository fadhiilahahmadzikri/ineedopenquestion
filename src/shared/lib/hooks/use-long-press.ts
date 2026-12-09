import { useCallback, useEffect, useRef, type PointerEvent } from 'react';

export const LONG_PRESS_DURATION_MS = 420;
export const LONG_PRESS_MOVE_THRESHOLD_PX = 8;

interface UseLongPressOptions {
  disabled?: boolean;
  onLongPress: () => void;
}

/**
 * Reusable stationary pointer long-press recognizer for row selection modes.
 * Exposes `consumeLongPress` so callers can suppress the trailing click event cleanly.
 */
export function useLongPress({ disabled = false, onLongPress }: UseLongPressOptions) {
  const timerRef = useRef<number | null>(null);
  const startPosRef = useRef<{ x: number; y: number } | null>(null);
  const firedRef = useRef(false);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    startPosRef.current = null;
  }, []);

  useEffect(() => clearTimer, [clearTimer]);

  const onPointerDown = useCallback(
    (e: PointerEvent<HTMLElement>) => {
      if (disabled || (e.pointerType === 'mouse' && e.button !== 0)) return;
      firedRef.current = false;
      clearTimer();
      startPosRef.current = { x: e.clientX, y: e.clientY };
      timerRef.current = window.setTimeout(() => {
        firedRef.current = true;
        clearTimer();
        onLongPress();
      }, LONG_PRESS_DURATION_MS);
    },
    [clearTimer, disabled, onLongPress],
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

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: clearTimer,
    onPointerCancel: clearTimer,
    onPointerLeave: clearTimer,
    consumeLongPress,
  };
}
