import { BAYER_2X2, GRID_SIZE } from './constants';
import { lerp, type GhostPalette, type RgbColor } from './palette';
import type { GhostEmotion, GhostEyeStyle, MouthShapeSpec } from './viseme';

function putPixel(
  data: Uint8ClampedArray,
  x: number,
  y: number,
  col: RgbColor,
  alpha = 255,
): void {
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (ix < 0 || ix >= GRID_SIZE || iy < 0 || iy >= GRID_SIZE) return;
  const pIdx = (iy * GRID_SIZE + ix) * 4;
  if (alpha >= 250 || data[pIdx + 3] === 0) {
    data[pIdx] = col[0];
    data[pIdx + 1] = col[1];
    data[pIdx + 2] = col[2];
    data[pIdx + 3] = alpha;
  } else {
    const a = alpha / 255;
    data[pIdx] = Math.round(lerp(data[pIdx] ?? 0, col[0], a));
    data[pIdx + 1] = Math.round(lerp(data[pIdx + 1] ?? 0, col[1], a));
    data[pIdx + 2] = Math.round(lerp(data[pIdx + 2] ?? 0, col[2], a));
    data[pIdx + 3] = Math.min(255, Math.max(data[pIdx + 3] ?? 0, alpha));
  }
}

function drawDisk(
  data: Uint8ClampedArray,
  cx: number,
  cy: number,
  r: number,
  col: RgbColor,
  alpha = 255,
): void {
  const r2 = r * r;
  const minX = Math.max(0, Math.floor(cx - r - 1));
  const maxX = Math.min(GRID_SIZE - 1, Math.ceil(cx + r + 1));
  const minY = Math.max(0, Math.floor(cy - r - 1));
  const maxY = Math.min(GRID_SIZE - 1, Math.ceil(cy + r + 1));
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= r2) {
        putPixel(data, x, y, col, alpha);
      }
    }
  }
}

function drawThickSegment(
  data: Uint8ClampedArray,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  radius: number,
  col: RgbColor,
  alpha = 255,
): void {
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.max(1, Math.ceil(dist * 1.6));
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    drawDisk(data, lerp(x0, x1, f), lerp(y0, y1, f), radius, col, alpha);
  }
}

export interface GhostFaceDrawParams {
  t: number;
  cx: number;
  headCenterY: number;
  headR: number;
  headShiftX: number;
  gazeYaw: number;
  gazePitch: number;
  blinkScaleY: number;
  eyeWideFactor: number;
  emotion: GhostEmotion;
  eyeStyle: GhostEyeStyle;
  showMouth: boolean;
  mouth: MouthShapeSpec;
  palette: GhostPalette;
}

/**
 * Renders blush, polarized/legacy eyes, morphing A/I/U/E/O/emote mouth (or clean mouthless face),
 * and non-angry cartoon pixel effects around the mascot head.
 */
export function drawGhostFaceAndEmoteFx(
  data: Uint8ClampedArray,
  params: GhostFaceDrawParams,
): void {
  const {
    t,
    cx,
    headCenterY,
    headR,
    headShiftX,
    gazeYaw,
    gazePitch,
    blinkScaleY,
    eyeWideFactor,
    emotion,
    eyeStyle,
    showMouth,
    mouth,
    palette,
  } = params;

  const faceCenterX = cx + headShiftX + gazeYaw * 5.2;
  const faceCenterY = headCenterY + 2.4 + gazePitch * 2.8;
  const isLegacyCalm = eyeStyle === 'legacy' && emotion === 'happy' && mouth.open < 0.2;

  // Cheek blush for expressive cheerful states (suppressed in minimal legacy look)
  if (!isLegacyCalm && (emotion === 'happy' || emotion === 'wink' || emotion === 'surprised')) {
    const blushY = faceCenterY + 5.6;
    const blushPositions = [faceCenterX - 9.4, faceCenterX + 9.4];
    for (const bcx of blushPositions) {
      for (let y = Math.floor(blushY - 2); y <= Math.ceil(blushY + 2); y++) {
        for (let x = Math.floor(bcx - 3); x <= Math.ceil(bcx + 3); x++) {
          if (x < 0 || x >= GRID_SIZE || y < 0 || y >= GRID_SIZE) continue;
          const pIdx = (y * GRID_SIZE + x) * 4;
          if (data[pIdx + 3] === 0) continue;
          const dx = (x - bcx) / 2.8;
          const dy = (y - blushY) / 1.7;
          if (dx * dx + dy * dy <= 1.0 && BAYER_2X2[y & 1]![x & 1]! < 0.6) {
            data[pIdx] = Math.round(lerp(data[pIdx] ?? 0, palette.blush[0], 0.55));
            data[pIdx + 1] = Math.round(lerp(data[pIdx + 1] ?? 0, palette.blush[1], 0.55));
            data[pIdx + 2] = Math.round(lerp(data[pIdx + 2] ?? 0, palette.blush[2], 0.55));
          }
        }
      }
    }
  }

  // Eyes (legacy single-glint minimal oval OR expressive polarized glossy + wink/sleepy/sad)
  const eyeBaseY = faceCenterY;
  const eyeSpacing = isLegacyCalm ? 5.2 : 5.5;
  const eyeCenters = [faceCenterX - eyeSpacing, faceCenterX + eyeSpacing];
  const talkEyeScale = 1.0 + (showMouth ? mouth.open * 0.12 : 0);
  const finalEyeWide = eyeWideFactor * talkEyeScale;

  for (let e = 0; e < 2; e++) {
    const isLeft = e === 0;
    const ecx = eyeCenters[e]!;
    const ecy = eyeBaseY;

    if (emotion === 'sleepy') {
      for (let i = -3.4; i <= 3.4; i += 0.45) {
        const u = i / 3.4;
        drawDisk(data, ecx + i, ecy + 1.2 + Math.cos(u * Math.PI * 0.5) * 2.1, 1.05, palette.eyeDark, 255);
      }
      continue;
    }

    if (emotion === 'wink' && !isLeft) {
      drawThickSegment(data, ecx - 2.6, ecy + 0.1, ecx + 2.5, ecy - 2.4, 0.95, palette.eyeDark, 255);
      drawThickSegment(data, ecx - 2.6, ecy + 0.1, ecx + 2.5, ecy + 2.1, 0.95, palette.eyeDark, 255);
      continue;
    }

    const eyeRx = (emotion === 'surprised' ? 3.55 : isLegacyCalm ? 3.1 : 3.25) * finalEyeWide;
    const eyeRy = Math.max(
      0.8,
      (emotion === 'surprised' ? 5.9 : isLegacyCalm ? 5.25 : 5.35) * blinkScaleY * finalEyeWide,
    );

    const minEX = Math.max(0, Math.floor(ecx - eyeRx - 2));
    const maxEX = Math.min(GRID_SIZE - 1, Math.ceil(ecx + eyeRx + 2));
    const minEY = Math.max(0, Math.floor(ecy - eyeRy - 2));
    const maxEY = Math.min(GRID_SIZE - 1, Math.ceil(ecy + eyeRy + 2));

    const glintX = ecx - eyeRx * 0.3 + gazeYaw * 0.7;
    const glintY = ecy - eyeRy * 0.34 + gazePitch * 0.6;
    const glint2X = ecx + eyeRx * 0.28 + gazeYaw * 0.4;
    const glint2Y = ecy + eyeRy * 0.36 + gazePitch * 0.4;

    for (let y = minEY; y <= maxEY; y++) {
      for (let x = minEX; x <= maxEX; x++) {
        const dx = (x - ecx) / eyeRx;
        const dy = (y - ecy) / eyeRy;
        const dist2 = dx * dx + dy * dy;
        if (dist2 > 1.0) continue;

        const pIdx = (y * GRID_SIZE + x) * 4;
        if (data[pIdx + 3] === 0) continue;

        if (emotion === 'sad') {
          const slant = isLeft ? -dx * 0.56 - 0.18 : dx * 0.56 - 0.18;
          if (dy < slant) continue;
        }

        let col = palette.eyeDark;
        if (isLegacyCalm) {
          if (
            blinkScaleY > 0.55 &&
            Math.abs(x - Math.round(ecx - eyeRx * 0.32)) <= 0.5 &&
            Math.abs(y - Math.round(ecy - eyeRy * 0.34)) <= 0.5
          ) {
            col = palette.eyeGlint;
          }
        } else {
          if (dy > 0.35 && dist2 < 0.78) {
            col = palette.eyeIris;
          }
          if (blinkScaleY > 0.5) {
            const dGlint1 = Math.hypot(x - glintX, y - glintY);
            const dGlint2 = Math.hypot(x - glint2X, y - glint2Y);
            if (dGlint1 <= (emotion === 'surprised' ? 1.45 : 1.25)) {
              col = palette.eyeGlint;
            } else if (dGlint2 <= 0.75) {
              col = palette.eyeSecondaryGlint;
            }
          }
        }

        data[pIdx] = col[0];
        data[pIdx + 1] = col[1];
        data[pIdx + 2] = col[2];
        data[pIdx + 3] = 255;
      }
    }

    if (emotion === 'sad') {
      const bx0 = isLeft ? ecx - 3.4 : ecx + 3.4;
      const by0 = ecy - 2.0;
      const bx1 = isLeft ? ecx + 2.9 : ecx - 2.9;
      const by1 = ecy - 4.5;
      drawThickSegment(data, bx0, by0, bx1, by1, 0.75, palette.eyeDark, 255);
    }
  }

  // Morphing mouth (hidden when in calm mouthless variant and not vocalizing/yawning/surprised)
  if (showMouth) {
    const mouthCx = faceCenterX;
    const mouthCy = faceCenterY + 8.0;
    const mw = Math.max(1.4, mouth.w);
    const mh = Math.max(0.7, mouth.h);

    if (mouth.open < 0.14) {
      const steps = 14;
      for (let i = 0; i <= steps; i++) {
        const u = (i / steps) * 2 - 1;
        const mx = mouthCx + u * mw;
        const arch = (1 - u * u) * mouth.curve * 2.6;
        const my = mouthCy + (mouth.curve >= 0 ? arch * 0.7 - 0.5 : -arch * 0.95 + 0.9);
        drawDisk(data, mx, my, 0.85, palette.mouthDark, 255);
      }
    } else {
      const minMX = Math.max(0, Math.floor(mouthCx - mw - 2));
      const maxMX = Math.min(GRID_SIZE - 1, Math.ceil(mouthCx + mw + 2));
      const minMY = Math.max(0, Math.floor(mouthCy - mh - 3));
      const maxMY = Math.min(GRID_SIZE - 1, Math.ceil(mouthCy + mh + 3));

      for (let y = minMY; y <= maxMY; y++) {
        for (let x = minMX; x <= maxMX; x++) {
          const pIdx = (y * GRID_SIZE + x) * 4;
          if (data[pIdx + 3] === 0) continue;

          const nx = (x - mouthCx) / mw;
          if (Math.abs(nx) > 1.0) continue;

          const nyRaw = (y - mouthCy) / mh;
          const curveShift = (1 - nx * nx) * mouth.curve * 0.42;
          const ny = nyRaw - curveShift;
          const pExp = lerp(2.5, 2.0, mouth.round);
          const shapeDist = Math.pow(Math.abs(nx), pExp) + Math.pow(Math.abs(ny), pExp);

          if (shapeDist <= 1.0) {
            const tongueStart = lerp(0.55, 0.08, mouth.tongue);
            const isTongue =
              mouth.tongue > 0.15 &&
              ny > tongueStart - (1 - nx * nx) * 0.22 &&
              Math.abs(nx) < 0.82;

            const col = isTongue
              ? ny > tongueStart + 0.3
                ? palette.mouthTongueLit
                : palette.mouthTongue
              : palette.mouthDark;
            data[pIdx] = col[0];
            data[pIdx + 1] = col[1];
            data[pIdx + 2] = col[2];
            data[pIdx + 3] = 255;
          }
        }
      }
    }
  }

  // Cartoon floating FX around head (never angry vein marks)
  const headTopY = headCenterY - headR;

  if (emotion === 'surprised') {
    const pop = Math.sin(t * 11) * 1.6;
    const ex1x = cx + headShiftX + 21;
    const ex1y = headTopY + 2 + pop;
    drawThickSegment(data, ex1x, ex1y - 8, ex1x - 1.5, ex1y - 1, 1.35, palette.sparkColor, 255);
    drawDisk(data, ex1x - 2, ex1y + 2.5, 1.35, palette.sparkColor, 255);

    const ex2x = ex1x + 6.5;
    const ex2y = ex1y + 2 - pop * 0.6;
    drawThickSegment(data, ex2x, ex2y - 7.5, ex2x - 2.2, ex2y - 0.5, 1.25, palette.sparkColor, 255);
    drawDisk(data, ex2x - 2.8, ex2y + 2.8, 1.25, palette.sparkColor, 255);
  } else if (!isLegacyCalm && (emotion === 'happy' || emotion === 'wink')) {
    const side = emotion === 'wink' ? 1 : -1;
    const pop = Math.sin(t * 8) * 1.1;
    const lx = cx + headShiftX + side * (23 + pop);
    const ly = headCenterY - 2;
    drawThickSegment(data, lx, ly - 5, lx + side * 5.5, ly - 8.5, 1.15, palette.sparkColor, 235);
    drawThickSegment(data, lx + side * 0.8, ly + 1, lx + side * 6.5, ly + 1.5, 1.15, palette.sparkColor, 235);
  } else if (emotion === 'sad') {
    const tearCycle = (t * 0.9) % 1;
    const tearX = eyeCenters[1]! + 2.2;
    const tearY = eyeBaseY + 4.5 + tearCycle * 11.5;
    const tearAlpha =
      tearCycle > 0.78 ? Math.round((1 - (tearCycle - 0.78) / 0.22) * 255) : 255;
    drawDisk(data, tearX, tearY, 2.2, palette.tearFill, tearAlpha);
    drawDisk(data, tearX, tearY - 2.1, 1.2, palette.tearFill, tearAlpha);
    putPixel(data, tearX - 0.7, tearY - 0.6, palette.tearHighlight, tearAlpha);

    const sx = cx + headShiftX - 24;
    const sy = headTopY + 2 + Math.sin(t * 3.5) * 1.4;
    for (let a = 0; a < Math.PI * 5.2; a += 0.22) {
      const rad = 0.8 + a * 0.44;
      drawDisk(
        data,
        sx + Math.cos(a - t * 3.2) * rad,
        sy + Math.sin(a - t * 3.2) * rad,
        0.72,
        palette.swirlColor,
        225,
      );
    }
  } else if (emotion === 'sleepy') {
    const drawPixelZ = (zx: number, zy: number, size: number, alpha: number) => {
      drawThickSegment(data, zx - size, zy - size, zx + size, zy - size, 0.75, palette.zzzColor, alpha);
      drawThickSegment(data, zx + size, zy - size, zx - size, zy + size, 0.75, palette.zzzColor, alpha);
      drawThickSegment(data, zx - size, zy + size, zx + size, zy + size, 0.75, palette.zzzColor, alpha);
    };
    for (let k = 0; k < 3; k++) {
      const phase = (t * 0.48 + k * 0.33) % 1;
      const zx = cx + headShiftX + 20 + phase * 14 + Math.sin(t * 3 + k) * 1.5;
      const zy = headTopY + 12 - phase * 24;
      const size = 1.8 + phase * 2.1;
      const alpha = Math.round(Math.sin(phase * Math.PI) * 245);
      drawPixelZ(zx, zy, size, alpha);
    }
  }
}
