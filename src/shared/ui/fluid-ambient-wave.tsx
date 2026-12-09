'use client';

import { useEffect, useRef } from 'react';
import { cn } from '@/shared/lib/utils';
import { FLUID_AMBIENT_LOBES, FluidWaveRenderer, ambientAudioSource } from '@/shared/lib/voice';

function computeLobeCount(width: number): number {
  return Math.max(FLUID_AMBIENT_LOBES, Math.min(29, Math.round(width / 44)));
}

interface FluidAmbientWaveProps {
  mode?: 'fixed' | 'contained';
  className?: string;
}

/**
 * Uncaged cobalt-to-pastel-cyan fluid wave & blurred smoke mist emerging from `#060911`.
 * Supports viewport-fixed interview backgrounds and contained hero showcases.
 */
export function FluidAmbientWave({ mode = 'fixed', className }: FluidAmbientWaveProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 800;
    let height = 260;
    const renderer = new FluidWaveRenderer(computeLobeCount(width), 22);

    const reducedMotion =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    let animationId: number | null = null;
    let lastTime = performance.now();

    const drawCurrentScene = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const t = (now / 1000) * (reducedMotion ? 0.55 : 1);

      renderer.renderFrame(ctx, width, height, dt, t, ambientAudioSource, {
        withBackdrop: false,
      });
    };

    const handleResize = () => {
      const rect = canvas.getBoundingClientRect();
      width = rect.width || canvas.clientWidth || 800;
      height = rect.height || canvas.clientHeight || 260;
      renderer.setLobeCount(computeLobeCount(width));
      const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2);
      const targetW = Math.round(width * dpr);
      const targetH = Math.round(height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawCurrentScene(performance.now());
    };

    handleResize();
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    resizeObserver?.observe(canvas);

    const tick = (now: number) => {
      drawCurrentScene(now);
      animationId = requestAnimationFrame(tick);
    };

    animationId = requestAnimationFrame(tick);

    return () => {
      if (animationId !== null) {
        cancelAnimationFrame(animationId);
      }
      resizeObserver?.disconnect();
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className={cn(
        mode === 'contained'
          ? 'pointer-events-none absolute inset-x-0 bottom-0 z-0 h-[70%] sm:h-[78%]'
          : 'pointer-events-none fixed inset-x-0 bottom-0 z-0 h-[250px] sm:h-[280px]',
        className,
      )}
      style={{
        maskImage:
          'linear-gradient(to bottom, transparent 0%, rgba(0, 0, 0, 0.08) 12%, rgba(0, 0, 0, 0.34) 26%, rgba(0, 0, 0, 0.72) 42%, rgba(0, 0, 0, 0.94) 56%, black 70%)',
        WebkitMaskImage:
          'linear-gradient(to bottom, transparent 0%, rgba(0, 0, 0, 0.08) 12%, rgba(0, 0, 0, 0.34) 26%, rgba(0, 0, 0, 0.72) 42%, rgba(0, 0, 0, 0.94) 56%, black 70%)',
      }}
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
}
