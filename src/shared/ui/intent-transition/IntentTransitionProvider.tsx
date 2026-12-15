'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { INTENT_TRANSITION_CONFIG } from '@/shared/config';
import { cometPopWoodSfx } from './comet-audio-engine';
import { IntentTransitionCurtain } from './IntentTransitionCurtain';

export interface RunIntentTransitionOptions {
  onMidpoint: () => void;
  onComplete?: () => void;
}

export interface IntentTransitionContextValue {
  enabled: boolean;
  isTransitioning: boolean;
  setEnabled: (nextEnabled: boolean) => void;
  startTransition: (options: RunIntentTransitionOptions) => void;
}

const IntentTransitionContext = createContext<IntentTransitionContextValue | null>(null);

interface PendingTransitionCallbacks {
  onMidpoint: () => void;
  onComplete?: () => void;
}

/**
 * Persistent layout-level transition coordinator keeping one pooled WebGL curtain
 * alive across respondent routes (`/i/[slug]`, `/run`, `/done`) and in-page question steps.
 */
export function IntentTransitionProvider({ children }: { children: ReactNode }) {
  const [enabled, setEnabled] = useState(false);
  const [triggerKey, setTriggerKey] = useState(0);
  const [isTransitioning, setIsTransitioning] = useState(false);

  const enabledRef = useRef(enabled);
  const transitioningRef = useRef(isTransitioning);
  const midpointFiredRef = useRef(false);
  const pendingRef = useRef<PendingTransitionCallbacks | null>(null);

  useEffect(() => {
    enabledRef.current = enabled;
    transitioningRef.current = isTransitioning;
  });

  const handleMidpoint = useCallback(() => {
    if (midpointFiredRef.current) return;
    midpointFiredRef.current = true;
    const pending = pendingRef.current;
    pending?.onMidpoint();
  }, []);

  const handleComplete = useCallback(() => {
    const pending = pendingRef.current;
    pendingRef.current = null;
    transitioningRef.current = false;
    setIsTransitioning(false);
    if (!midpointFiredRef.current && pending) {
      midpointFiredRef.current = true;
      pending.onMidpoint();
    }
    pending?.onComplete?.();
  }, []);

  const startTransition = useCallback((options: RunIntentTransitionOptions) => {
    if (!enabledRef.current) {
      options.onMidpoint();
      options.onComplete?.();
      return;
    }

    if (transitioningRef.current) {
      if (midpointFiredRef.current) {
        options.onMidpoint();
        options.onComplete?.();
      }
      return;
    }

    if (INTENT_TRANSITION_CONFIG.AUDIO_SFX_ENABLED) {
      cometPopWoodSfx.unlock();
    }

    midpointFiredRef.current = false;
    pendingRef.current = options;
    transitioningRef.current = true;
    setIsTransitioning(true);
    setTriggerKey((prev) => prev + 1);
  }, []);

  const value = useMemo<IntentTransitionContextValue>(
    () => ({
      enabled,
      isTransitioning,
      setEnabled,
      startTransition,
    }),
    [enabled, isTransitioning, startTransition],
  );

  return (
    <IntentTransitionContext.Provider value={value}>
      {children}
      <IntentTransitionCurtain
        triggerKey={triggerKey}
        active={isTransitioning}
        mode="fixed"
        soundEnabled={enabled && INTENT_TRANSITION_CONFIG.AUDIO_SFX_ENABLED}
        onMidpoint={handleMidpoint}
        onComplete={handleComplete}
      />
    </IntentTransitionContext.Provider>
  );
}

/**
 * Returns the nearest IntentTransition controller, degrading cleanly to immediate
 * execution when mounted outside an `<IntentTransitionProvider>` (e.g. unit tests).
 */
export function useOptionalIntentTransition(): IntentTransitionContextValue | null {
  return useContext(IntentTransitionContext);
}

/**
 * Synchronizes the per-interview DB flag from a route's root client component into
 * the shared layout `<IntentTransitionProvider>` without issuing an extra layout DB fetch.
 */
export function useSyncIntentTransitionEnabled(enabled: boolean): void {
  const ctx = useOptionalIntentTransition();
  const setEnabled = ctx?.setEnabled;

  useEffect(() => {
    setEnabled?.(enabled);
  }, [enabled, setEnabled]);
}
