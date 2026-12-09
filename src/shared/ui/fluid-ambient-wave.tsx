'use client';

import { useEffect, useRef } from 'react';
import { cn } from '@/shared/lib/utils';
import {
  FLUID_AMBIENT_LOBES,
  FluidWaveRenderer,
  ambientAudioSource,
  createFluidWaveGpuController,
} from '@/shared/lib/voice';

function computeLobeCount(width: number): number {
  return Math.max(FLUID_AMBIENT_LOBES, Math.min(29, Math.round(width / 44)));
}

interface FluidAmbientWaveProps {
  mode?: 'fixed' | 'contained';
  className?: string;
}

/**
 * Uncaged cobalt-to-pastel-cyan fluid wave emerging from `#060911`.
 * Uses hardware WebGL fragment shader on contained hero surfaces and pauses
 * animation cleanly when scrolled outside the viewport or tab-hidden.
 */
export function FluidAmbientWave({ mode = 'fixed', className }: FluidAmbientWaveProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;
    if (!wrapper || !canvas) return;

    const gpu = createFluidWaveGpuController(canvas);
    const ctx = gpu ? null : canvas.getContext('2d');
    if (!gpu && !ctx) return;

    let width = 800;
    let height = 260;
    const renderer = ctx ? new FluidWaveRenderer(computeLobeCount(width), mode === 'contained' ? 8 : 22) : null;

    let animationId: number | null = null;
    let lastTime = performance.now();
    let activeTime = 0;
    let isInViewport = true;
    let isPageVisible = typeof document === 'undefined' || !document.hidden;

    const drawCurrentScene = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      activeTime += dt;

      if (gpu) {
        const energy = ambientAudioSource.isActive()
          ? ambientAudioSource.sample(FLUID_AMBIENT_LOBES, activeTime).energy
          : 0;
        gpu.render(activeTime, energy);
        return;
      }
      if (ctx && renderer) {
        renderer.renderFrame(ctx, width, height, dt, activeTime, ambientAudioSource, {
          withBackdrop: false,
        });
      }
    };

    const handleResize = () => {
      const rect = canvas.getBoundingClientRect();
      width = rect.width || canvas.clientWidth || 800;
      height = rect.height || canvas.clientHeight || 260;
      const scale = gpu ? 0.72 : 0.6;
      const targetW = Math.max(1, Math.round(width * scale));
      const targetH = Math.max(1, Math.round(height * scale));

      if (gpu) {
        gpu.resize(targetW, targetH);
      } else if (ctx && renderer) {
        renderer.setLobeCount(computeLobeCount(width));
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
      }

      lastTime = performance.now();
      drawCurrentScene(lastTime);
    };

    const stopLoop = () => {
      if (animationId !== null) {
        cancelAnimationFrame(animationId);
        animationId = null;
      }
    };

    const startLoop = () => {
      if (animationId !== null || !isInViewport || !isPageVisible) return;
      lastTime = performance.now();
      const tick = (now: number) => {
        if (!isInViewport || !isPageVisible) {
          animationId = null;
          return;
        }
        drawCurrentScene(now);
        animationId = requestAnimationFrame(tick);
      };
      animationId = requestAnimationFrame(tick);
    };

    handleResize();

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
      if (isInViewport && isPageVisible) {
        startLoop();
      } else {
        stopLoop();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    startLoop();

    return () => {
      stopLoop();
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      gpu?.dispose();
    };
  }, [mode]);

  return (
    <div
      ref={wrapperRef}
      aria-hidden="true"
      className={cn(
        mode === 'contained'
          ? 'pointer-events-none absolute inset-x-0 bottom-0 z-0 h-[74%] sm:h-[82%]'
          : 'pointer-events-none fixed inset-x-0 bottom-0 z-0 h-[250px] sm:h-[280px]',
        className,
      )}
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
}
