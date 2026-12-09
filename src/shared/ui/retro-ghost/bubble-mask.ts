import { BAYER_2X2, type BubbleTailSide, type BubbleVariant } from './constants';
import { clamp, type RgbColor } from './palette';

export const BUBBLE_PIXEL_UNIT = 2;
export const BUBBLE_TAIL_HEIGHT = 12;

export interface UnifiedBubbleGridMetrics {
  gridWidth: number;
  gridHeight: number;
  bodyGridWidth: number;
  bodyGridHeight: number;
  cssWidth: number;
  cssHeight: number;
  tipGridX: number;
  tipCssX: number;
}

const BORDER_RGB: RgbColor = [12, 15, 28];
const SHADOW_RGB: RgbColor = [9, 12, 24];

const IDLE_TONE_RAMP: readonly [RgbColor, RgbColor, RgbColor, RgbColor] = [
  [255, 255, 255],
  [226, 231, 255],
  [194, 203, 252],
  [166, 177, 242],
];

const SPOOF_TONE_RAMP: readonly [RgbColor, RgbColor, RgbColor, RgbColor] = [
  [255, 253, 247],
  [255, 243, 218],
  [255, 224, 174],
  [244, 198, 132],
];

export function resolveBubbleTipRatioX(tailSide: BubbleTailSide): number {
  if (tailSide === 'center') return 0.5;
  if (tailSide === 'right') return 0.76;
  return 0.24;
}

/**
 * Computes exact pixel-art grid metrics for a HUG box while keeping the tail pointer
 * cleanly anchored at `tipOffsetPx` (or falling back to `tailSide` ratio).
 */
export function resolveUnifiedBubbleGridMetrics(params: {
  width: number;
  height: number;
  tailSide: BubbleTailSide;
  tipOffsetPx?: number;
}): UnifiedBubbleGridMetrics {
  const safeW = Math.max(72, Math.round(params.width));
  const safeH = Math.max(36, Math.round(params.height));
  const bodyGridWidth = Math.max(36, Math.ceil(safeW / BUBBLE_PIXEL_UNIT));
  const bodyGridHeight = Math.max(18, Math.ceil(safeH / BUBBLE_PIXEL_UNIT));
  const tailGridHeight = Math.round(BUBBLE_TAIL_HEIGHT / BUBBLE_PIXEL_UNIT);

  // Pad 2 grid cells left/top for border and 3 right/bottom for border + 2px Bayer drop shadow.
  const gridWidth = bodyGridWidth + 5;
  const gridHeight = bodyGridHeight + tailGridHeight + 5;

  const rawTipCss =
    params.tipOffsetPx !== undefined
      ? clamp(params.tipOffsetPx, 16, Math.max(16, safeW - 16))
      : safeW * resolveBubbleTipRatioX(params.tailSide);

  const minTipGridX = 6;
  const maxTipGridX = Math.max(minTipGridX, 2 + bodyGridWidth - 5);
  const tipGridX = clamp(Math.round(rawTipCss / BUBBLE_PIXEL_UNIT) + 2, minTipGridX, maxTipGridX);

  return {
    gridWidth,
    gridHeight,
    bodyGridWidth,
    bodyGridHeight,
    cssWidth: gridWidth * BUBBLE_PIXEL_UNIT,
    cssHeight: gridHeight * BUBBLE_PIXEL_UNIT,
    tipGridX,
    tipCssX: (tipGridX - 2) * BUBBLE_PIXEL_UNIT,
  };
}

export interface UnifiedBubblePixelMask {
  fill: Uint8Array;
  border: Uint8Array;
  metrics: UnifiedBubbleGridMetrics;
}

/**
 * Builds a single unified pixel bitmask combining the HUG speech box and slanted
 * pointer tail before edge dilation so there is zero visible seam between them.
 */
export function buildUnifiedBubbleMask(metrics: UnifiedBubbleGridMetrics): UnifiedBubblePixelMask {
  const { gridWidth: gw, gridHeight: gh, bodyGridWidth, bodyGridHeight, tipGridX } = metrics;
  const fill = new Uint8Array(gw * gh);
  const border = new Uint8Array(gw * gh);

  const x0 = 2;
  const x1 = x0 + bodyGridWidth - 1;
  const y0 = 1;
  const y1 = y0 + bodyGridHeight - 1;

  for (let y = y0; y <= y1; y++) {
    let inset = 0;
    if (y === y0 || y === y1) inset = 3;
    else if (y === y0 + 1 || y === y1 - 1) inset = 2;
    else if (y === y0 + 2 || y === y1 - 2) inset = 1;

    for (let x = x0 + inset; x <= x1 - inset; x++) {
      fill[y * gw + x] = 1;
    }
  }

  const tailRows = Math.round(BUBBLE_TAIL_HEIGHT / BUBBLE_PIXEL_UNIT);
  for (let row = 1; row <= tailRows; row++) {
    const ty = y1 + row;
    if (ty >= gh - 1) break;
    const progress = row / tailRows;
    const halfSpan = Math.max(0.4, (1 - progress) * 2.8);
    // Slight playful slant: root leans subtly left-to-right above tip without leaving crown anchor.
    const rowCenter = tipGridX + (1 - progress) * 1.1;
    const txStart = clamp(Math.floor(rowCenter - halfSpan), x0 + 3, x1 - 3);
    const txEnd = clamp(Math.ceil(rowCenter + halfSpan * 0.8), txStart, x1 - 3);
    for (let x = txStart; x <= txEnd; x++) {
      fill[ty * gw + x] = 1;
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

  return { fill, border, metrics };
}

/**
 * Renders the unified Bayer 2x2 ordered-dithered retro pixel speech bubble frame.
 */
export function renderUnifiedBubblePixelFrame(
  data: Uint8ClampedArray,
  mask: UnifiedBubblePixelMask,
  timeSec: number,
  variant: BubbleVariant,
): void {
  const { fill, border, metrics } = mask;
  const { gridWidth: gw, gridHeight: gh, bodyGridWidth, bodyGridHeight } = metrics;
  const x0 = 2;
  const x1 = x0 + bodyGridWidth - 1;
  const y1 = 1 + bodyGridHeight - 1;
  const isSpoof = variant === 'spoof';
  const speed = isSpoof ? 5.2 : 2.9;
  const ramp = isSpoof ? SPOOF_TONE_RAMP : IDLE_TONE_RAMP;
  const shadeSpan = Math.max(6, Math.round(bodyGridHeight * 0.42));
  const bodyShadeStart = y1 - shadeSpan;

  data.fill(0);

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
        if (y > y1) {
          const tailStep = y - y1;
          const band = tailStep >= 4 ? 3 : bayer + Math.sin(x * 0.25 - timeSec * speed) * 0.25 > 0.5 ? 3 : 2;
          const col = ramp[band]!;
          data[pIdx] = col[0];
          data[pIdx + 1] = col[1];
          data[pIdx + 2] = col[2];
          data[pIdx + 3] = 255;
          continue;
        }

        const edgeDist = Math.min(x - x0, x1 - x);
        const cornerLift = Math.max(0, 5 - edgeDist) * 0.72;
        const ditherWave =
          Math.sin(x * 0.18 - timeSec * speed) * 1.4 +
          Math.cos(x * 0.1 + timeSec * (speed * 0.62)) * 0.8;

        const shadeStart = bodyShadeStart - cornerLift + ditherWave;
        const shade = clamp((y - shadeStart) / shadeSpan, 0, 0.999);
        const scaled = shade * (ramp.length - 1);
        const baseBand = Math.floor(scaled);
        const frac = scaled - baseBand;
        const band = frac > 0.18 + bayer * 0.64 ? Math.min(ramp.length - 1, baseBand + 1) : baseBand;

        const col = ramp[band]!;
        data[pIdx] = col[0];
        data[pIdx + 1] = col[1];
        data[pIdx + 2] = col[2];
        data[pIdx + 3] = 255;
        continue;
      }

      if (x >= 2 && y >= 2) {
        const srcIdx = (y - 2) * gw + (x - 2);
        if ((fill[srcIdx] || border[srcIdx]) && bayer > 0.42) {
          data[pIdx] = SHADOW_RGB[0];
          data[pIdx + 1] = SHADOW_RGB[1];
          data[pIdx + 2] = SHADOW_RGB[2];
          data[pIdx + 3] = 115;
        }
      }
    }
  }
}
