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

/**
 * Container-scoped GPU/Canvas overlay for standard block hold-to-action cards or items.
 * Stays inactive and pointer-transparent while idle; awakens smoothly on hold and wave burst.
 */
export function HoldDistortionOverlay({ subscribe, className }: HoldDistortionOverlayProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ringRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    const ring = ringRef.current;
    if (!container || !canvas) return;

    const renderer = new HoldDistortionRenderer(canvas);

    const draw = (snapshot: HoldDistortionSnapshot) => {
      if (snapshot.state === 'idle') {
        canvas.classList.add('opacity-0');
        if (ring) {
          ring.classList.add('opacity-0');
        }
        renderer.render(snapshot, container.clientWidth || 1, container.clientHeight || 1, isDarkThemeActive());
        return;
      }

      canvas.classList.remove('opacity-0');
      const rect = container.getBoundingClientRect();
      const w = rect.width || container.clientWidth || 320;
      const h = rect.height || container.clientHeight || 72;
      renderer.render(snapshot, w, h, isDarkThemeActive());

      if (ring) {
        ring.classList.remove('opacity-0');
        ring.style.setProperty('--hold-origin-x', `${(snapshot.originX * 100).toFixed(2)}%`);
        ring.style.setProperty('--hold-origin-y', `${(snapshot.originY * 100).toFixed(2)}%`);
        ring.style.setProperty('--hold-progress', snapshot.progress.toFixed(4));
        ring.style.setProperty('--hold-wave', snapshot.waveProgress.toFixed(4));
        ring.dataset.holdState = snapshot.state;
      }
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
        ref={canvasRef}
        className="pointer-events-none size-full opacity-0 transition-opacity duration-150"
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

interface HoldDistortionTableStageProps {
  children: ReactNode;
  className?: string;
}

/**
 * Table-safe overlay stage that renders hold-to-action chromatic waves over HTML `<tr>` rows
 * without injecting invalid non-table elements inside `<tr>` or clipping at `<td>` seams.
 */
export function HoldDistortionTableStage({ children, className }: HoldDistortionTableStageProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const layerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ringRef = useRef<HTMLSpanElement | null>(null);
  const rendererRef = useRef<HoldDistortionRenderer | null>(null);
  const activeSourceRef = useRef<string | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const renderer = new HoldDistortionRenderer(canvas);
    rendererRef.current = renderer;
    return () => {
      renderer.destroy();
      rendererRef.current = null;
    };
  }, []);

  const hideLayer = useCallback(() => {
    const layer = layerRef.current;
    if (layer) {
      layer.classList.add('opacity-0');
    }
    const ring = ringRef.current;
    if (ring) {
      ring.classList.add('opacity-0');
      ring.removeAttribute('data-hold-state');
    }
  }, []);

  const publish = useCallback(
    (sourceId: string, snapshot: HoldDistortionSnapshot) => {
      activeSourceRef.current = sourceId;
      const stage = stageRef.current;
      const layer = layerRef.current;
      const renderer = rendererRef.current;
      const ring = ringRef.current;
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
      layer.classList.remove('opacity-0');

      renderer.render(snapshot, w, h, isDarkThemeActive());

      if (ring) {
        ring.classList.remove('opacity-0');
        ring.style.setProperty('--hold-origin-x', `${(snapshot.originX * 100).toFixed(2)}%`);
        ring.style.setProperty('--hold-origin-y', `${(snapshot.originY * 100).toFixed(2)}%`);
        ring.style.setProperty('--hold-progress', snapshot.progress.toFixed(4));
        ring.style.setProperty('--hold-wave', snapshot.waveProgress.toFixed(4));
        ring.dataset.holdState = snapshot.state;
      }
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
        className={cn('relative w-full overflow-hidden rounded-xl', className)}
      >
        {children}
        <div
          ref={layerRef}
          aria-hidden="true"
          className="pointer-events-none absolute top-0 left-0 z-[15] overflow-hidden opacity-0 transition-opacity duration-150"
        >
          <canvas ref={canvasRef} className="pointer-events-none size-full" />
          <span
            ref={ringRef}
            className="hold-distortion-css-ring pointer-events-none absolute inset-0 opacity-0"
          />
        </div>
      </div>
    </HoldDistortionStageContext.Provider>
  );
}
