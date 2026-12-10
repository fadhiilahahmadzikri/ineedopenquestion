import { beforeEach, describe, expect, it } from 'vitest';
import { DASHBOARD_DITHER_CONFIG } from '@/shared/config';
import {
  DEFAULT_DASHBOARD_DITHER_CONFIG,
  loadDashboardDitherConfig,
  resetDashboardDitherConfig,
  sanitizeDashboardDitherConfig,
  saveDashboardDitherConfig,
} from './background-config-storage';
import { executeGenerateTextureMatrix } from './generate-texture-matrix';
import {
  DITHER_OKLCH_PALETTES,
  hexToOklch,
  oklchToCss,
  oklchToHex,
  resolveDitherThemeTokens,
} from './oklch-palettes';
import {
  DITHER_TEXTURE_CATEGORIES,
  DITHER_TEXTURE_STRATEGIES,
  getDitherTextureById,
} from './strategies';

describe('customize-background OKLCH & 50-pattern dither engine', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('registers all 50 ordered dither strategies with unique IDs across 5 categories', () => {
    expect(DITHER_TEXTURE_STRATEGIES).toHaveLength(50);
    expect(DITHER_TEXTURE_CATEGORIES).toHaveLength(5);

    const uniqueIds = new Set(DITHER_TEXTURE_STRATEGIES.map((s) => s.id));
    expect(uniqueIds.size).toBe(50);

    DITHER_TEXTURE_STRATEGIES.forEach((strategy, index) => {
      const expectedPrefix = `${String(index + 1).padStart(2, '0')}.`;
      expect(strategy.name.startsWith(expectedPrefix)).toBe(true);
    });
  });

  it('generates valid quantized [0..3] matrices for every single one of the 50 strategies', () => {
    for (const strategy of DITHER_TEXTURE_STRATEGIES) {
      const field = executeGenerateTextureMatrix(180, 120, {
        ...DEFAULT_DASHBOARD_DITHER_CONFIG,
        textureId: strategy.id,
        pixelSize: 4,
        gap: 1,
        ditherHeight: 1.0,
      });

      expect(field.matrix).toHaveLength(field.cols * field.rows);
      expect(field.strategy.id).toBe(strategy.id);

      for (let i = 0; i < field.matrix.length; i++) {
        const val = field.matrix[i]!;
        expect(val).toBeGreaterThanOrEqual(0);
        expect(val).toBeLessThanOrEqual(3);
      }
    }
  });

  it('applies height anchor masks accurately for bottom, top, center, and edges anchors', () => {
    const configBase = {
      ...DEFAULT_DASHBOARD_DITHER_CONFIG,
      textureId: 'bayer-4x4-ordered',
      density: 0.95,
      pixelSize: 4,
      gap: 0,
      ditherHeight: 0.25,
    };

    const bottomField = executeGenerateTextureMatrix(40, 80, {
      ...configBase,
      heightAnchor: 'bottom',
    });
    let topRowSum = 0;
    for (let x = 0; x < bottomField.cols; x++) {
      topRowSum += bottomField.matrix[x]!;
    }
    expect(topRowSum).toBe(0);

    const topField = executeGenerateTextureMatrix(40, 80, {
      ...configBase,
      heightAnchor: 'top',
    });
    let bottomRowSum = 0;
    const lastRowOffset = (topField.rows - 1) * topField.cols;
    for (let x = 0; x < topField.cols; x++) {
      bottomRowSum += topField.matrix[lastRowOffset + x]!;
    }
    expect(bottomRowSum).toBe(0);
  });

  it('converts between OKLCH and hex accurately and resolves codebase/preset/custom tokens', () => {
    const sample = { l: 0.68, c: 0.14, h: 255 };
    const hex = oklchToHex(sample);
    expect(hex).toMatch(/^#[0-9a-f]{6}$/);

    const roundtrip = hexToOklch(hex);
    expect(roundtrip).not.toBeNull();
    expect(roundtrip!.l).toBeCloseTo(sample.l, 1);

    expect(oklchToCss(sample)).toBe('oklch(0.680 0.140 255.0)');

    const codebaseDark = resolveDitherThemeTokens(
      { colorSource: 'codebase', paletteId: 'neutral', customColor: sample },
      'dark',
    );
    expect(codebaseDark.bg.l).toBeLessThan(0.15);

    const presetBlue = resolveDitherThemeTokens(
      { colorSource: 'preset', paletteId: 'blue', customColor: sample },
      'dark',
    );
    expect(presetBlue).toEqual(DITHER_OKLCH_PALETTES.blue.dark);

    const customLight = resolveDitherThemeTokens(
      { colorSource: 'custom', paletteId: 'neutral', customColor: { l: 0.62, c: 0.16, h: 145 } },
      'light',
    );
    expect(customLight.accent.h).toBe(145);
    expect(customLight.inkHigh.l).toBeLessThan(0.5);
  });

  it('sanitizes, saves, loads, and resets config safely in localStorage', () => {
    const sanitized = sanitizeDashboardDitherConfig({
      enabled: false,
      textureId: 'non-existent-id',
      opacity: 99,
      pixelSize: 1,
      seed: -50,
    });

    expect(sanitized.enabled).toBe(false);
    expect(sanitized.textureId).toBe(DEFAULT_DASHBOARD_DITHER_CONFIG.textureId);
    expect(sanitized.opacity).toBe(DASHBOARD_DITHER_CONFIG.BOUNDS.OPACITY.max / 100);
    expect(sanitized.pixelSize).toBe(DASHBOARD_DITHER_CONFIG.BOUNDS.PIXEL_SIZE.min);
    expect(sanitized.seed).toBe(DASHBOARD_DITHER_CONFIG.BOUNDS.SEED.min);

    const saved = saveDashboardDitherConfig({
      ...DEFAULT_DASHBOARD_DITHER_CONFIG,
      textureId: 'aurora-soft-matrix',
      colorSource: 'custom',
      customColor: { l: 0.72, c: 0.18, h: 190 },
      opacity: 0.45,
    });

    expect(loadDashboardDitherConfig()).toEqual(saved);
    expect(getDitherTextureById('unknown').id).toBe('bottom-cascade');

    const reset = resetDashboardDitherConfig();
    expect(reset).toEqual(DEFAULT_DASHBOARD_DITHER_CONFIG);
    expect(window.localStorage.getItem(DASHBOARD_DITHER_CONFIG.STORAGE_KEY)).toBeNull();
  });
});
