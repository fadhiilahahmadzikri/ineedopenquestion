'use client';

import { useCallback, useEffect, useRef, type MouseEvent, type TouchEvent } from 'react';
import { bindWebglContextLifecycle, cn } from '@/shared/lib/utils';
import { renderApertureBladesCenter } from './aperture-blades-renderer';
import {
  APERTURE_SHOWCASE_TOTAL_SEC,
  APERTURE_SPIN_SEC,
  APERTURE_STATIC_TIME_SEC,
  clamp,
  DEG,
  MAX_EMBLEM_DPR,
  ORB_CYCLE_TOTAL_SEC,
  ORB_STATIC_TIME_SEC,
} from './emblem-math';
import { createForgedBlackCache, drawForgedBlackShellFrame } from './forged-shelter-renderer';
import { renderOrbCenterCanvas2D } from './orb-canvas2d-renderer';
import { disposeOrbWebgl, drawOrbWebglFrame, initOrbWebgl } from './orb-webgl-program';
import { resolveEmblemPixelSize, type ForgedEmblemProps } from './types';

function readPrefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Master emblem pairing Object 1's Forged Obsidian Black brushed stainless steel squircle shelter
 * with a pluggable center object (`orb` chromatic refracting crystal or `aperture` 8-blade ring).
 */
export function ForgedEmblem({
  object = 'orb',
  size = 'lg',
  mode = 'loop',
  playing = true,
  speed = 1,
  interactive = false,
  causticSpill,
  time = null,
  onTimeUpdate,
  label = 'Visual emblem terukir',
  reducedMotionPolicy = 'ignore',
  className,
}: ForgedEmblemProps) {
  const pixelBoxSize = resolveEmblemPixelSize(size);
  const enableCaustic = causticSpill ?? object === 'orb';

  const containerRef = useRef<HTMLDivElement | null>(null);
  const shellCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const object2dCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const orbWebglCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cssFallbackRef = useRef<HTMLDivElement | null>(null);

  const shellCacheRef = useRef<{ size: number; canvas: HTMLCanvasElement } | null>(null);
  const internalTimeRef = useRef<number>(
    typeof time === 'number'
      ? time
      : object === 'orb'
        ? ORB_STATIC_TIME_SEC
        : APERTURE_STATIC_TIME_SEC,
  );
  const lastFrameRef = useRef<number | null>(null);
  const pointerTiltRef = useRef({ targetX: 0, targetY: 0, curX: 0, curY: 0 });
  const redrawRef = useRef<(() => void) | null>(null);
  const propsRef = useRef({
    object,
    mode,
    playing,
    speed,
    interactive,
    causticSpill: enableCaustic,
    time,
    onTimeUpdate,
    reducedMotionPolicy,
  });

  useEffect(() => {
    propsRef.current = {
      object,
      mode,
      playing,
      speed,
      interactive,
      causticSpill: enableCaustic,
      time,
      onTimeUpdate,
      reducedMotionPolicy,
    };
    if (typeof time === 'number') {
      internalTimeRef.current = time;
    }
    redrawRef.current?.();
  }, [object, mode, playing, speed, interactive, enableCaustic, time, onTimeUpdate, reducedMotionPolicy]);

  useEffect(() => {
    const container = containerRef.current;
    const shellCanvas = shellCanvasRef.current;
    const object2dCanvas = object2dCanvasRef.current;
    const orbWebglCanvas = orbWebglCanvasRef.current;
    const cssFallback = cssFallbackRef.current;
    if (!container || !shellCanvas || !object2dCanvas || !orbWebglCanvas) return;

    const shellCtx = shellCanvas.getContext('2d', { alpha: true });
    const object2dCtx = object2dCanvas.getContext('2d', { alpha: true });
    let orbWebgl = object === 'orb' ? initOrbWebgl(orbWebglCanvas) : null;
    let webglContextLost = false;

    const showCssFallback = !shellCtx && !object2dCtx && !orbWebgl;
    if (cssFallback) {
      cssFallback.classList.toggle('hidden', !showCssFallback);
      cssFallback.classList.toggle('flex', showCssFallback);
    }

    const toggleCanvas = (el: HTMLCanvasElement, visible: boolean) => {
      el.classList.toggle('hidden', !visible);
      el.classList.toggle('block', visible);
    };

    const syncActiveLayers = () => {
      const useWebgl = propsRef.current.object === 'orb' && orbWebgl !== null && !webglContextLost;
      toggleCanvas(orbWebglCanvas, useWebgl && !showCssFallback);
      toggleCanvas(object2dCanvas, !useWebgl && !showCssFallback);
      toggleCanvas(shellCanvas, !showCssFallback);
    };
    syncActiveLayers();

    if (showCssFallback) {
      redrawRef.current = null;
      return;
    }

    let pixelSize = pixelBoxSize;
    const syncCanvasDimensions = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, MAX_EMBLEM_DPR);
      const cssDim = Math.max(
        32,
        Math.round(Math.min(rect.width || pixelBoxSize, rect.height || pixelBoxSize)),
      );
      pixelSize = Math.max(64, Math.round(cssDim * dpr));

      for (const c of [shellCanvas, object2dCanvas, orbWebglCanvas]) {
        if (c.width !== pixelSize || c.height !== pixelSize) {
          c.width = pixelSize;
          c.height = pixelSize;
        }
      }
    };

    const drawSnapshot = (nowTimeSec: number, tiltX: number, tiltY: number) => {
      const cfg = propsRef.current;
      const shouldStopForReducedMotion =
        cfg.reducedMotionPolicy === 'stop' && readPrefersReducedMotion();
      const effectiveMode = shouldStopForReducedMotion ? 'static' : cfg.mode;
      const clock =
        effectiveMode === 'static'
          ? (cfg.time ??
            (cfg.object === 'orb' ? ORB_STATIC_TIME_SEC : APERTURE_STATIC_TIME_SEC))
          : nowTimeSec;

      if (shellCtx) {
        if (!shellCacheRef.current || shellCacheRef.current.size !== pixelSize) {
          shellCacheRef.current = {
            size: pixelSize,
            canvas: createForgedBlackCache(pixelSize),
          };
        }
        drawForgedBlackShellFrame(
          shellCtx,
          shellCacheRef.current.canvas,
          pixelSize,
          effectiveMode === 'static' ? 0.55 : clock,
          {
            causticSpill: cfg.causticSpill,
            causticClock: clock,
          },
        );
      }

      if (cfg.object === 'orb') {
        if (orbWebgl && !webglContextLost) {
          drawOrbWebglFrame(
            orbWebgl,
            pixelSize,
            clock,
            tiltX,
            tiltY,
            effectiveMode === 'loop',
          );
        } else if (object2dCtx) {
          renderOrbCenterCanvas2D(object2dCtx, pixelSize, clock, tiltX, tiltY);
        }
      } else if (object2dCtx) {
        renderApertureBladesCenter(
          object2dCtx,
          pixelSize,
          clock,
          tiltX,
          tiltY,
          effectiveMode,
        );
      }
    };

    let rafId: number | null = null;
    let isInViewport = true;
    let isPageVisible = typeof document === 'undefined' || !document.hidden;
    let reducedMotion = readPrefersReducedMotion();

    const shouldAnimate = () => {
      const cfg = propsRef.current;
      const stopForMotion = cfg.reducedMotionPolicy === 'stop' && reducedMotion;
      return (
        cfg.playing &&
        cfg.mode !== 'static' &&
        !stopForMotion &&
        isInViewport &&
        isPageVisible
      );
    };

    const stopLoop = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      lastFrameRef.current = null;
    };

    const tick = (now: number) => {
      if (!shouldAnimate()) {
        stopLoop();
        drawSnapshot(
          internalTimeRef.current,
          pointerTiltRef.current.curX,
          pointerTiltRef.current.curY,
        );
        return;
      }

      const cfg = propsRef.current;
      if (lastFrameRef.current === null) {
        lastFrameRef.current = now;
      }
      const dt = Math.min(0.05, Math.max(0, (now - lastFrameRef.current) / 1000));
      lastFrameRef.current = now;

      const motionScale =
        cfg.reducedMotionPolicy === 'slow' && reducedMotion ? 0.25 : 1;

      if (typeof cfg.time === 'number') {
        internalTimeRef.current = cfg.time;
      } else if (cfg.object === 'orb') {
        internalTimeRef.current =
          (internalTimeRef.current + dt * cfg.speed * motionScale) % ORB_CYCLE_TOTAL_SEC;
      } else {
        const period =
          cfg.mode === 'loop' ? APERTURE_SPIN_SEC * 2 : APERTURE_SHOWCASE_TOTAL_SEC;
        internalTimeRef.current = (internalTimeRef.current + dt * cfg.speed * motionScale) % period;
      }

      if (cfg.onTimeUpdate) {
        cfg.onTimeUpdate(internalTimeRef.current);
      }

      const pt = pointerTiltRef.current;
      const targetX = cfg.interactive ? pt.targetX : 0;
      const targetY = cfg.interactive ? pt.targetY : 0;
      pt.curX += (targetX - pt.curX) * Math.min(1, dt * 9);
      pt.curY += (targetY - pt.curY) * Math.min(1, dt * 9);

      drawSnapshot(internalTimeRef.current, pt.curX, pt.curY);
      rafId = requestAnimationFrame(tick);
    };

    const startOrRenderOnce = () => {
      syncCanvasDimensions();
      drawSnapshot(
        internalTimeRef.current,
        pointerTiltRef.current.curX,
        pointerTiltRef.current.curY,
      );
      if (shouldAnimate()) {
        if (rafId === null) {
          lastFrameRef.current = null;
          rafId = requestAnimationFrame(tick);
        }
      } else {
        stopLoop();
      }
    };

    redrawRef.current = () => {
      syncActiveLayers();
      drawSnapshot(
        internalTimeRef.current,
        pointerTiltRef.current.curX,
        pointerTiltRef.current.curY,
      );
    };

    startOrRenderOnce();

    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => startOrRenderOnce())
        : null;
    ro?.observe(container);

    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              const entry = entries[0];
              if (!entry) return;
              isInViewport = entry.isIntersecting;
              startOrRenderOnce();
            },
            { threshold: 0.02 },
          )
        : null;
    io?.observe(container);

    const handleVisibilityChange = () => {
      isPageVisible = !document.hidden;
      startOrRenderOnce();
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    const motionMq =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)')
        : null;
    const handleMotionChange = (event: MediaQueryListEvent) => {
      reducedMotion = event.matches;
      startOrRenderOnce();
    };
    motionMq?.addEventListener?.('change', handleMotionChange);

    const unbindOrbWebgl = bindWebglContextLifecycle(orbWebglCanvas, {
      onLost: () => {
        webglContextLost = true;
        syncActiveLayers();
        drawSnapshot(
          internalTimeRef.current,
          pointerTiltRef.current.curX,
          pointerTiltRef.current.curY,
        );
      },
      onRestored: () => {
        if (propsRef.current.object !== 'orb') return;
        orbWebgl = initOrbWebgl(orbWebglCanvas);
        webglContextLost = orbWebgl === null;
        syncActiveLayers();
        startOrRenderOnce();
      },
    });

    return () => {
      redrawRef.current = null;
      stopLoop();
      ro?.disconnect();
      io?.disconnect();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      motionMq?.removeEventListener?.('change', handleMotionChange);
      unbindOrbWebgl();
      if (orbWebgl) {
        disposeOrbWebgl(orbWebgl);
        orbWebgl = null;
      }
    };
  }, [object, mode, playing, speed, pixelBoxSize]);

  const handlePointerMove = useCallback(
    (event: MouseEvent<HTMLDivElement> | TouchEvent<HTMLDivElement>) => {
      if (!propsRef.current.interactive || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const touch = 'touches' in event ? event.touches[0] : undefined;
      const clientX = touch ? touch.clientX : (event as MouseEvent).clientX;
      const clientY = touch ? touch.clientY : (event as MouseEvent).clientY;
      if (!rect.width || !rect.height) return;
      const nx = ((clientX - rect.left) / rect.width - 0.5) * 2;
      const ny = ((clientY - rect.top) / rect.height - 0.5) * 2;
      const maxYaw = propsRef.current.object === 'orb' ? 24 : 14;
      const maxPitch = propsRef.current.object === 'orb' ? 20 : 12;
      pointerTiltRef.current.targetY = clamp(nx, -1, 1) * maxYaw * DEG;
      pointerTiltRef.current.targetX = clamp(ny, -1, 1) * maxPitch * DEG;
    },
    [],
  );

  const handlePointerLeave = useCallback(() => {
    pointerTiltRef.current.targetX = 0;
    pointerTiltRef.current.targetY = 0;
  }, []);

  return (
    <div
      ref={containerRef}
      data-slot="forged-emblem"
      data-object={object}
      data-mode={mode}
      role="img"
      aria-label={label}
      onMouseMove={handlePointerMove}
      onMouseLeave={handlePointerLeave}
      onTouchMove={handlePointerMove}
      onTouchEnd={handlePointerLeave}
      style={{ width: pixelBoxSize, height: pixelBoxSize }}
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center select-none',
        className,
      )}
    >
      {/* Layer 1: Canonical Object 1 Forged Obsidian Black Squircle Shelter (transparent outside silhouette) */}
      <canvas
        ref={shellCanvasRef}
        data-layer="forged-shelter"
        aria-hidden="true"
        className="pointer-events-none block h-full w-full"
      />

      {/* Layer 2A: Shell-free WebGL1 Crystal Orb (when object="orb" and WebGL is active) */}
      <canvas
        ref={orbWebglCanvasRef}
        data-layer="orb-webgl"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 block h-full w-full"
      />

      {/* Layer 2B: Canvas 2D Crystal Orb fallback or Kinetic Aperture 8-blade ring */}
      <canvas
        ref={object2dCanvasRef}
        data-layer="object-2d"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 block h-full w-full"
      />

      {/* Progressive CSS fallback when neither Canvas 2D nor WebGL contexts are available (e.g., jsdom) */}
      <div
        ref={cssFallbackRef}
        data-slot="forged-emblem-fallback"
        aria-hidden="true"
        className="pointer-events-none absolute inset-[5.8%] hidden items-center justify-center rounded-[24%] bg-[linear-gradient(145deg,#121418_0%,#050608_55%,#000001_100%)] shadow-[inset_0_1px_0_rgba(240,245,252,0.34),inset_0_-1px_0_rgba(255,255,255,0.08),0_10px_28px_rgba(0,0,0,0.28)]"
      >
        <span className="size-[62%] rounded-full bg-[radial-gradient(circle_at_72%_28%,rgba(255,255,255,0.85)_0%,rgba(255,255,255,0.16)_28%,rgba(12,14,18,0.96)_62%,#020203_100%)] shadow-[0_8px_16px_-2px_rgba(240,246,255,0.35)]" />
      </div>
    </div>
  );
}
