'use client';

import { useEffect, useRef } from 'react';
import { cn } from '@/shared/lib/utils';
import {
  AmbientAudioSource,
  FluidWaveRenderer,
  computeFluidCanvasSize,
  type FluidPointerState,
  type FluidWaveTone,
} from '@/shared/lib/voice';

interface FluidAmbientCoverProps {
  audioSource?: AmbientAudioSource | null;
  interactive?: boolean;
  tone?: FluidWaveTone;
  onTogglePlay?: () => void;
  ariaLabel?: string;
  overlayLabel?: string;
  className?: string;
}

const DEFAULT_IDLE_SOURCE = new AmbientAudioSource();
const MAX_COVER_BUFFER_PX = 96;
const IDLE_FRAME_INTERVAL_MS = 50;

export function FluidAmbientCover({
  audioSource,
  interactive = false,
  tone = 'cobalt',
  onTogglePlay,
  ariaLabel = 'Kendalikan pemutaran audio',
  overlayLabel,
  className,
}: FluidAmbientCoverProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef<FluidPointerState>({ x: 0.5, active: false });
  const pulseRef = useRef(0);
  const sourceRef = useRef<AmbientAudioSource>(audioSource ?? DEFAULT_IDLE_SOURCE);
  const toneRef = useRef<FluidWaveTone>(tone);
  const wakeRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    sourceRef.current = audioSource ?? DEFAULT_IDLE_SOURCE;
    toneRef.current = tone;
    wakeRef.current?.();
  }, [audioSource, tone]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let bufferW = MAX_COVER_BUFFER_PX;
    let bufferH = MAX_COVER_BUFFER_PX;
    const renderer = new FluidWaveRenderer(11, 10);

    let animationId: number | null = null;
    let lastDrawTime = performance.now();
    let isInViewport = true;
    let isPageVisible = typeof document === 'undefined' || !document.hidden;

    const drawFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastDrawTime) / 1000));
      lastDrawTime = now;
      const t = now / 1000;

      if (pulseRef.current > 0.001) {
        pulseRef.current *= Math.pow(0.06, dt);
      } else {
        pulseRef.current = 0;
      }

      renderer.renderFrame(ctx, bufferW, bufferH, dt, t, sourceRef.current, {
        withBackdrop: true,
        tone: toneRef.current,
        baseLiftRatio: 0.22,
        crestScale: 1.25,
        pointer: pointerRef.current,
        pulseEnergy: pulseRef.current,
      });
    };

    const handleResize = () => {
      const rect = canvas.getBoundingClientRect();
      const logicalW = rect.width || canvas.clientWidth || 128;
      const logicalH = rect.height || canvas.clientHeight || 112;
      const sized = computeFluidCanvasSize(
        logicalW,
        logicalH,
        MAX_COVER_BUFFER_PX,
        MAX_COVER_BUFFER_PX,
        48,
        48,
      );
      bufferW = sized.width;
      bufferH = sized.height;
      if (canvas.width !== bufferW || canvas.height !== bufferH) {
        canvas.width = bufferW;
        canvas.height = bufferH;
      }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      drawFrame(performance.now());
    };

    const stopLoop = () => {
      if (animationId !== null) {
        cancelAnimationFrame(animationId);
        animationId = null;
      }
    };

    const startLoop = () => {
      if (animationId !== null || !isInViewport || !isPageVisible) return;
      lastDrawTime = performance.now();
      const tick = (now: number) => {
        if (!isInViewport || !isPageVisible) {
          animationId = null;
          return;
        }
        const isHot =
          sourceRef.current.isActive() ||
          pointerRef.current.active ||
          pulseRef.current > 0.01;
        if (isHot || now - lastDrawTime >= IDLE_FRAME_INTERVAL_MS) {
          drawFrame(now);
        }
        animationId = requestAnimationFrame(tick);
      };
      animationId = requestAnimationFrame(tick);
    };

    wakeRef.current = () => {
      if (isInViewport && isPageVisible) {
        drawFrame(performance.now());
        startLoop();
      }
    };

    handleResize();

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    resizeObserver?.observe(canvas);

    const intersectionObserver =
      typeof IntersectionObserver !== 'undefined'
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
    intersectionObserver?.observe(canvas);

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
      wakeRef.current = null;
      stopLoop();
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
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
    wakeRef.current?.();
  };

  const backdropBgClass = tone === 'obsidian' ? 'bg-[#090b10]' : 'bg-[#1A2EE8]';
  const labelShadowClass =
    tone === 'obsidian'
      ? 'drop-shadow-[0_2px_16px_rgba(0,0,0,0.7)]'
      : 'drop-shadow-[0_2px_16px_rgba(10,20,96,0.45)]';

  const overlayNode = overlayLabel ? (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 flex items-center justify-center select-none"
    >
      <span
        className={cn(
          'font-sans text-5xl font-bold tracking-tighter text-white/90 tabular-nums sm:text-6xl',
          labelShadowClass,
        )}
      >
        {overlayLabel}
      </span>
    </span>
  ) : null;

  if (!interactive) {
    return (
      <div
        aria-hidden="true"
        data-tone={tone}
        className={cn('relative shrink-0 overflow-hidden rounded-xl', backdropBgClass, className)}
      >
        <canvas ref={canvasRef} className="block size-full" />
        {overlayNode}
      </div>
    );
  }

  return (
    <button
      type="button"
      data-tone={tone}
      aria-label={ariaLabel}
      onClick={() => {
        pulseRef.current = 1;
        wakeRef.current?.();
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
        'relative shrink-0 cursor-pointer overflow-hidden rounded-xl select-none outline-none focus-visible:ring-3 focus-visible:ring-ring',
        backdropBgClass,
        className,
      )}
    >
      <canvas ref={canvasRef} className="block size-full" />
      {overlayNode}
    </button>
  );
}
