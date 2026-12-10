import { DASHBOARD_DITHER_CONFIG } from '@/shared/config';
import { DitherMath } from './dither-math';
import { getDitherTextureById } from './strategies';
import type { DashboardDitherConfig, DitherTextureField } from './types';

function computeAnchorFeather(
  y: number,
  rows: number,
  activeH: number,
  anchor: DashboardDitherConfig['heightAnchor'],
): number {
  if (anchor === 'bottom') {
    const startY = rows - activeH;
    if (y < startY) return 0;
    return DitherMath.clamp01((y - startY) / Math.max(2, activeH * 0.18));
  }
  if (anchor === 'top') {
    if (y >= activeH) return 0;
    return DitherMath.clamp01((activeH - y) / Math.max(2, activeH * 0.18));
  }
  if (anchor === 'center') {
    const bandTop = Math.floor((rows - activeH) / 2);
    const bandBot = bandTop + activeH;
    if (y < bandTop || y >= bandBot) return 0;
    const half = activeH / 2;
    const dist = Math.abs(y - (bandTop + half)) / Math.max(1, half);
    return DitherMath.clamp01((1 - dist) * 3.5);
  }
  const halfBand = Math.max(1, Math.floor(activeH / 2));
  if (y >= halfBand && y < rows - halfBand) return 0;
  const distFromMidGap = y < halfBand ? halfBand - y : y - (rows - halfBand) + 1;
  return DitherMath.clamp01(distFromMidGap / Math.max(2, halfBand * 0.3));
}

function applyHeightMask(
  matrix: Uint8Array,
  cols: number,
  rows: number,
  config: DashboardDitherConfig,
): void {
  const heightRatio = DitherMath.clamp01(config.ditherHeight);
  if (heightRatio >= 0.995) return;

  const activeH = Math.max(2, Math.round(rows * heightRatio));
  for (let y = 0; y < rows; y++) {
    const feather = computeAnchorFeather(y, rows, activeH, config.heightAnchor);
    if (feather >= 1) continue;
    for (let x = 0; x < cols; x++) {
      const idx = y * cols + x;
      if (matrix[idx] === 0) continue;
      if (feather <= 0) {
        matrix[idx] = 0;
        continue;
      }
      const threshold =
        (DitherMath.bayer4(x, y) / 16) * 0.6 + DitherMath.hash2D(x, y, config.seed + 505) * 0.4;
      if (feather <= threshold) {
        matrix[idx] = 0;
      }
    }
  }
}

/**
 * Pure use case computing the quantized dither field matrix (`0..3`) and effective glyph shape
 * for any viewport or thumbnail dimension.
 */
export function executeGenerateTextureMatrix(
  width: number,
  height: number,
  config: DashboardDitherConfig,
): DitherTextureField {
  const strategy = getDitherTextureById(config.textureId);
  const cellStride = Math.max(1, config.pixelSize + config.gap);
  const cols = Math.max(DASHBOARD_DITHER_CONFIG.MIN_GRID_CELLS, Math.floor(width / cellStride));
  const rows = Math.max(DASHBOARD_DITHER_CONFIG.MIN_GRID_CELLS, Math.floor(height / cellStride));

  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const matrix = strategy.generate(cols, rows, config);
  applyHeightMask(matrix, cols, rows, config);
  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();

  return {
    strategy,
    width,
    height,
    cols,
    rows,
    matrix,
    shape: config.shapeOverride === 'auto' ? strategy.shape : config.shapeOverride,
    computeMs: Number((t1 - t0).toFixed(2)),
    totalCells: cols * rows,
  };
}
