import type { DashboardDitherConfig } from './types';

const BAYER_4X4_MATRIX = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
] as const;

const BAYER_8X8_MATRIX = [
  [0, 32, 8, 40, 2, 34, 10, 42],
  [48, 16, 56, 24, 50, 18, 58, 26],
  [12, 44, 4, 36, 14, 46, 6, 38],
  [60, 28, 52, 20, 62, 30, 54, 22],
  [3, 35, 11, 43, 1, 33, 9, 41],
  [51, 19, 59, 27, 49, 17, 57, 25],
  [15, 47, 7, 39, 13, 45, 5, 37],
  [63, 31, 55, 23, 61, 29, 53, 21],
] as const;

const HALFTONE_4X4_MATRIX = [
  [12, 5, 6, 13],
  [4, 0, 1, 7],
  [11, 3, 2, 8],
  [15, 10, 9, 14],
] as const;

const DIAMOND_6X6_MATRIX = [
  [35, 29, 21, 22, 30, 34],
  [28, 16, 10, 11, 17, 31],
  [20, 9, 1, 2, 12, 23],
  [19, 8, 0, 3, 13, 24],
  [27, 15, 7, 6, 14, 32],
  [33, 26, 18, 25, 4, 5],
] as const;

/**
 * Deterministic procedural noise, threshold matrices, and quantization helpers
 * for all 50 dither texture algorithms.
 */
export const DitherMath = {
  clamp01(v: number): number {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  },

  hash2D(x: number, y: number, seed = 1337): number {
    let h =
      Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 1442695041);
    h = (h ^ (h >>> 13)) | 0;
    h = Math.imul(h, 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  },

  smoothstep(t: number): number {
    return t * t * (3 - 2 * t);
  },

  valueNoise2D(x: number, y: number, seed = 1337): number {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = this.smoothstep(x - xi);
    const yf = this.smoothstep(y - yi);

    const n00 = this.hash2D(xi, yi, seed);
    const n10 = this.hash2D(xi + 1, yi, seed);
    const n01 = this.hash2D(xi, yi + 1, seed);
    const n11 = this.hash2D(xi + 1, yi + 1, seed);

    const nx0 = n00 + (n10 - n00) * xf;
    const nx1 = n01 + (n11 - n01) * xf;
    return nx0 + (nx1 - nx0) * yf;
  },

  fbm2D(x: number, y: number, seed = 1337, octaves = 3): number {
    let value = 0;
    let amp = 0.5;
    let freq = 1.0;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
      value += amp * this.valueNoise2D(x * freq, y * freq, seed + i * 97);
      norm += amp;
      amp *= 0.5;
      freq *= 2.02;
    }
    return value / norm;
  },

  r2Noise(x: number, y: number, seed = 1337): number {
    const g = 1.324717957244746;
    const a1 = 1.0 / g;
    const a2 = 1.0 / (g * g);
    const v = (x * a1 + y * a2 + (seed % 1000) * 0.6180339887) % 1;
    return v < 0 ? v + 1 : v;
  },

  interleavedGradientNoise(x: number, y: number, seed = 1337): number {
    const sx = x + (seed % 97) * 0.37;
    const sy = y + ((seed >>> 4) % 89) * 0.53;
    const f = 0.06711056 * sx + 0.00583715 * sy;
    const v = (52.9829189 * (f - Math.floor(f))) % 1;
    return v < 0 ? v + 1 : v;
  },

  voronoi2D(x: number, y: number, seed = 1337): { f1: number; edge: number } {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    let minD1 = 99;
    let minD2 = 99;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const cx = xi + dx;
        const cy = yi + dy;
        const px = cx + this.hash2D(cx, cy, seed);
        const py = cy + this.hash2D(cx, cy, seed + 541);
        const d = Math.hypot(x - px, y - py);
        if (d < minD1) {
          minD2 = minD1;
          minD1 = d;
        } else if (d < minD2) {
          minD2 = d;
        }
      }
    }
    return { f1: minD1, edge: minD2 - minD1 };
  },

  bayer4(x: number, y: number): number {
    const xi = ((x % 4) + 4) % 4;
    const yi = ((y % 4) + 4) % 4;
    return BAYER_4X4_MATRIX[yi]![xi]!;
  },

  bayer8(x: number, y: number): number {
    const xi = ((x % 8) + 8) % 8;
    const yi = ((y % 8) + 8) % 8;
    return BAYER_8X8_MATRIX[yi]![xi]!;
  },

  halftone4(x: number, y: number): number {
    const xi = ((x % 4) + 4) % 4;
    const yi = ((y % 4) + 4) % 4;
    return HALFTONE_4X4_MATRIX[yi]![xi]!;
  },

  diamond6(x: number, y: number): number {
    const xi = ((x % 6) + 6) % 6;
    const yi = ((y % 6) + 6) % 6;
    return DIAMOND_6X6_MATRIX[yi]![xi]!;
  },

  shapeSignal(rawSignal: number, density: number, contrast: number, invert: boolean): number {
    let s = invert ? 1 - rawSignal : rawSignal;
    s = (s - 0.5) * contrast + 0.5;
    s = s + (density - 0.55) * 1.15;
    return this.clamp01(s);
  },

  quantizeMultiLevel(signal: number, threshold: number): number {
    if (signal <= threshold) return 0;
    const excess = signal - threshold;
    if (excess > 0.42) return 3;
    if (excess > 0.18) return 2;
    return 1;
  },
};

export type ErrorDiffusionKernel = ReadonlyArray<readonly [number, number, number]>;

/**
 * Shared 4-state error-diffusion solver used by Floyd-Steinberg, Atkinson, Stucki,
 * Jarvis-Judice-Ninke, Burkes, and Sierra Lite algorithms.
 */
export function runErrorDiffusion(
  width: number,
  height: number,
  signalFn: (nx: number, ny: number, x: number, y: number) => number,
  kernel: ErrorDiffusionKernel,
  divisor: number,
  config: DashboardDitherConfig,
): Uint8Array {
  const { density, contrast, invert } = config;
  const buf = new Float32Array(width * height);
  const out = new Uint8Array(width * height);

  for (let y = 0; y < height; y++) {
    const ny = height > 1 ? y / (height - 1) : 0;
    for (let x = 0; x < width; x++) {
      const nx = width > 1 ? x / (width - 1) : 0;
      buf[y * width + x] = DitherMath.shapeSignal(signalFn(nx, ny, x, y), density, contrast, invert);
    }
  }

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const oldVal = buf[idx]!;
      let newVal = 0;
      let level = 0;
      if (oldVal > 0.78) {
        newVal = 1.0;
        level = 3;
      } else if (oldVal > 0.52) {
        newVal = 0.66;
        level = 2;
      } else if (oldVal > 0.28) {
        newVal = 0.33;
        level = 1;
      }
      out[idx] = level;

      const err = oldVal - newVal;
      for (let k = 0; k < kernel.length; k++) {
        const tap = kernel[k]!;
        const nx = x + tap[0];
        const ny = y + tap[1];
        if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
          buf[ny * width + nx] = buf[ny * width + nx]! + (err * tap[2]) / divisor;
        }
      }
    }
  }
  return out;
}
