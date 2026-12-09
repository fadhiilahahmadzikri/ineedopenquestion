'use client';

import { useEffect, useRef } from 'react';
import { DEFAULT_FOG_COLOR, DEFAULT_GHOST_COLOR, GRID_SIZE } from './constants';
import { renderGhostPixelFrame } from './ghost-sprite-renderer';
import { buildRetroGhostPalette, hexToRgb } from './palette';

interface RetroGhostMiniAvatarProps {
  color?: string;
  fogColorHex?: string;
  className?: string;
}

/**
 * Stationary miniature pixel ghost avatar rendered inside squircle shelters
 * with subtle natural eye blinks only (respects prefers-reduced-motion).
 */
export function RetroGhostMiniAvatar({
  color = DEFAULT_GHOST_COLOR,
  fogColorHex = DEFAULT_FOG_COLOR,
  className = 'size-7',
}: RetroGhostMiniAvatarProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const palette = buildRetroGhostPalette(hexToRgb(color), hexToRgb(fogColorHex), 0.08);
    const imageData = ctx.createImageData(GRID_SIZE, GRID_SIZE);
    const draw = (blinkScaleY: number) => {
      renderGhostPixelFrame(ctx, imageData, {
        t: 0,
        bobOffset: 0,
        spineBend: 0,
        clothMidX: 0,
        clothTailX: 0,
        clothTailY: 0,
        clothPhase: 0,
        clothFlutterPhase: 0,
        clothEnergy: 0,
        gazeYaw: 0,
        gazePitch: 0,
        blinkScaleY,
        eyeWideFactor: 1,
        emotion: 'happy',
        eyeStyle: 'legacy',
        showMouth: false,
        voiceEnergy: 0,
        palette,
      });
    };

    draw(1);

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return undefined;

    let closeTimer: number | null = null;
    let openTimer: number | null = null;
    let disposed = false;

    const scheduleNextBlink = (delayMs: number) => {
      closeTimer = window.setTimeout(() => {
        if (disposed) return;
        draw(0.14);
        openTimer = window.setTimeout(() => {
          if (disposed) return;
          draw(1);
          scheduleNextBlink(3200 + Math.floor(Math.random() * 2600));
        }, 125);
      }, delayMs);
    };

    scheduleNextBlink(1800 + Math.floor(Math.random() * 2400));

    return () => {
      disposed = true;
      if (closeTimer !== null) window.clearTimeout(closeTimer);
      if (openTimer !== null) window.clearTimeout(openTimer);
    };
  }, [color, fogColorHex]);

  return (
    <canvas
      ref={canvasRef}
      width={GRID_SIZE}
      height={GRID_SIZE}
      aria-hidden="true"
      className={className}
      style={{ imageRendering: 'pixelated' }}
    />
  );
}
