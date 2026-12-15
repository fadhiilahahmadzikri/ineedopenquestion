'use client';

import { useCallback, useEffect, useRef } from 'react';
import { INTENT_TRANSITION_CONFIG, type IntentTransitionPalette } from '@/shared/config';
import { bindWebglContextLifecycle } from '@/shared/lib/utils';
import { TransitionBackdropFallbackAtom } from './atoms';
import { cometPopWoodSfx } from './comet-audio-engine';
import { CometTransitionSimulation } from './comet-simulation';
import { CometWebglRenderer } from './comet-webgl-renderer';
import type { CometSfxCueKey, IntentTransitionCallbacks } from './types';

interface CometTransitionCanvasMoleculeProps extends IntentTransitionCallbacks {
  triggerKey: number;
  durationMs: number;
  interactiveFollow: boolean;
  soundEnabled: boolean;
  palette: IntentTransitionPalette;
}

const SFX_CUE_ORDER: readonly CometSfxCueKey[] = [
  'launch',
  'hover',
  'blink',
  'dip',
  'boost',
  'reveal',
];

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function isCoarsePointerDevice(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(pointer: coarse)').matches;
}

/**
 * Coordinates the interactive WebGL canvas molecule with idle-stopped requestAnimationFrame,
 * guaranteed non-blocking failsafe timers, and zero-re-render CSS fallback switching.
 */
export function CometTransitionCanvasMolecule({
  triggerKey,
  durationMs,
  interactiveFollow,
  soundEnabled,
  palette,
  onMidpoint,
  onPhaseChange,
  onComplete,
}: CometTransitionCanvasMoleculeProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fallbackRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<CometWebglRenderer | null>(null);
  const simRef = useRef<CometTransitionSimulation>(new CometTransitionSimulation());
  const sfxPlayedRef = useRef<Partial<Record<CometSfxCueKey, boolean>>>({});

  const callbacksRef = useRef<IntentTransitionCallbacks>({
    onMidpoint,
    onPhaseChange,
    onComplete,
  });
  const configRef = useRef({ durationMs, interactiveFollow, soundEnabled, palette });

  const rafIdRef = useRef<number | null>(null);
  const failsafeTimerRef = useRef<number | null>(null);
  const fallbackMidTimerRef = useRef<number | null>(null);
  const fallbackEndTimerRef = useRef<number | null>(null);
  const lastFrameTsRef = useRef<number>(0);
  const lastDrawTsRef = useRef<number>(0);
  const prevTriggerRef = useRef<number>(0);

  useEffect(() => {
    callbacksRef.current = { onMidpoint, onPhaseChange, onComplete };
    configRef.current = { durationMs, interactiveFollow, soundEnabled, palette };
  });

  useEffect(() => {
    if (!soundEnabled) return undefined;
    const handleUnlock = () => {
      if (cometPopWoodSfx.unlock()) {
        window.removeEventListener('pointerdown', handleUnlock);
        window.removeEventListener('keydown', handleUnlock);
      }
    };
    window.addEventListener('pointerdown', handleUnlock, { passive: true });
    window.addEventListener('keydown', handleUnlock, { passive: true });
    return () => {
      window.removeEventListener('pointerdown', handleUnlock);
      window.removeEventListener('keydown', handleUnlock);
    };
  }, [soundEnabled]);

  const clearAllTimers = useCallback(() => {
    if (failsafeTimerRef.current !== null) {
      window.clearTimeout(failsafeTimerRef.current);
      failsafeTimerRef.current = null;
    }
    if (fallbackMidTimerRef.current !== null) {
      window.clearTimeout(fallbackMidTimerRef.current);
      fallbackMidTimerRef.current = null;
    }
    if (fallbackEndTimerRef.current !== null) {
      window.clearTimeout(fallbackEndTimerRef.current);
      fallbackEndTimerRef.current = null;
    }
  }, []);

  const stopRaf = useCallback(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
  }, []);

  const showFallbackLayer = useCallback(() => {
    canvasRef.current?.classList.add('hidden');
    fallbackRef.current?.classList.remove('hidden');
  }, []);

  const showWebglLayer = useCallback(() => {
    canvasRef.current?.classList.remove('hidden');
    const fb = fallbackRef.current;
    if (fb) {
      fb.dataset.stage = 'idle';
      fb.classList.add('hidden');
    }
  }, []);

  const flushPendingCallbacks = useCallback(() => {
    const sim = simRef.current;
    sim.active = false;
    if (!sim.midpointFired) {
      sim.midpointFired = true;
      callbacksRef.current.onMidpoint?.();
    }
    if (!sim.completedFired) {
      sim.completedFired = true;
      callbacksRef.current.onComplete?.();
    }
    rendererRef.current?.clear();
  }, []);

  const ensureRendererReady = useCallback((): CometWebglRenderer | null => {
    if (prefersReducedMotion()) return null;
    const canvas = canvasRef.current;
    if (!canvas) return null;

    if (!rendererRef.current) {
      rendererRef.current = new CometWebglRenderer(canvas);
    }
    const renderer = rendererRef.current;
    if (!renderer.isReady()) {
      const sim = simRef.current;
      const ok = renderer.init(sim.ribbonData.byteLength, sim.particleData.byteLength);
      if (!ok) return null;
    }

    const rect = canvas.getBoundingClientRect();
    const maxDpr = isCoarsePointerDevice()
      ? INTENT_TRANSITION_CONFIG.COARSE_POINTER_MAX_DPR
      : INTENT_TRANSITION_CONFIG.MAX_DPR;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    const logicalW = rect.width || window.innerWidth || 390;
    const logicalH = rect.height || window.innerHeight || 844;
    renderer.resize(logicalW, logicalH, dpr);
    return renderer;
  }, []);

  const startWebglLoop = useCallback(
    (renderer: CometWebglRenderer) => {
      stopRaf();
      const minInterval = isCoarsePointerDevice()
        ? INTENT_TRANSITION_CONFIG.COARSE_FRAME_INTERVAL_MS
        : INTENT_TRANSITION_CONFIG.MIN_FRAME_INTERVAL_MS;

      lastFrameTsRef.current = performance.now();
      lastDrawTsRef.current = 0;

      const tick = (now: number) => {
        const sim = simRef.current;
        if (!sim.active) {
          rafIdRef.current = null;
          return;
        }
        if (renderer.isContextLost()) {
          rafIdRef.current = null;
          showFallbackLayer();
          flushPendingCallbacks();
          clearAllTimers();
          return;
        }
        if (typeof document !== 'undefined' && document.hidden) {
          lastFrameTsRef.current = now;
          rafIdRef.current = requestAnimationFrame(tick);
          return;
        }

        if (lastDrawTsRef.current === 0 || now - lastDrawTsRef.current >= minInterval) {
          const dtSec = (now - lastFrameTsRef.current) / 1000;
          lastFrameTsRef.current = now;
          lastDrawTsRef.current = now;

          const { durationMs: cfgDur, interactiveFollow: cfgFollow, palette: cfgPal } =
            configRef.current;
          const stepResult = sim.step(dtSec, cfgDur, cfgFollow, renderer.getBounds(), cfgPal);

          if (configRef.current.soundEnabled) {
            const progress = stepResult.frame.progress;
            const flags = sfxPlayedRef.current;
            const thresholds = INTENT_TRANSITION_CONFIG.AUDIO_CUE_THRESHOLDS;
            for (const cue of SFX_CUE_ORDER) {
              if (!flags[cue] && progress >= thresholds[cue]) {
                flags[cue] = true;
                cometPopWoodSfx.playCue(cue);
              }
            }
          }

          if (stepResult.phaseChangedTo !== null) {
            callbacksRef.current.onPhaseChange?.(stepResult.phaseChangedTo);
          }
          if (stepResult.shouldFireMidpoint) {
            callbacksRef.current.onMidpoint?.();
          }

          if (stepResult.shouldFireComplete) {
            clearAllTimers();
            renderer.clear();
            rafIdRef.current = null;
            callbacksRef.current.onComplete?.();
            return;
          }

          renderer.render(
            stepResult.frame,
            sim.ribbonData,
            sim.ribbonCount,
            sim.particleData,
          );
        }

        rafIdRef.current = requestAnimationFrame(tick);
      };

      rafIdRef.current = requestAnimationFrame(tick);
    },
    [clearAllTimers, flushPendingCallbacks, showFallbackLayer, stopRaf],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            const renderer = rendererRef.current;
            if (!renderer || !renderer.isReady()) return;
            const rect = canvas.getBoundingClientRect();
            const dpr = Math.min(window.devicePixelRatio || 1, INTENT_TRANSITION_CONFIG.MAX_DPR);
            renderer.resize(
              rect.width || window.innerWidth || 390,
              rect.height || window.innerHeight || 844,
              dpr,
            );
          })
        : null;
    resizeObserver?.observe(canvas);

    const handlePointerMove = (e: PointerEvent | TouchEvent) => {
      if (!configRef.current.interactiveFollow || !simRef.current.active) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const point = 'touches' in e ? e.touches[0] : e;
      if (!point) return;
      const nx = ((point.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -(((point.clientY - rect.top) / rect.height) * 2 - 1);
      simRef.current.pointerX = Math.max(-1, Math.min(1, nx));
      simRef.current.pointerY = Math.max(-1, Math.min(1, ny));
      simRef.current.pointerActive = true;
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('touchmove', handlePointerMove, { passive: true });

    const unbindWebgl = bindWebglContextLifecycle(canvas, {
      onLost: () => {
        stopRaf();
        showFallbackLayer();
        if (simRef.current.active) {
          flushPendingCallbacks();
          clearAllTimers();
        }
      },
      onRestored: () => {
        if (!prefersReducedMotion()) {
          showWebglLayer();
        }
      },
    });

    return () => {
      prevTriggerRef.current = 0;
      clearAllTimers();
      stopRaf();
      resizeObserver?.disconnect();
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('touchmove', handlePointerMove);
      unbindWebgl();
      rendererRef.current?.dispose();
      rendererRef.current = null;
    };
  }, [clearAllTimers, flushPendingCallbacks, showFallbackLayer, showWebglLayer, stopRaf]);

  useEffect(() => {
    if (triggerKey <= 0 || prevTriggerRef.current === triggerKey) return undefined;
    prevTriggerRef.current = triggerKey;

    clearAllTimers();
    stopRaf();

    const reduced = prefersReducedMotion();
    const { durationMs: cfgDur, palette: cfgPal, soundEnabled: cfgSound } = configRef.current;
    const activeDuration = reduced ? INTENT_TRANSITION_CONFIG.REDUCED_MOTION_DURATION_MS : cfgDur;

    sfxPlayedRef.current = {};
    if (cfgSound) {
      cometPopWoodSfx.beginTransition();
    }

    const renderer = reduced ? null : ensureRendererReady();
    if (!renderer) {
      showFallbackLayer();
      const sim = simRef.current;
      sim.active = false;
      sim.midpointFired = false;
      sim.completedFired = false;

      if (fallbackRef.current) {
        fallbackRef.current.dataset.stage = 'covering';
      }
      if (cfgSound) {
        if (reduced) {
          cometPopWoodSfx.playButtonPop();
        } else {
          cometPopWoodSfx.playCue('launch');
        }
      }

      const midDelay = Math.round(activeDuration * 0.48);
      fallbackMidTimerRef.current = window.setTimeout(() => {
        fallbackMidTimerRef.current = null;
        if (fallbackRef.current) {
          fallbackRef.current.dataset.stage = 'revealing';
        }
        if (cfgSound && !reduced) {
          cometPopWoodSfx.playCue('reveal');
        }
        callbacksRef.current.onPhaseChange?.(2);
        if (!sim.midpointFired) {
          sim.midpointFired = true;
          callbacksRef.current.onMidpoint?.();
        }
      }, midDelay);

      fallbackEndTimerRef.current = window.setTimeout(() => {
        fallbackEndTimerRef.current = null;
        if (fallbackRef.current) {
          fallbackRef.current.dataset.stage = 'idle';
          fallbackRef.current.classList.add('hidden');
        }
        if (!sim.completedFired) {
          sim.completedFired = true;
          callbacksRef.current.onComplete?.();
        }
      }, activeDuration);

      return undefined;
    }

    showWebglLayer();
    simRef.current.reset(renderer.getBounds(), cfgPal);
    startWebglLoop(renderer);

    failsafeTimerRef.current = window.setTimeout(() => {
      failsafeTimerRef.current = null;
      if (simRef.current.active) {
        stopRaf();
        flushPendingCallbacks();
      }
    }, activeDuration + INTENT_TRANSITION_CONFIG.SAFETY_TIMEOUT_SLACK_MS);

    return undefined;
  }, [
    clearAllTimers,
    ensureRendererReady,
    flushPendingCallbacks,
    showFallbackLayer,
    showWebglLayer,
    startWebglLoop,
    stopRaf,
    triggerKey,
  ]);

  return (
    <>
      <canvas
        ref={canvasRef}
        data-slot="intent-transition-canvas"
        aria-hidden="true"
        className="pointer-events-none block h-full w-full select-none bg-transparent"
      />
      <TransitionBackdropFallbackAtom ref={fallbackRef} durationMs={durationMs} palette={palette} />
    </>
  );
}
