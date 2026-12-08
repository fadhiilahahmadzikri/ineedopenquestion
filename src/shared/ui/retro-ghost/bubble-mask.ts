import { BAYER_2X2, type BubbleTailSide } from './constants';
import { clamp, type RgbColor } from './palette';

export const TAIL_W = 24;
export const TAIL_H = 12;

interface TailMask {
  fill: Uint8Array;
  border: Uint8Array;
  tipX: number;
}

const BORDER_RGB: RgbColor = [12, 15, 28];
const SHADOW_RGB: RgbColor = [9, 12, 24];
const TONE_RAMP: readonly [RgbColor, RgbColor, RgbColor, RgbColor] = [
  [255, 255, 255],
  [226, 231, 255],
  [194, 203, 252],
  [166, 177, 242],
];

// Asymmetric playful comic tail rows (rowIndex, xStart, xEnd) sweeping down-left.
const SLANT_LEFT_TAIL_ROWS: readonly (readonly [number, number, number])[] = [
  [0, 9, 19],
  [1, 9, 18],
  [2, 8, 17],
  [3, 8, 15],
  [4, 7, 13],
  [5, 6, 11],
  [6, 5, 9],
  [7, 5, 8],
  [8, 4, 6],
  [9, 4, 4],
];

function buildSlantedTailMask(mirroredRight: boolean): TailMask {
  const fill = new Uint8Array(TAIL_W * TAIL_H);
  const border = new Uint8Array(TAIL_W * TAIL_H);

  for (const [ty, rawStart, rawEnd] of SLANT_LEFT_TAIL_ROWS) {
    const xStart = mirroredRight ? TAIL_W - 1 - rawEnd : rawStart;
    const xEnd = mirroredRight ? TAIL_W - 1 - rawStart : rawEnd;
    for (let x = xStart; x <= xEnd; x++) {
      fill[ty * TAIL_W + x] = 1;
    }
  }

  for (let y = 1; y < TAIL_H - 1; y++) {
    for (let x = 1; x < TAIL_W - 1; x++) {
      const idx = y * TAIL_W + x;
      if (fill[idx]) continue;
      if (fill[idx - 1] || fill[idx + 1] || fill[idx - TAIL_W] || fill[idx + TAIL_W]) {
        border[idx] = 1;
      }
    }
  }

  // Row 0 top seam must remain open so tail fill blends cleanly into the bubble body.
  for (let x = 0; x < TAIL_W; x++) {
    border[x] = 0;
  }

  return {
    fill,
    border,
    tipX: mirroredRight ? TAIL_W - 1 - 4 : 4,
  };
}

export const RETRO_TAIL_MASKS = {
  left: buildSlantedTailMask(false),
  right: buildSlantedTailMask(true),
} as const;

export function resolveBubbleTipRatioX(tailSide: BubbleTailSide): number {
  if (tailSide === 'center') return 0.44;
  if (tailSide === 'right') return 0.76;
  return 0.24;
}

/**
 * Renders the pixel-stepped Bayer-dithered bubble body dynamically to any HUG dimensions.
 */
export function renderBubbleBodyFrame(
  data: Uint8ClampedArray,
  gw: number,
  gh: number,
  timeSec: number,
  isSpoof: boolean,
): void {
  const speed = isSpoof ? 4.8 : 2.9;
  const x0 = 1;
  const x1 = gw - 4;
  const y0 = 1;
  const y1 = gh - 4;

  const fill = new Uint8Array(gw * gh);
  const border = new Uint8Array(gw * gh);

  for (let y = y0; y <= y1; y++) {
    let inset = 0;
    if (y === y0 || y === y1) inset = 3;
    else if (y === y0 + 1 || y === y1 - 1) inset = 2;
    else if (y === y0 + 2 || y === y1 - 2) inset = 1;

    for (let x = x0 + inset; x <= x1 - inset; x++) {
      fill[y * gw + x] = 1;
    }
  }

  for (let y = 1; y < gh - 1; y++) {
    for (let x = 1; x < gw - 1; x++) {
      const idx = y * gw + x;
      if (fill[idx]) continue;
      if (fill[idx - 1] || fill[idx + 1] || fill[idx - gw] || fill[idx + gw]) {
        border[idx] = 1;
      }
    }
  }

  data.fill(0);
  const shadeSpan = Math.max(8, Math.round(gh * 0.34));
  const bodyShadeStart = y1 - shadeSpan;

  for (let y = 0; y < gh; y++) {
    const bayerRow = BAYER_2X2[y & 1]!;
    for (let x = 0; x < gw; x++) {
      const idx = y * gw + x;
      const pIdx = idx * 4;
      const bayer = bayerRow[x & 1]!;

      if (border[idx]) {
        data[pIdx] = BORDER_RGB[0];
        data[pIdx + 1] = BORDER_RGB[1];
        data[pIdx + 2] = BORDER_RGB[2];
        data[pIdx + 3] = 255;
        continue;
      }

      if (fill[idx]) {
        const edgeDist = Math.min(x - x0, x1 - x);
        const cornerLift = Math.max(0, 6 - edgeDist) * 0.72;
        const ditherWave =
          Math.sin(x * 0.16 - timeSec * speed) * 1.55 +
          Math.cos(x * 0.09 + timeSec * (speed * 0.62)) * 0.85;

        const shadeStart = bodyShadeStart - cornerLift + ditherWave;
        const shade = clamp((y - shadeStart) / shadeSpan, 0, 0.999);
        const scaled = shade * (TONE_RAMP.length - 1);
        const baseBand = Math.floor(scaled);
        const frac = scaled - baseBand;
        const band =
          frac > 0.18 + bayer * 0.64
            ? Math.min(TONE_RAMP.length - 1, baseBand + 1)
            : baseBand;

        const col = TONE_RAMP[band]!;
        data[pIdx] = col[0];
        data[pIdx + 1] = col[1];
        data[pIdx + 2] = col[2];
        data[pIdx + 3] = 255;
        continue;
      }

      if (x >= 2 && y >= 2) {
        const srcIdx = (y - 2) * gw + (x - 2);
        if ((fill[srcIdx] || border[srcIdx]) && bayer > 0.45) {
          data[pIdx] = SHADOW_RGB[0];
          data[pIdx + 1] = SHADOW_RGB[1];
          data[pIdx + 2] = SHADOW_RGB[2];
          data[pIdx + 3] = 115;
        }
      }
    }
  }
}

/**
 * Renders the detached asymmetric slanted speech tail aligned with the bubble's bottom palette.
 */
export function renderBubbleTailFrame(
  data: Uint8ClampedArray,
  tailSide: BubbleTailSide,
  timeSec: number,
  isSpoof: boolean,
): void {
  const mask = tailSide === 'right' ? RETRO_TAIL_MASKS.right : RETRO_TAIL_MASKS.left;
  const speed = isSpoof ? 4.8 : 2.9;

  data.fill(0);

  for (let y = 0; y < TAIL_H; y++) {
    const bayerRow = BAYER_2X2[y & 1]!;
    for (let x = 0; x < TAIL_W; x++) {
      const idx = y * TAIL_W + x;
      const pIdx = idx * 4;
      const bayer = bayerRow[x & 1]!;

      if (mask.border[idx]) {
        data[pIdx] = BORDER_RGB[0];
        data[pIdx + 1] = BORDER_RGB[1];
        data[pIdx + 2] = BORDER_RGB[2];
        data[pIdx + 3] = 255;
        continue;
      }

      if (mask.fill[idx]) {
        const wave = Math.sin(x * 0.24 - timeSec * speed) * 0.35;
        const band = y >= 5 ? 3 : bayer + wave > 0.5 ? 3 : 2;
        const col = TONE_RAMP[band]!;
        data[pIdx] = col[0];
        data[pIdx + 1] = col[1];
        data[pIdx + 2] = col[2];
        data[pIdx + 3] = 255;
        continue;
      }

      if (x >= 2 && y >= 2) {
        const srcIdx = (y - 2) * TAIL_W + (x - 2);
        if ((mask.fill[srcIdx] || mask.border[srcIdx]) && bayer > 0.45) {
          data[pIdx] = SHADOW_RGB[0];
          data[pIdx + 1] = SHADOW_RGB[1];
          data[pIdx + 2] = SHADOW_RGB[2];
          data[pIdx + 3] = 115;
        }
      }
    }
  }
}
