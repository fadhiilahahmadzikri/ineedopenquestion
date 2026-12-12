'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
} from 'react';
import type {
  HoldDistortionListener,
  HoldDistortionSnapshot,
  HoldDistortionStageBridge,
} from '@/shared/lib/hooks';
import { cn } from '@/shared/lib/utils';
import { HoldDistortionRenderer } from './distortion-renderer';

type SubscribeDistortionFn = (listener: HoldDistortionListener) => () => void;

interface HoldDistortionOverlayProps {
  subscribe: SubscribeDistortionFn;
  className?: string;
}

function isDarkThemeActive(): boolean {
  if (typeof document === 'undefined') return true;
  return document.documentElement.classList.contains('dark');
}

function applyHoldRingSnapshot(ring: HTMLSpanElement | null, snapshot: HoldDistortionSnapshot): void {
  if (!ring) return;
  if (snapshot.state === 'idle') {
    ring.classList.add('opacity-0');
    ring.removeAttribute('data-hold-state');
    return;
  }
  ring.classList.remove('opacity-0');
  ring.style.setProperty('--hold-origin-x', `${(snapshot.originX * 100).toFixed(2)}%`);
  ring.style.setProperty('--hold-origin-y', `${(snapshot.originY * 100).toFixed(2)}%`);
  ring.style.setProperty('--hold-progress', snapshot.progress.toFixed(4));
  ring.style.setProperty('--hold-wave', snapshot.waveProgress.toFixed(4));
  ring.dataset.holdState = snapshot.state;
}

/**
 * Container-scoped GPU/Canvas overlay for standalone hold-to-action blocks.
 * Uses lazy initialization and dedicated WebGL + Canvas 2D surfaces so lost WebGL
 * contexts never show a broken canvas icon.
 */
export function HoldDistortionOverlay({ subscribe, className }: HoldDistortionOverlayProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const webglCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fallbackCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const ringRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    const webglCanvas = webglCanvasRef.current;
    const fallbackCanvas = fallbackCanvasRef.current;
    if (!container || !webglCanvas) return;

    const renderer = new HoldDistortionRenderer({ webglCanvas, fallbackCanvas });

    const draw = (snapshot: HoldDistortionSnapshot) => {
      if (snapshot.state === 'idle') {
        webglCanvas.classList.add('opacity-0');
        fallbackCanvas?.classList.add('opacity-0');
        applyHoldRingSnapshot(ringRef.current, snapshot);
        renderer.render(snapshot, container.clientWidth || 1, container.clientHeight || 1, isDarkThemeActive());
        return;
      }

      const rect = container.getBoundingClientRect();
      const w = rect.width || container.clientWidth || 320;
      const h = rect.height || container.clientHeight || 72;
      renderer.render(snapshot, w, h, isDarkThemeActive());
      webglCanvas.classList.remove('opacity-0');
      fallbackCanvas?.classList.remove('opacity-0');
      applyHoldRingSnapshot(ringRef.current, snapshot);
    };

    const unsubscribe = subscribe(draw);
    return () => {
      unsubscribe();
      renderer.destroy();
    };
  }, [subscribe]);

  return (
    <div
      ref={containerRef}
      data-slot="hold-distortion-overlay"
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute inset-0 z-[1] overflow-hidden rounded-[inherit]',
        className,
      )}
    >
      <canvas
        ref={webglCanvasRef}
        className="pointer-events-none size-full opacity-0 transition-opacity duration-150"
      />
      <canvas
        ref={fallbackCanvasRef}
        className="pointer-events-none absolute inset-0 hidden size-full opacity-0 transition-opacity duration-150"
      />
      <span
        ref={ringRef}
        className="hold-distortion-css-ring pointer-events-none absolute inset-0 opacity-0"
      />
    </div>
  );
}

const HoldDistortionStageContext = createContext<HoldDistortionStageBridge | null>(null);

export function useOptionalHoldDistortionStage(): HoldDistortionStageBridge | null {
  return useContext(HoldDistortionStageContext);
}

interface HoldDistortionStageProps {
  children: ReactNode;
  className?: string;
}

/**
 * Shared single-surface overlay stage for long lists and tables (`<table>` or grouped block lists).
 * Shares 1 lazy renderer across all child rows so large lists never exhaust browser WebGL quotas.
 */
export function HoldDistortionStage({ children, className }: HoldDistortionStageProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const layerRef = useRef<HTMLDivElement | null>(null);
  const webglCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fallbackCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const ringRef = useRef<HTMLSpanElement | null>(null);
  const rendererRef = useRef<HoldDistortionRenderer | null>(null);
  const activeSourceRef = useRef<string | null>(null);

  useEffect(() => {
    const webglCanvas = webglCanvasRef.current;
    if (!webglCanvas) return;
    const renderer = new HoldDistortionRenderer({
      webglCanvas,
      fallbackCanvas: fallbackCanvasRef.current,
    });
    rendererRef.current = renderer;
    return () => {
      renderer.destroy();
      rendererRef.current = null;
    };
  }, []);

  const hideLayer = useCallback(() => {
    layerRef.current?.classList.add('opacity-0');
    applyHoldRingSnapshot(ringRef.current, {
      state: 'idle',
      progress: 0,
      waveProgress: 0,
      originX: 0.5,
      originY: 0.5,
      waveEpoch: 0,
      targetEl: null,
    });
  }, []);

  const publish = useCallback(
    (sourceId: string, snapshot: HoldDistortionSnapshot) => {
      activeSourceRef.current = sourceId;
      const stage = stageRef.current;
      const layer = layerRef.current;
      const renderer = rendererRef.current;
      if (!stage || !layer || !renderer) return;

      if (snapshot.state === 'idle' || !snapshot.targetEl) {
        hideLayer();
        renderer.render(snapshot, 1, 1, isDarkThemeActive());
        return;
      }

      const stageRect = stage.getBoundingClientRect();
      const targetRect = snapshot.targetEl.getBoundingClientRect();
      const w = Math.max(1, targetRect.width || snapshot.targetEl.clientWidth || 320);
      const h = Math.max(1, targetRect.height || snapshot.targetEl.clientHeight || 64);
      const top = targetRect.top - stageRect.top;
      const left = targetRect.left - stageRect.left;

      layer.style.transform = `translate3d(${left.toFixed(1)}px, ${top.toFixed(1)}px, 0)`;
      layer.style.width = `${w.toFixed(1)}px`;
      layer.style.height = `${h.toFixed(1)}px`;

      renderer.render(snapshot, w, h, isDarkThemeActive());
      layer.classList.remove('opacity-0');
      applyHoldRingSnapshot(ringRef.current, snapshot);
    },
    [hideLayer],
  );

  const clear = useCallback(
    (sourceId: string) => {
      if (activeSourceRef.current && activeSourceRef.current !== sourceId) return;
      activeSourceRef.current = null;
      hideLayer();
    },
    [hideLayer],
  );

  const bridge = useMemo<HoldDistortionStageBridge>(
    () => ({ publish, clear }),
    [clear, publish],
  );

  return (
    <HoldDistortionStageContext.Provider value={bridge}>
      <div
        ref={stageRef}
        data-slot="hold-distortion-stage"
        className={cn('relative w-full rounded-xl', className)}
      >
        {children}
        <div
          ref={layerRef}
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-0 z-[15] overflow-hidden opacity-0 transition-opacity duration-150"
        >
          <canvas ref={webglCanvasRef} className="pointer-events-none size-full" />
          <canvas
            ref={fallbackCanvasRef}
            className="pointer-events-none absolute inset-0 hidden size-full"
          />
          <span
            ref={ringRef}
            className="hold-distortion-css-ring pointer-events-none absolute inset-0 opacity-0"
          />
        </div>
      </div>
    </HoldDistortionStageContext.Provider>
  );
}

export const HoldDistortionTableStage = HoldDistortionStage;
