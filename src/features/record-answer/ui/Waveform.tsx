'use client';

import { useEffect, useRef } from 'react';

interface WaveformProps {
  levels: number[];
}

const STATIC_BARS = [
  0.22, 0.36, 0.55, 0.42, 0.72, 0.85, 0.62, 0.45, 0.8, 0.92, 0.68, 0.38,
  0.48, 0.78, 0.9, 0.64, 0.4, 0.72, 0.52, 0.35, 0.58, 0.44, 0.3, 0.2,
];

export function Waveform({ levels }: WaveformProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const bars = reducedMotion || levels.length === 0 ? STATIC_BARS : levels;
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const width = canvas.clientWidth || 260;
    const height = canvas.clientHeight || 48;

    if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const computed = getComputedStyle(canvas);
    const barColor = computed.getPropertyValue('--waveform').trim() || '#60a5fa';
    ctx.fillStyle = barColor;

    const count = bars.length;
    const slot = width / count;
    const barW = Math.max(2, Math.min(4, slot * 0.52));

    for (let i = 0; i < count; i++) {
      const level = bars[i] ?? 0.15;
      const barH = Math.max(4, level * (height - 6));
      const x = i * slot + (slot - barW) / 2;
      const y = (height - barH) / 2;
      const radius = barW / 2;

      ctx.beginPath();
      ctx.roundRect(x, y, barW, barH, radius);
      ctx.fill();
    }

    ctx.restore();
  }, [levels]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="h-12 w-full"
    />
  );
}
