import { BAYER_2X2, GRID_SIZE } from './constants';
import { renderGhostMouth } from './mouth-sprites';
import { lerp, smoothstep, type GhostPalette, type RgbColor } from './palette';
import type { GhostEmotion, MouthVisemeKey } from './viseme';

export interface RenderGhostFaceOptions {
  data: Uint8ClampedArray;
  t: number;
  cx: number;
  headShiftX: number;
  headCenterY: number;
  headR: number;
  faceCenterX: number;
  faceCenterY: number;
  vanishAmount: number;
  emotion: GhostEmotion;
  eyeGlowWhite: boolean;
  mouthEnabled: boolean;
  mouthKey: MouthVisemeKey;
  palette: GhostPalette;
}

export function renderGhostFaceAndMarks({
  data,
  t,
  cx,
  headShiftX,
  headCenterY,
  headR,
  faceCenterX,
  faceCenterY,
  vanishAmount,
  emotion,
  eyeGlowWhite,
  mouthEnabled,
  mouthKey,
  palette,
}: RenderGhostFaceOptions): void {
  const faceOpacity = smoothstep(0.68, 0.06, vanishAmount);

  const blendFacePixel = (x: number, y: number, rgb: RgbColor, alpha = 255): void => {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= GRID_SIZE || iy < 0 || iy >= GRID_SIZE) return;
    const pIdx = (iy * GRID_SIZE + ix) * 4;
    if ((data[pIdx + 3] ?? 0) === 0) return;
    const effA = (alpha / 255) * faceOpacity;
    if (effA <= 0.04) return;
    data[pIdx] = Math.round(lerp(data[pIdx] ?? 0, rgb[0], effA));
    data[pIdx + 1] = Math.round(lerp(data[pIdx + 1] ?? 0, rgb[1], effA));
    data[pIdx + 2] = Math.round(lerp(data[pIdx + 2] ?? 0, rgb[2], effA));
  };

  const putPixel = (x: number, y: number, rgb: RgbColor, alpha = 255): void => {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= GRID_SIZE || iy < 0 || iy >= GRID_SIZE) return;
    const pIdx = (iy * GRID_SIZE + ix) * 4;
    const existingAlpha = data[pIdx + 3] ?? 0;
    const newA = Math.round(alpha);
    if (newA <= existingAlpha && existingAlpha > 190) {
      const mix = newA / 255;
      data[pIdx] = Math.round(lerp(data[pIdx] ?? 0, rgb[0], mix));
      data[pIdx + 1] = Math.round(lerp(data[pIdx + 1] ?? 0, rgb[1], mix));
      data[pIdx + 2] = Math.round(lerp(data[pIdx + 2] ?? 0, rgb[2], mix));
      return;
    }
    data[pIdx] = rgb[0];
    data[pIdx + 1] = rgb[1];
    data[pIdx + 2] = rgb[2];
    data[pIdx + 3] = Math.max(existingAlpha, newA);
  };

  const drawDisk = (px: number, py: number, r: number, rgb: RgbColor, alpha = 255): void => {
    const minY = Math.max(0, Math.floor(py - r - 1));
    const maxY = Math.min(GRID_SIZE - 1, Math.ceil(py + r + 1));
    const minX = Math.max(0, Math.floor(px - r - 1));
    const maxX = Math.min(GRID_SIZE - 1, Math.ceil(px + r + 1));
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        if (Math.hypot(x - px, y - py) <= r) {
          putPixel(x, y, rgb, alpha);
        }
      }
    }
  };

  const drawThickSegment = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    radius: number,
    rgb: RgbColor,
    alpha = 255,
  ): void => {
    const dist = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.max(1, Math.ceil(dist * 2.0));
    for (let s = 0; s <= steps; s++) {
      const f = s / steps;
      drawDisk(lerp(x0, x1, f), lerp(y0, y1, f), radius, rgb, alpha);
    }
  };

  if (!eyeGlowWhite && (emotion === 'happy' || emotion === 'wink')) {
    const blushY = faceCenterY + 5.6;
    const blushPositions = [faceCenterX - 9.4, faceCenterX + 9.4];
    for (const bcx of blushPositions) {
      for (let y = Math.floor(blushY - 2); y <= Math.ceil(blushY + 2); y++) {
        const bayerRow = BAYER_2X2[y & 1]!;
        for (let x = Math.floor(bcx - 3); x <= Math.ceil(bcx + 3); x++) {
          if (x < 0 || x >= GRID_SIZE || y < 0 || y >= GRID_SIZE) continue;
          const pIdx = (y * GRID_SIZE + x) * 4;
          if ((data[pIdx + 3] ?? 0) === 0) continue;
          const dx = (x - bcx) / 2.8;
          const dy = (y - blushY) / 1.7;
          if (dx * dx + dy * dy <= 1.0 && (bayerRow[x & 1] ?? 0) < 0.6) {
            blendFacePixel(x, y, palette.blush, 140);
          }
        }
      }
    }
  }

  if (mouthEnabled) {
    renderGhostMouth({
      data,
      t,
      emotion,
      mouthKey,
      faceCenterX,
      faceCenterY,
      palette,
      blendFacePixel,
    });
  }

  const effectAlphaScale = smoothstep(0.38, 0.04, vanishAmount);
  if (effectAlphaScale <= 0.02) return;

  const headTopY = headCenterY - headR;

  if (emotion === 'angry') {
    for (let k = 0; k < 5; k++) {
      const phase = (t * 2.1 + k * 0.21) % 1;
      const side = k % 2 === 0 ? -1 : 1;
      const sx = cx + headShiftX + side * (20 + (k % 3) * 4.5) + Math.sin(t * 11 + k * 2.2) * 1.8;
      const sy = headCenterY + 12 - phase * 34;
      const alpha = Math.round(Math.sin(phase * Math.PI) * 235 * effectAlphaScale);
      if (alpha > 12) {
        drawThickSegment(sx, sy + 3.2, sx, sy - 2.6, 0.9, palette.angryMark, alpha);
        putPixel(sx, sy - 1.5, palette.angryMarkLight, alpha);
      }
    }
  } else if (emotion === 'happy' || emotion === 'wink') {
    const side = emotion === 'wink' ? 1 : -1;
    const pop = Math.sin(t * 8) * 1.1;
    const lx = cx + headShiftX + side * (23 + pop);
    const ly = headCenterY - 2;
    const sparkA = Math.round(235 * effectAlphaScale);
    drawThickSegment(lx, ly - 5, lx + side * 5.5, ly - 8.5, 1.15, palette.sparkColor, sparkA);
    drawThickSegment(
      lx + side * 0.8,
      ly + 1,
      lx + side * 6.5,
      ly + 1.5,
      1.15,
      palette.sparkColor,
      sparkA,
    );
  } else if (emotion === 'dark') {
    for (let k = 0; k < 4; k++) {
      const phase = (t * 0.52 + k * 0.25) % 1;
      const side = k % 2 === 0 ? -1 : 1;
      const wx = cx + headShiftX + side * (21 + (k % 3) * 3) + Math.sin(t * 3.2 + k * 2) * 2.2;
      const wy = headCenterY + 14 - phase * 34;
      const wr = 1.6 + Math.sin(phase * Math.PI) * 1.5;
      const alpha = Math.round(Math.sin(phase * Math.PI) * 205 * effectAlphaScale);
      drawDisk(wx, wy, wr, palette.darkVoid, alpha);
      putPixel(wx, wy - 1, palette.darkWisp, Math.round(alpha * 0.7));
    }
  } else if (emotion === 'sleepy') {
    const drawPixelZ = (zx: number, zy: number, size: number, alpha: number): void => {
      drawThickSegment(zx - size, zy - size, zx + size, zy - size, 0.75, palette.zzzColor, alpha);
      drawThickSegment(zx + size, zy - size, zx - size, zy + size, 0.75, palette.zzzColor, alpha);
      drawThickSegment(zx - size, zy + size, zx + size, zy + size, 0.75, palette.zzzColor, alpha);
    };
    for (let k = 0; k < 3; k++) {
      const phase = (t * 0.48 + k * 0.33) % 1;
      const zx = cx + headShiftX + 20 + phase * 12 + Math.sin(t * 2.4 + k) * 1.6;
      const zy = headTopY + 12 - phase * 24;
      const size = 1.6 + phase * 1.9;
      const alpha = Math.round(Math.sin(phase * Math.PI) * 235 * effectAlphaScale);
      if (alpha > 15) {
        drawPixelZ(zx, zy, size, alpha);
      }
    }
  }
}
