import { BAYER_2X2, BUBBLE_H, BUBBLE_W, type BubbleTailSide } from './constants';
import { clamp, type RgbColor } from './palette';

interface BubbleMask {
  fill: Uint8Array;
  border: Uint8Array;
}

const BUBBLE_X0 = 4;
const BUBBLE_X1 = 107;
const BUBBLE_Y0 = 3;
const BUBBLE_Y1 = 37;

const BORDER_RGB: RgbColor = [12, 15, 28];
const SHADOW_RGB: RgbColor = [9, 12, 24];
const TONE_RAMP: readonly [RgbColor, RgbColor, RgbColor, RgbColor] = [
  [255, 255, 255],
  [226, 231, 255],
  [194, 203, 252],
  [166, 177, 242],
];

const CENTER_TAIL_ROWS: readonly (readonly [number, number, number])[] = [
  [38, 49, 62],
  [39, 50, 61],
  [40, 50, 61],
  [41, 51, 60],
  [42, 52, 59],
  [43, 53, 58],
  [44, 53, 58],
  [45, 54, 57],
  [46, 54, 57],
  [47, 55, 56],
];

const LEFT_TAIL_ROWS: readonly (readonly [number, number, number])[] = [
  [38, 21, 31],
  [39, 21, 30],
  [40, 20, 28],
  [41, 20, 27],
  [42, 19, 25],
  [43, 19, 24],
  [44, 18, 22],
  [45, 18, 21],
  [46, 18, 19],
  [47, 18, 18],
];

function buildBubbleVariantMask(tailSide: BubbleTailSide): BubbleMask {
  const fill = new Uint8Array(BUBBLE_W * BUBBLE_H);
  const border = new Uint8Array(BUBBLE_W * BUBBLE_H);

  for (let y = BUBBLE_Y0; y <= BUBBLE_Y1; y++) {
    let inset = 0;
    if (y === BUBBLE_Y0 || y === BUBBLE_Y1) inset = 3;
    else if (y === BUBBLE_Y0 + 1 || y === BUBBLE_Y1 - 1) inset = 2;
    else if (y === BUBBLE_Y0 + 2 || y === BUBBLE_Y1 - 2) inset = 1;

    for (let x = BUBBLE_X0 + inset; x <= BUBBLE_X1 - inset; x++) {
      fill[y * BUBBLE_W + x] = 1;
    }
  }

  const tailRows = tailSide === 'center' ? CENTER_TAIL_ROWS : LEFT_TAIL_ROWS;
  for (const [ty, rawStart, rawEnd] of tailRows) {
    const txStart = tailSide === 'right' ? BUBBLE_W - 1 - rawEnd : rawStart;
    const txEnd = tailSide === 'right' ? BUBBLE_W - 1 - rawStart : rawEnd;
    for (let x = txStart; x <= txEnd; x++) {
      fill[ty * BUBBLE_W + x] = 1;
    }
  }

  // Generate 1px outline around bubble body and tail.
  for (let y = 1; y < BUBBLE_H - 1; y++) {
    for (let x = 1; x < BUBBLE_W - 1; x++) {
      const idx = y * BUBBLE_W + x;
      if (fill[idx]) continue;
      if (fill[idx - 1] || fill[idx + 1] || fill[idx - BUBBLE_W] || fill[idx + BUBBLE_W]) {
        border[idx] = 1;
      }
    }
  }

  return { fill, border };
}

export const RETRO_BUBBLE_MASKS = {
  center: buildBubbleVariantMask('center'),
  left: buildBubbleVariantMask('left'),
  right: buildBubbleVariantMask('right'),
  tipCenterRatioX: 0.5,
  tipLeftRatioX: 18.5 / BUBBLE_W,
  tipRightRatioX: (BUBBLE_W - 1 - 18.5) / BUBBLE_W,
} as const;

export function resolveBubbleTipRatioX(tailSide: BubbleTailSide): number {
  if (tailSide === 'center') return RETRO_BUBBLE_MASKS.tipCenterRatioX;
  if (tailSide === 'right') return RETRO_BUBBLE_MASKS.tipRightRatioX;
  return RETRO_BUBBLE_MASKS.tipLeftRatioX;
}

/**
 * Writes an animated Bayer-dithered retro speech bubble frame into an RGBA pixel buffer.
 */
export function renderBubbleFrame(
  data: Uint8ClampedArray,
  tailSide: BubbleTailSide,
  timeSec: number,
  isSpoof: boolean,
): void {
  const { fill, border } = RETRO_BUBBLE_MASKS[tailSide];
  const speed = isSpoof ? 4.8 : 2.9;

  data.fill(0);

  for (let y = 0; y < BUBBLE_H; y++) {
    const bayerRow = BAYER_2X2[y & 1]!;
    for (let x = 0; x < BUBBLE_W; x++) {
      const idx = y * BUBBLE_W + x;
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
        const edgeDist = Math.min(x - BUBBLE_X0, BUBBLE_X1 - x);
        const cornerLift = Math.max(0, 6 - edgeDist) * 0.78;
        const ditherWave =
          Math.sin(x * 0.16 - timeSec * speed) * 1.65 +
          Math.cos(x * 0.09 + timeSec * (speed * 0.62)) * 0.9;

        const shadeStart = 28.8 - cornerLift + ditherWave;
        const shade = clamp((y - shadeStart) / 10.2, 0, 0.999);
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
        const srcIdx = (y - 2) * BUBBLE_W + (x - 2);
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
