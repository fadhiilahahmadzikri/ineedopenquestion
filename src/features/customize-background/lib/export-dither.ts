'use client';

import { triggerBlobDownload, triggerJsonDownload } from '@/shared/lib/utils';
import { executeGenerateTextureMatrix } from '../model/generate-texture-matrix';
import { oklchToCss, resolveDitherThemeTokens } from '../model/oklch-palettes';
import type { DashboardDitherConfig, DitherThemeMode } from '../model/types';
import { renderDitherFieldToCanvas } from './canvas-dither-renderer';

/** Downloads the active dither configuration alongside computed OKLCH token values as JSON. */
export function exportDitherPresetJson(
  config: DashboardDitherConfig,
  mode: DitherThemeMode,
): void {
  const tokens = resolveDitherThemeTokens(config, mode);
  triggerJsonDownload(
    {
      textureId: config.textureId,
      mode,
      colorSource: config.colorSource,
      paletteId: config.paletteId,
      customColor: config.customColor,
      oklchTokens: {
        bg: oklchToCss(tokens.bg),
        surface: oklchToCss(tokens.surface),
        inkLow: oklchToCss(tokens.inkLow),
        inkMid: oklchToCss(tokens.inkMid),
        inkHigh: oklchToCss(tokens.inkHigh),
        accent: oklchToCss(tokens.accent),
      },
      config,
    },
    `dither-${config.textureId}-${mode}.json`,
  );
}

/** Renders the current dither texture onto an offscreen HiDPI canvas and downloads it as PNG. */
export function exportDitherTexturePng(
  width: number,
  height: number,
  config: DashboardDitherConfig,
  mode: DitherThemeMode,
): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof document === 'undefined') {
      resolve(false);
      return;
    }
    const safeW = Math.max(320, Math.round(width));
    const safeH = Math.max(240, Math.round(height));
    const canvas = document.createElement('canvas');
    const field = executeGenerateTextureMatrix(safeW, safeH, config);
    renderDitherFieldToCanvas(canvas, field, {
      config,
      mode,
      transparentBackground: false,
      dpr: 1,
    });

    canvas.toBlob((blob) => {
      if (!blob) {
        resolve(false);
        return;
      }
      triggerBlobDownload(blob, `dither-${config.textureId}-${mode}.png`);
      resolve(true);
    }, 'image/png');
  });
}
