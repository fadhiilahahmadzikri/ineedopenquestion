'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { DASHBOARD_DITHER_CONFIG } from '@/shared/config';
import { cn } from '@/shared/lib/utils';
import { renderDitherFieldToCanvas } from '../lib/canvas-dither-renderer';
import { executeGenerateTextureMatrix } from '../model/generate-texture-matrix';
import type {
  DashboardDitherConfig,
  DitherRenderMetrics,
  DitherThemeMode,
} from '../model/types';

interface DitherBackgroundProps {
  config: DashboardDitherConfig;
  mode: DitherThemeMode;
  transparentBackground?: boolean;
  className?: string;
  onRenderMetrics?: (metrics: DitherRenderMetrics) => void;
}

const DEFAULT_BOX = { width: 1280, height: 720 };

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return reduced;
}

/**
 * Full-bleed Canvas2D surface rendering procedural OKLCH dithering fields
 * with responsive ResizeObserver sizing and reduced-motion-safe shimmer animation.
 */
export function DitherBackground({
  config,
  mode,
  transparentBackground = false,
  className,
  onRenderMetrics,
}: DitherBackgroundProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [dimensions, setDimensions] = useState(DEFAULT_BOX);
  const [animPhase, setAnimPhase] = useState(0);
  const prefersReducedMotion = usePrefersReducedMotion();

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width >= 16 && rect.height >= 16) {
        const w = Math.round(rect.width);
        const h = Math.round(rect.height);
        setDimensions((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
      }
    };

    updateSize();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const shouldAnimate = config.animated && !prefersReducedMotion;

  useEffect(() => {
    if (!shouldAnimate) return;
    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined') {
        if (document.hidden) return;
        if (transparentBackground && document.querySelector('[role="dialog"]') !== null) return;
      }
      setAnimPhase((prev) => prev + DASHBOARD_DITHER_CONFIG.ANIMATION_PHASE_STEP);
    }, DASHBOARD_DITHER_CONFIG.ANIMATION_FRAME_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [shouldAnimate, transparentBackground]);

  const field = useMemo(
    () => executeGenerateTextureMatrix(dimensions.width, dimensions.height, config),
    [dimensions.width, dimensions.height, config],
  );

  useEffect(() => {
    onRenderMetrics?.({
      computeMs: field.computeMs,
      cols: field.cols,
      rows: field.rows,
      totalCells: field.totalCells,
      canvasHeight: dimensions.height,
    });
  }, [field.computeMs, field.cols, field.rows, field.totalCells, dimensions.height, onRenderMetrics]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1;
    renderDitherFieldToCanvas(canvas, field, {
      config,
      mode,
      animPhase: shouldAnimate ? animPhase : 0,
      transparentBackground,
      dpr,
    });
  }, [field, config, mode, shouldAnimate, animPhase, transparentBackground]);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={cn('pointer-events-none overflow-hidden select-none', className)}
    >
      <canvas
        ref={canvasRef}
        className="block h-full w-full"
        style={{ imageRendering: 'pixelated' }}
      />
    </div>
  );
}
