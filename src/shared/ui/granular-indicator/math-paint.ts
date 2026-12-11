import type { GranularPalette, RgbTriplet } from './types';

export const GRID_SIZE = 7;
export const CELL_COUNT = GRID_SIZE * GRID_SIZE;

export const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function angleDiff(a: number, b: number): number {
  let d = (a - b) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}

/** 37-LED circular matrix mask ([3, 5, 7, 7, 7, 5, 3] rows) for round housing. */
export const ROUND_MASK: Uint8Array = (() => {
  const mask = new Uint8Array(CELL_COUNT);
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      mask[r * GRID_SIZE + c] = Math.hypot(c - 3, r - 3) <= 3.25 ? 1 : 0;
    }
  }
  return mask;
})();

export function stepConwayToroidal(grid: Uint8Array): Uint8Array {
  const next = new Uint8Array(CELL_COUNT);
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      let neighbors = 0;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = (r + dr + GRID_SIZE) % GRID_SIZE;
          const nc = (c + dc + GRID_SIZE) % GRID_SIZE;
          neighbors += grid[nr * GRID_SIZE + nc] ?? 0;
        }
      }
      const idx = r * GRID_SIZE + c;
      const alive = grid[idx] === 1;
      next[idx] = alive
        ? neighbors === 2 || neighbors === 3
          ? 1
          : 0
        : neighbors === 3
          ? 1
          : 0;
    }
  }
  return next;
}

/**
 * Paints one LedPixelAtom node directly at 60fps across off -> mid -> bright -> core emission
 * with calibrated phosphor bloom.
 */
export function paintLedElement(
  el: HTMLElement,
  intensity: number,
  palette: GranularPalette,
  bloomScale = 1,
): void {
  const v = clamp01(intensity);
  const { offRgb, midRgb, brightRgb, coreRgb } = palette;

  let r: number;
  let g: number;
  let b: number;

  if (v <= 0.005) {
    [r, g, b] = offRgb;
  } else if (v < 0.45) {
    const t = v / 0.45;
    r = lerp(offRgb[0], midRgb[0], t);
    g = lerp(offRgb[1], midRgb[1], t);
    b = lerp(offRgb[2], midRgb[2], t);
  } else if (v < 0.82) {
    const t = (v - 0.45) / 0.37;
    r = lerp(midRgb[0], brightRgb[0], t);
    g = lerp(midRgb[1], brightRgb[1], t);
    b = lerp(midRgb[2], brightRgb[2], t);
  } else {
    const t = (v - 0.82) / 0.18;
    r = lerp(brightRgb[0], coreRgb[0], t);
    g = lerp(brightRgb[1], coreRgb[1], t);
    b = lerp(brightRgb[2], coreRgb[2], t);
  }

  el.style.backgroundColor = `rgb(${r | 0},${g | 0},${b | 0})`;

  if (v > 0.14) {
    const bloom = (v - 0.14) / 0.86;
    const innerR = (3.4 + bloom * 5.2) * bloomScale;
    const outerR = (7.0 + bloom * 10.5) * bloomScale;
    const innerA = (bloom * 0.72).toFixed(3);
    const outerA = (bloom * 0.38).toFixed(3);
    el.style.boxShadow =
      `0 0 ${innerR.toFixed(1)}px rgba(${brightRgb[0]},${brightRgb[1]},${brightRgb[2]},${innerA}), ` +
      `0 0 ${outerR.toFixed(1)}px rgba(${midRgb[0]},${midRgb[1]},${midRgb[2]},${outerA})`;
  } else {
    el.style.boxShadow = 'none';
  }
}

/**
 * Paints a single ShimmerCharAtom node at 60fps with staggered wave luminance, vertical glide,
 * and adaptive text ink contrast.
 */
export function paintCharElement(
  el: HTMLElement,
  glow: number,
  accentRgb: RgbTriplet,
  baseInkRgb: RgbTriplet,
  peakHighlightRgb: RgbTriplet,
  reveal = 1,
  yOffset = 0,
  blurPx = 0,
): void {
  const rev = clamp01(reveal);
  el.style.opacity = rev.toFixed(3);
  el.style.transform =
    Math.abs(yOffset) > 0.04 ? `translate3d(0,${yOffset.toFixed(2)}px,0)` : 'none';
  el.style.filter = blurPx > 0.06 ? `blur(${blurPx.toFixed(2)}px)` : 'none';

  if (rev <= 0.01) {
    el.style.textShadow = 'none';
    return;
  }

  const g = clamp01(glow);
  const targetR = accentRgb[0] * 0.45 + peakHighlightRgb[0] * 0.55;
  const targetG = accentRgb[1] * 0.45 + peakHighlightRgb[1] * 0.55;
  const targetB = accentRgb[2] * 0.45 + peakHighlightRgb[2] * 0.55;

  const r = lerp(baseInkRgb[0], targetR, g) | 0;
  const gr = lerp(baseInkRgb[1], targetG, g) | 0;
  const b = lerp(baseInkRgb[2], targetB, g) | 0;

  el.style.color = `rgb(${r},${gr},${b})`;
  if (g > 0.08) {
    el.style.textShadow = `0 0 ${(8.5 * g).toFixed(1)}px rgba(${accentRgb[0]},${accentRgb[1]},${accentRgb[2]},${(g * 0.46 * rev).toFixed(3)})`;
  } else {
    el.style.textShadow = 'none';
  }
}
