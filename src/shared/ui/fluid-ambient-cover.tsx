'use client';

import { useEffect, useRef } from 'react';
import { cn } from '@/shared/lib/utils';
import {
  AmbientAudioSource,
  FluidWaveRenderer,
  type FluidPointerState,
} from '@/shared/lib/voice';

interface FluidAmbientCoverProps {
  audioSource?: AmbientAudioSource | null;
  interactive?: boolean;
  onTogglePlay?: () => void;
  ariaLabel?: string;
  overlayLabel?: string;
  className?: string;
}

const DEFAULT_IDLE_SOURCE = new AmbientAudioSource();

export function FluidAmbientCover({
  audioSource,
  interactive = false,
  onTogglePlay,
  ariaLabel = 'Kendalikan pemutaran audio',
  overlayLabel,
  className,
}: FluidAmbientCoverProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef<FluidPointerState>({ x: 0.5, active: false });
  const pulseRef = useRef(0);
  const sourceRef = useRef<AmbientAudioSource>(audioSource ?? DEFAULT_IDLE_SOURCE);

  useEffect(() => {
    sourceRef.current = audioSource ?? DEFAULT_IDLE_SOURCE;
  }, [audioSource]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 136;
    let height = 136;
    const renderer = new FluidWaveRenderer(11, 18);
    const reducedMotion =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    let animationId: number | null = null;
    let lastTime = performance.now();

    const drawFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const t = (now / 1000) * (reducedMotion ? 0.55 : 1);

      if (pulseRef.current > 0.001) {
        pulseRef.current *= Math.pow(0.06, dt);
      } else {
        pulseRef.current = 0;
      }

      renderer.renderFrame(ctx, width, height, dt, t, sourceRef.current, {
        withBackdrop: true,
        baseLiftRatio: 0.22,
        crestScale: 1.25,
        pointer: pointerRef.current,
        pulseEnergy: pulseRef.current,
      });
    };

    const handleResize = () => {
      const rect = canvas.getBoundingClientRect();
      width = rect.width || canvas.clientWidth || 136;
      height = rect.height || canvas.clientHeight || 136;
      const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2);
      const targetW = Math.round(width * dpr);
      const targetH = Math.round(height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawFrame(performance.now());
    };

    handleResize();
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    resizeObserver?.observe(canvas);

    const tick = (now: number) => {
      drawFrame(now);
      animationId = requestAnimationFrame(tick);
    };
    animationId = requestAnimationFrame(tick);

    return () => {
      if (animationId !== null) cancelAnimationFrame(animationId);
      resizeObserver?.disconnect();
    };
  }, []);

  const updatePointer = (clientX: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    pointerRef.current = {
      x: Math.min(1, Math.max(0, (clientX - rect.left) / rect.width)),
      active: true,
    };
  };

  const overlayNode = overlayLabel ? (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 flex items-center justify-center select-none"
    >
      <span className="font-sans text-5xl font-bold tracking-tighter text-white/90 tabular-nums drop-shadow-[0_2px_16px_rgba(10,20,96,0.45)] sm:text-6xl">
        {overlayLabel}
      </span>
    </span>
  ) : null;

  if (!interactive) {
    return (
      <div
        aria-hidden="true"
        className={cn('relative shrink-0 overflow-hidden rounded-xl bg-[#1A2EE8]', className)}
      >
        <canvas ref={canvasRef} className="block size-full" />
        {overlayNode}
      </div>
    );
  }

  return (
    <button
      type="button"
      aria-label={ariaLabel}
      onClick={() => {
        pulseRef.current = 1;
        onTogglePlay?.();
      }}
      onMouseMove={(e) => updatePointer(e.clientX)}
      onMouseLeave={() => {
        pointerRef.current = { x: 0.5, active: false };
      }}
      onTouchMove={(e) => {
        if (e.touches[0]) updatePointer(e.touches[0].clientX);
      }}
      onTouchEnd={() => {
        pointerRef.current = { x: 0.5, active: false };
      }}
      className={cn(
        'relative shrink-0 cursor-pointer overflow-hidden rounded-xl bg-[#1A2EE8] select-none outline-none focus-visible:ring-3 focus-visible:ring-ring',
        className,
      )}
    >
      <canvas ref={canvasRef} className="block size-full" />
      {overlayNode}
    </button>
  );
}
