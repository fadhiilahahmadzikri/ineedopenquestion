import { DitherMath } from '../dither-math';
import type { DashboardDitherConfig } from '../types';

/**
 * Evaluates a per-pixel signal against a spatial or ordered threshold without allocating per-cell objects.
 */
export function runThresholdDither(
  width: number,
  height: number,
  config: DashboardDitherConfig,
  rawFn: (nx: number, ny: number, x: number, y: number) => number,
  thresholdFn: (nx: number, ny: number, x: number, y: number) => number,
): Uint8Array {
  const out = new Uint8Array(width * height);
  const wDenom = Math.max(1, width - 1);
  const hDenom = Math.max(1, height - 1);

  for (let y = 0; y < height; y++) {
    const ny = y / hDenom;
    for (let x = 0; x < width; x++) {
      const nx = x / wDenom;
      const shaped = DitherMath.shapeSignal(
        rawFn(nx, ny, x, y),
        config.density,
        config.contrast,
        config.invert,
      );
      out[y * width + x] = DitherMath.quantizeMultiLevel(shaped, thresholdFn(nx, ny, x, y));
    }
  }

  return out;
}
