'use client';

import { useEffect, useRef } from 'react';
import { DEFAULT_FOG_COLOR, GRID_SIZE } from './constants';
import { renderGhostPixelFrame } from './ghost-sprite-renderer';
import { useStudioMascotConfig } from './mascot-studio-context';
import { buildRetroGhostPalette, hexToRgb } from './palette';

interface RetroGhostMiniAvatarProps {
  color?: string;
  fogColorHex?: string;
  className?: string;
}

export function RetroGhostMiniAvatar({
  color,
  fogColorHex = DEFAULT_FOG_COLOR,
  className = 'size-7',
}: RetroGhostMiniAvatarProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const studioConfig = useStudioMascotConfig();
  const activeColor = color ?? studioConfig.color;
  const activeEmotion =
    studioConfig.emotion === 'auto' ? 'happy' : studioConfig.emotion;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const angryBodyRgb =
      studioConfig.angryBodyColor !== 'auto'
        ? hexToRgb(studioConfig.angryBodyColor)
        : null;
    const auraRgb =
      activeEmotion === 'angry' && studioConfig.angryAuraColor !== 'auto'
        ? hexToRgb(studioConfig.angryAuraColor)
        : hexToRgb(studioConfig.auraColor);

    const palette = buildRetroGhostPalette({
      baseRgb: hexToRgb(activeColor),
      fogFactor: 0.08,
      angryBlend: activeEmotion === 'angry' ? 1 : 0,
      darkBlend: activeEmotion === 'dark' ? 1 : 0,
      auraRgb,
      angryBodyRgb,
      angryTintStrength: studioConfig.angryTintStrength,
      darkVoidRgb:
        studioConfig.darkVoidColor !== 'auto'
          ? hexToRgb(studioConfig.darkVoidColor)
          : null,
      fogRgb: hexToRgb(fogColorHex),
    });

    const imageData = ctx.createImageData(GRID_SIZE, GRID_SIZE);

    const draw = (blinkScaleY: number) => {
      let faceCenterX = 64;
      let faceCenterY = 42.4;

      renderGhostPixelFrame({
        ctx,
        imageData,
        data: imageData.data,
        t: 0,
        bobOffset: 0,
        spineBend: 0,
        clothMidX: 0,
        clothTailX: 0,
        clothTailY: 0,
        clothPhase: 0,
        clothFlutterPhase: 0,
        clothEnergy: 0,
        clothWaveMult: 1,
        armReachL: 0,
        armReachR: 0,
        armLiftL: 0,
        armLiftR: 0,
        armHipL: 0,
        armHipR: 0,
        vanishAmount: 0,
        vanishDirX: 0,
        vanishDirY: 0,
        gazeYaw: 0,
        gazePitch: 0,
        blinkScaleY,
        emotion: activeEmotion,
        angryBlend: activeEmotion === 'angry' ? 1 : 0,
        eyeGlowWhite: studioConfig.eyeGlowWhite,
        mouthEnabled: false,
        mouthKey: 'CLOSED',
        palette,
        onSmoothFaceUpdate: (snapshot) => {
          faceCenterX = snapshot.faceCenterX;
          faceCenterY = snapshot.faceCenterY;
        },
      });

      const eyeColor =
        studioConfig.eyeColor !== 'auto'
          ? studioConfig.eyeColor
          : studioConfig.eyeGlowWhite
            ? '#FFFFFF'
            : '#12162A';

      ctx.save();
      ctx.fillStyle = eyeColor;
      const ry = Math.max(1.2, 5.0 * blinkScaleY);
      for (const dir of [-1, 1] as const) {
        ctx.beginPath();
        ctx.ellipse(faceCenterX + dir * 5.4, faceCenterY, 3.2, ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    draw(1);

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
  }, [activeColor, activeEmotion, fogColorHex, studioConfig]);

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
