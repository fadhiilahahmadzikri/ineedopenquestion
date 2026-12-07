'use client';

import { useEffect, useRef } from 'react';

interface WaveformProps {
  levels: number[];
}

const DEFAULT_BAR_COUNT = 24;
const IDLE_BARS = Array.from({ length: DEFAULT_BAR_COUNT }, () => 0.08);

export function Waveform({ levels }: WaveformProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const targetLevelsRef = useRef<number[]>(IDLE_BARS);
  const renderedLevelsRef = useRef<number[]>([...IDLE_BARS]);

  useEffect(() => {
    targetLevelsRef.current = levels.length > 0 ? levels : IDLE_BARS;
  }, [levels]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let width = canvas.clientWidth || 260;
    let height = canvas.clientHeight || 48;

    const syncSize = () => {
      const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
      width = canvas.clientWidth || 260;
      height = canvas.clientHeight || 48;
      const targetW = Math.round(width * dpr);
      const targetH = Math.round(height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      return dpr;
    };

    const observer =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            syncSize();
          })
        : null;
    observer?.observe(canvas);

    let rafId = 0;

    const drawFrame = () => {
      const dpr = syncSize();
      const target = targetLevelsRef.current;
      const count = target.length;
      if (renderedLevelsRef.current.length !== count) {
        renderedLevelsRef.current = new Array<number>(count).fill(0.08);
      }

      const rendered = renderedLevelsRef.current;
      const ease = reducedMotion ? 1 : 0.32;
      for (let i = 0; i < count; i++) {
        const dest = target[i] ?? 0.08;
        const cur = rendered[i] ?? 0.08;
        rendered[i] = cur + (dest - cur) * ease;
      }

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const computed = getComputedStyle(canvas);
      const barColor = computed.getPropertyValue('--waveform').trim() || '#ffffff';
      ctx.fillStyle = barColor;

      const slot = width / count;
      const barW = Math.max(2, Math.min(4, slot * 0.52));

      for (let i = 0; i < count; i++) {
        const level = rendered[i] ?? 0.08;
        const barH = Math.max(4, level * (height - 6));
        const x = i * slot + (slot - barW) / 2;
        const y = (height - barH) / 2;
        const radius = barW / 2;

        ctx.beginPath();
        ctx.roundRect(x, y, barW, barH, radius);
        ctx.fill();
      }

      ctx.restore();
      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);

    return () => {
      cancelAnimationFrame(rafId);
      observer?.disconnect();
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden="true" className="h-12 w-full" />;
}
