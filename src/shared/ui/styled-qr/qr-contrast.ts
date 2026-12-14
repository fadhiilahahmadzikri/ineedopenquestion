import { QR_STUDIO_LIMITS, type QrStudioConfig } from '@/shared/config';

export interface QrContrastEvaluation {
  worstRatio: number;
  bestRatio: number;
  passesAa: boolean;
  sampledForegroundHexes: string[];
  sampledBackgroundHexes: string[];
}

function parseHexChannel(hex: string, offset: number): number {
  return Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
}

function toLinearSrgb(c: number): number {
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

export function hexToRelativeLuminance(hex: string): number | null {
  const normalized = hex.trim();
  if (!/^#[0-9A-Fa-f]{6}$/.test(normalized)) return null;
  const r = toLinearSrgb(parseHexChannel(normalized, 1));
  const g = toLinearSrgb(parseHexChannel(normalized, 3));
  const b = toLinearSrgb(parseHexChannel(normalized, 5));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function computeHexContrastRatio(foregroundHex: string, backgroundHex: string): number {
  const lumFg = hexToRelativeLuminance(foregroundHex);
  const lumBg = hexToRelativeLuminance(backgroundHex);
  if (lumFg === null || lumBg === null) return 1;
  const lighter = Math.max(lumFg, lumBg);
  const darker = Math.min(lumFg, lumBg);
  return Math.round(((lighter + 0.05) / (darker + 0.05)) * 100) / 100;
}

/**
 * Evaluates QR module legibility against representative dark-surface and glow-peak hexes
 * so camera scanners reliably lock onto transparent dots over animated backdrops.
 */
export function evaluateQrScanContrast(
  config: QrStudioConfig,
  backgroundSampleHexes: readonly string[] = [
    QR_STUDIO_LIMITS.FLAME_FLUID_BASE_HEX,
    QR_STUDIO_LIMITS.FLAME_FLUID_GLOW_SAMPLE_HEX,
  ],
): QrContrastEvaluation {
  const fgHexes =
    config.dotColorMode === 'gradient'
      ? [config.dotColor, config.dotGradientEnd, config.eyeColor]
      : [config.dotColor, config.eyeColor];

  const uniqueBg = Array.from(
    new Set(backgroundSampleHexes.filter((item) => /^#[0-9A-Fa-f]{6}$/.test(item))),
  );
  const sampledBg =
    uniqueBg.length > 0 ? uniqueBg : [QR_STUDIO_LIMITS.FLAME_FLUID_BASE_HEX];

  let worstRatio = Number.POSITIVE_INFINITY;
  let bestRatio = 0;

  for (const fg of fgHexes) {
    for (const bg of sampledBg) {
      const ratio = computeHexContrastRatio(fg, bg);
      if (ratio < worstRatio) worstRatio = ratio;
      if (ratio > bestRatio) bestRatio = ratio;
    }
  }

  if (!Number.isFinite(worstRatio)) worstRatio = 1;

  return {
    worstRatio,
    bestRatio,
    passesAa: worstRatio >= QR_STUDIO_LIMITS.MIN_CONTRAST_RATIO,
    sampledForegroundHexes: fgHexes,
    sampledBackgroundHexes: sampledBg,
  };
}
