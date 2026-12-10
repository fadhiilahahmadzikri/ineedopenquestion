'use client';

import { useEffect, useRef } from 'react';
import { SPECTRUM_ANALYSER_CONFIG } from '@/shared/config';
import { SPECTRUM_BAR_COUNT } from '@/shared/lib/voice';
import { cn } from '@/shared/lib/utils';

interface AudioWaveformProps {
  levels: number[];
  colorVariant?: 'white' | 'gradient';
  variant?: 'default' | 'compact';
  className?: string;
  'data-slot'?: string;
  ariaLabel?: string;
}

const IDLE_BARS = Array.from({ length: SPECTRUM_BAR_COUNT }, () => 0.08);
const COMPACT_BAR_COUNT = 14;

export function AudioWaveform({
  levels,
  colorVariant = 'white',
  variant = 'default',
  className,
  'data-slot': dataSlot,
  ariaLabel,
}: AudioWaveformProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const targetLevelsRef = useRef<number[]>(IDLE_BARS);
  const renderedLevelsRef = useRef<number[]>([...IDLE_BARS]);
  const colorVariantRef = useRef<'white' | 'gradient'>(colorVariant);
  const compactRef = useRef<boolean>(variant === 'compact');

  useEffect(() => {
    if (variant === 'compact') {
      const source = levels.length > 0 ? levels : IDLE_BARS;
      const step = Math.max(1, Math.floor(source.length / COMPACT_BAR_COUNT));
      targetLevelsRef.current = Array.from(
        { length: COMPACT_BAR_COUNT },
        (_, idx) => source[Math.min(source.length - 1, idx * step)] ?? 0.08,
      );
    } else {
      targetLevelsRef.current = levels.length > 0 ? levels : IDLE_BARS;
    }
    compactRef.current = variant === 'compact';
  }, [levels, variant]);

  useEffect(() => {
    colorVariantRef.current = colorVariant;
  }, [colorVariant]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = canvas.clientWidth || (compactRef.current ? 72 : 260);
    let height = canvas.clientHeight || (compactRef.current ? 14 : 44);

    const syncSize = () => {
      const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
      width = canvas.clientWidth || (compactRef.current ? 72 : 260);
      height = canvas.clientHeight || (compactRef.current ? 14 : 44);
      const targetW = Math.round(width * dpr);
      const targetH = Math.round(height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      return dpr;
    };

    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => syncSize()) : null;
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
      const ease = SPECTRUM_ANALYSER_CONFIG.RENDER_EASE;
      for (let i = 0; i < count; i++) {
        const dest = target[i] ?? 0.08;
        const cur = rendered[i] ?? 0.08;
        rendered[i] = cur + (dest - cur) * ease;
      }

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      if (colorVariantRef.current === 'gradient') {
        const gradient = ctx.createLinearGradient(0, 0, width, 0);
        gradient.addColorStop(0, '#2563eb');
        gradient.addColorStop(0.28, '#60a5fa');
        gradient.addColorStop(0.5, '#f8fafc');
        gradient.addColorStop(0.72, '#60a5fa');
        gradient.addColorStop(1, '#2563eb');
        ctx.fillStyle = gradient;
      } else {
        ctx.fillStyle = '#ffffff';
      }

      const slot = width / count;
      const barW = Math.max(
        2,
        Math.min(SPECTRUM_ANALYSER_CONFIG.MAX_BAR_WIDTH_PX, slot * 0.54),
      );

      const minH = compactRef.current ? 2 : 4;
      const padH = compactRef.current ? 1 : 4;
      for (let i = 0; i < count; i++) {
        const level = rendered[i] ?? 0.08;
        const barH = Math.max(minH, level * Math.max(2, height - padH));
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

  return (
    <canvas
      ref={canvasRef}
      data-slot={dataSlot}
      aria-label={ariaLabel}
      aria-hidden={ariaLabel ? undefined : true}
      className={cn(variant === 'compact' ? 'h-3.5 w-16' : 'h-11 w-full', className)}
    />
  );
}
