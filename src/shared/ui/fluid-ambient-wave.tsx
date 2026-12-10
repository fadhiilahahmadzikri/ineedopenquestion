'use client';

import { useEffect, useRef } from 'react';
import { cn } from '@/shared/lib/utils';
import {
  FLUID_AMBIENT_LOBES,
  FluidWaveRenderer,
  ambientAudioSource,
  computeFluidCanvasSize,
} from '@/shared/lib/voice';

const MAX_WAVE_BUFFER_W = 460;
const MAX_WAVE_BUFFER_H = 170;

function computeLobeCount(width: number): number {
  return Math.max(FLUID_AMBIENT_LOBES, Math.min(25, Math.round(width / 22)));
}

interface FluidAmbientWaveProps {
  mode?: 'fixed' | 'contained';
  className?: string;
}

/**
 * Uncaged cobalt-to-pastel-cyan volumetric smoky wave emerging from `#060911`.
 * Renders into a capped low-res buffer (`<= 460x170`) with CSS bilinear upscaling
 * so 22 smoke plumes + GPU blur run smoothly across Android and Desktop Web.
 */
export function FluidAmbientWave({ mode = 'fixed', className }: FluidAmbientWaveProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;
    if (!wrapper || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let bufferW = 360;
    let bufferH = 140;
    const renderer = new FluidWaveRenderer(computeLobeCount(bufferW), 22);

    let animationId: number | null = null;
    let lastTime = performance.now();
    let activeTime = 0;
    let isInViewport = true;
    let isPageVisible = typeof document === 'undefined' || !document.hidden;

    const drawCurrentScene = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      activeTime += dt;

      renderer.renderFrame(ctx, bufferW, bufferH, dt, activeTime, ambientAudioSource, {
        withBackdrop: false,
      });
    };

    const handleResize = () => {
      const rect = canvas.getBoundingClientRect();
      const logicalW = rect.width || canvas.clientWidth || 800;
      const logicalH = rect.height || canvas.clientHeight || 260;
      const sized = computeFluidCanvasSize(
        logicalW,
        logicalH,
        MAX_WAVE_BUFFER_W,
        MAX_WAVE_BUFFER_H,
        200,
        80,
      );
      bufferW = sized.width;
      bufferH = sized.height;
      renderer.setLobeCount(computeLobeCount(bufferW));
      if (canvas.width !== bufferW || canvas.height !== bufferH) {
        canvas.width = bufferW;
        canvas.height = bufferH;
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);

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
    };
  }, [mode]);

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
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
}
