'use client';

import { useEffect, useRef, useState } from 'react';
import { bindWebglContextLifecycle, cn } from '@/shared/lib/utils';
import {
  FLUID_SOFT_SMOKE_CONFIG,
  FluidWaveSimulation,
  FluidWebglRenderer,
  ambientAudioSource,
  type FluidCurveMode,
  type FluidPointerState,
} from '@/shared/lib/voice';

const MAX_WEBGL_RECOVERY_ATTEMPTS = 3;

interface FluidAmbientWaveProps {
  mode?: 'fixed' | 'contained';
  curveMode?: FluidCurveMode;
  smokeIntensity?: number;
  className?: string;
}

/**
 * Volumetric WebGL blue-vapor fluid background rendered in soft-smoke (`Asap Lembut`)
 * mode with premultiplied alpha melting seamlessly into `#060911`. Falls back to a
 * subtle radial mist layer when WebGL is unavailable and automatically recovers on
 * `webglcontextrestored` or foreground restoration after Chromium context eviction.
 */
export function FluidAmbientWave({
  mode = 'fixed',
  curveMode = FLUID_SOFT_SMOKE_CONFIG.CURVE_MODE_DEFAULT,
  smokeIntensity = FLUID_SOFT_SMOKE_CONFIG.SMOKE_INTENSITY_DEFAULT,
  className,
}: FluidAmbientWaveProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fallbackRef = useRef<HTMLDivElement | null>(null);
  const curveModeRef = useRef<FluidCurveMode>(curveMode);
  const smokeIntensityRef = useRef<number>(smokeIntensity);
  const recoveryAttemptRef = useRef(0);
  const [canvasGeneration, setCanvasGeneration] = useState(0);

  useEffect(() => {
    curveModeRef.current = curveMode;
    if (fallbackRef.current) {
      fallbackRef.current.dataset.curveMode = curveMode;
    }
  }, [curveMode]);

  useEffect(() => {
    smokeIntensityRef.current = smokeIntensity;
  }, [smokeIntensity]);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;
    const fallbackEl = fallbackRef.current;
    if (!wrapper || !canvas) return;

    const showFallback = () => {
      canvas.classList.add('hidden');
      if (fallbackEl) fallbackEl.classList.remove('hidden');
    };

    const hideFallback = () => {
      canvas.classList.remove('hidden');
      if (fallbackEl) fallbackEl.classList.add('hidden');
    };

    const renderer = new FluidWebglRenderer(canvas);
    const initialized = renderer.init();
    if (!initialized) {
      showFallback();
    } else {
      recoveryAttemptRef.current = 0;
      hideFallback();
    }

    const simulation = new FluidWaveSimulation(curveModeRef.current);
    const pointerState: FluidPointerState = { x: 0.5, active: false };
    const isCoarsePointer =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches;
    const minFrameIntervalMs = isCoarsePointer ? 33 : 22;
    const maxDpr = isCoarsePointer ? 1.25 : 1.5;

    let animationId: number | null = null;
    let recoveryTimerId: number | null = null;
    let lastTime = performance.now();
    let elapsed = 0;
    let smoothedFallbackEnergy = 0;
    let isInViewport = true;
    let isPageVisible = typeof document === 'undefined' || !document.hidden;
    let contextLost = !initialized;

    const clearRecoveryTimer = () => {
      if (recoveryTimerId !== null) {
        window.clearTimeout(recoveryTimerId);
        recoveryTimerId = null;
      }
    };

    const drawCssSmokeFallbackFrame = (now: number) => {
      if (!fallbackEl) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      const sample = ambientAudioSource.sample(FLUID_SOFT_SMOKE_CONFIG.LOBE_COUNT, elapsed);
      const pointerBoost = pointerState.active ? 0.16 : 0;
      const targetEnergy = Math.min(1, Math.max(sample.energy, sample.rawEnergy) + pointerBoost);
      smoothedFallbackEnergy += (targetEnergy - smoothedFallbackEnergy) * Math.min(1, dt * 8);

      const intensityScale = Math.max(0.6, Math.min(1.5, smokeIntensityRef.current));
      const shiftPx = pointerState.active ? (pointerState.x - 0.5) * 38 : 0;
      fallbackEl.style.setProperty(
        '--flame-energy',
        (smoothedFallbackEnergy * intensityScale).toFixed(3),
      );
      fallbackEl.style.setProperty('--flame-shift-x', `${shiftPx.toFixed(1)}px`);
      fallbackEl.dataset.curveMode = curveModeRef.current;
    };

    const drawFrame = (now: number) => {
      if (contextLost) {
        drawCssSmokeFallbackFrame(now);
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      const frame = ambientAudioSource.sample(FLUID_SOFT_SMOKE_CONFIG.LOBE_COUNT, elapsed);
      const uniforms = simulation.step(dt, frame, {
        curveMode: curveModeRef.current,
        smokeIntensity: smokeIntensityRef.current,
        pointer: pointerState,
      });
      renderer.render(uniforms);
    };

    const handleResize = () => {
      if (contextLost) return;
      const rect = canvas.getBoundingClientRect();
      const logicalW = rect.width || canvas.clientWidth || 800;
      const logicalH = rect.height || canvas.clientHeight || 260;
      const dpr = typeof window !== 'undefined' ? Math.min(maxDpr, window.devicePixelRatio || 1) : 1;
      renderer.resize(logicalW, logicalH, dpr);
      lastTime = performance.now();
      drawFrame(lastTime);
    };

    const stopLoop = () => {
      if (animationId !== null) {
        cancelAnimationFrame(animationId);
        animationId = null;
      }
    };

    const startLoop = () => {
      const targetIntervalMs = contextLost ? 42 : minFrameIntervalMs;
      if (animationId !== null || !isInViewport || !isPageVisible) return;
      lastTime = performance.now() - targetIntervalMs;
      const tick = (now: number) => {
        if (!isInViewport || !isPageVisible) {
          animationId = null;
          return;
        }
        const frameInterval = contextLost ? 42 : minFrameIntervalMs;
        if (now - lastTime >= frameInterval) {
          drawFrame(now);
        }
        animationId = requestAnimationFrame(tick);
      };
      animationId = requestAnimationFrame(tick);
    };

    const attemptRecovery = (allowCanvasRemount: boolean) => {
      clearRecoveryTimer();
      if (!contextLost) return;
      if (!renderer.isContextLost() && renderer.init()) {
        contextLost = false;
        recoveryAttemptRef.current = 0;
        hideFallback();
        handleResize();
        startLoop();
        return;
      }
      if (allowCanvasRemount && recoveryAttemptRef.current < MAX_WEBGL_RECOVERY_ATTEMPTS) {
        recoveryAttemptRef.current += 1;
        setCanvasGeneration((gen) => gen + 1);
      }
    };

    const scheduleForegroundRecovery = () => {
      if (
        typeof document !== 'undefined' &&
        !document.hidden &&
        recoveryTimerId === null &&
        recoveryAttemptRef.current < MAX_WEBGL_RECOVERY_ATTEMPTS
      ) {
        const delayMs = 600 + recoveryAttemptRef.current * 800;
        recoveryTimerId = window.setTimeout(() => {
          recoveryTimerId = null;
          if (typeof document === 'undefined' || !document.hidden) {
            attemptRecovery(true);
          }
        }, delayMs);
      }
    };

    if (!contextLost) {
      handleResize();
      startLoop();
    } else {
      drawCssSmokeFallbackFrame(performance.now());
      startLoop();
      scheduleForegroundRecovery();
    }

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    resizeObserver?.observe(canvas);

    const intersectionObserver =
      mode === 'contained' && typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              const entry = entries[0];
              if (!entry) return;
              isInViewport = entry.isIntersecting;
              if (isInViewport && isPageVisible) {
                startLoop();
              } else {
                stopLoop();
              }
            },
            { threshold: 0.02 },
          )
        : null;
    intersectionObserver?.observe(wrapper);

    const handleVisibilityChange = () => {
      isPageVisible = !document.hidden;
      if (!isPageVisible) {
        clearRecoveryTimer();
        stopLoop();
        return;
      }
      if (contextLost) {
        recoveryAttemptRef.current = 0;
        attemptRecovery(true);
        startLoop();
        return;
      }
      if (isInViewport) {
        startLoop();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    const handlePageShow = () => {
      if (contextLost) {
        recoveryAttemptRef.current = 0;
        attemptRecovery(true);
        startLoop();
      }
    };
    window.addEventListener('pageshow', handlePageShow);

    const unbindWebgl = bindWebglContextLifecycle(canvas, {
      onLost: () => {
        contextLost = true;
        showFallback();
        drawCssSmokeFallbackFrame(performance.now());
        startLoop();
        scheduleForegroundRecovery();
      },
      onRestored: () => {
        attemptRecovery(false);
      },
    });

    const hoverHost = wrapper.parentElement;
    const handleMouseMove = (event: MouseEvent) => {
      const rect = wrapper.getBoundingClientRect();
      if (!rect.width) return;
      pointerState.x = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
      pointerState.active = true;
    };
    const handleMouseLeave = () => {
      pointerState.active = false;
    };
    hoverHost?.addEventListener('mousemove', handleMouseMove, { passive: true });
    hoverHost?.addEventListener('mouseleave', handleMouseLeave, { passive: true });

    return () => {
      clearRecoveryTimer();
      stopLoop();
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pageshow', handlePageShow);
      unbindWebgl();
      hoverHost?.removeEventListener('mousemove', handleMouseMove);
      hoverHost?.removeEventListener('mouseleave', handleMouseLeave);
      renderer.dispose();
    };
  }, [mode, canvasGeneration]);

  return (
    <div
      ref={wrapperRef}
      aria-hidden="true"
      className={cn(
        mode === 'contained'
          ? 'pointer-events-none absolute inset-x-0 bottom-0 z-0 h-[78%] sm:h-[86%]'
          : 'pointer-events-none fixed inset-x-0 bottom-0 z-0 h-[275px] sm:h-[315px]',
        className,
      )}
    >
      <canvas key={canvasGeneration} ref={canvasRef} className="block h-full w-full" />
      <div
        ref={fallbackRef}
        data-slot="fluid-ambient-fallback"
        data-curve-mode={curveMode}
        className="fluid-css-fallback pointer-events-none absolute inset-0 hidden overflow-hidden"
      >
        <div className="fluid-css-dome" />
        <div className="fluid-css-crest" />
        <div className="fluid-css-plume fluid-css-plume-a" />
        <div className="fluid-css-plume fluid-css-plume-b" />
        <div className="fluid-css-plume fluid-css-plume-c" />
      </div>
    </div>
  );
}
