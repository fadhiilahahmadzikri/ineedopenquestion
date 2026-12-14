import { z } from 'zod';
import {
  DEFAULT_QR_STUDIO_CONFIG,
  DITHER_PALETTE_IDS,
  DITHER_TEXTURE_IDS,
  QR_BACKGROUND_TYPES,
  QR_DITHER_SOURCES,
  QR_DOT_COLOR_MODES,
  QR_DOT_STYLES,
  QR_ERROR_CORRECTION_LEVELS,
  QR_EYE_STYLES,
  QR_FLUID_CURVE_MODES,
  QR_LOGO_MODES,
  QR_STUDIO_LIMITS,
  sanitizeDashboardDitherConfig,
  type DitherPalettePresetId,
  type DitherTextureId,
  type QrBackgroundType,
  type QrDitherSource,
  type QrDotColorMode,
  type QrDotStyle,
  type QrErrorCorrectionLevel,
  type QrEyeStyle,
  type QrFluidCurveMode,
  type QrLogoMode,
  type QrStudioConfig,
} from '@/shared/config';
import { normalizeHexColor } from './mascot-config-codec';

const VALID_BG = new Set<string>(QR_BACKGROUND_TYPES);
const VALID_CURVE = new Set<string>(QR_FLUID_CURVE_MODES);
const VALID_DITHER_SRC = new Set<string>(QR_DITHER_SOURCES);
const VALID_DOT = new Set<string>(QR_DOT_STYLES);
const VALID_EYE = new Set<string>(QR_EYE_STYLES);
const VALID_COLOR_MODE = new Set<string>(QR_DOT_COLOR_MODES);
const VALID_LOGO = new Set<string>(QR_LOGO_MODES);
const VALID_ECC = new Set<string>(QR_ERROR_CORRECTION_LEVELS);
const VALID_TEXTURES = new Set<string>(DITHER_TEXTURE_IDS);
const VALID_PALETTES = new Set<string>(DITHER_PALETTE_IDS);

export const qrConfigRecordSchema = z.record(z.string(), z.unknown());

function clampNumber(raw: unknown, min: number, max: number, fallback: number, roundInt = false): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  const clamped = Math.min(max, Math.max(min, raw));
  return roundInt ? Math.round(clamped) : Math.round(clamped * 100) / 100;
}

function pickEnum<T extends string>(raw: unknown, validSet: Set<string>, fallback: T): T {
  return typeof raw === 'string' && validSet.has(raw) ? (raw as T) : fallback;
}

/**
 * Normalizes untrusted JSONB or API QR configuration payloads against canonical bounds
 * and guarantees ECC Level H whenever a center logo punch-out is active.
 */
export function sanitizeQrConfig(raw: unknown): QrStudioConfig {
  const def = DEFAULT_QR_STUDIO_CONFIG;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...def, ditherCustomColor: { ...def.ditherCustomColor } };
  }

  const input = raw as Partial<Record<keyof QrStudioConfig, unknown>>;
  const normalizedDither = sanitizeDashboardDitherConfig({
    customColor: input.ditherCustomColor,
  });

  const logoMode = pickEnum<QrLogoMode>(input.logoMode, VALID_LOGO, def.logoMode);
  const rawEcc = pickEnum<QrErrorCorrectionLevel>(
    input.errorCorrectionLevel,
    VALID_ECC,
    def.errorCorrectionLevel,
  );

  return {
    backgroundType: pickEnum<QrBackgroundType>(input.backgroundType, VALID_BG, def.backgroundType),
    fluidCurveMode: pickEnum<QrFluidCurveMode>(
      input.fluidCurveMode,
      VALID_CURVE,
      def.fluidCurveMode,
    ),
    fluidSmokeIntensity: clampNumber(
      input.fluidSmokeIntensity,
      QR_STUDIO_LIMITS.MIN_FLUID_SMOKE,
      QR_STUDIO_LIMITS.MAX_FLUID_SMOKE,
      def.fluidSmokeIntensity,
    ),
    ditherSource: pickEnum<QrDitherSource>(input.ditherSource, VALID_DITHER_SRC, def.ditherSource),
    ditherTextureId: pickEnum<DitherTextureId>(
      input.ditherTextureId,
      VALID_TEXTURES,
      def.ditherTextureId,
    ),
    ditherPaletteId: pickEnum<DitherPalettePresetId>(
      input.ditherPaletteId,
      VALID_PALETTES,
      def.ditherPaletteId,
    ),
    ditherCustomColor: normalizedDither.customColor,
    ditherUseCustomColor:
      typeof input.ditherUseCustomColor === 'boolean'
        ? input.ditherUseCustomColor
        : def.ditherUseCustomColor,
    ditherOpacity: clampNumber(
      input.ditherOpacity,
      QR_STUDIO_LIMITS.MIN_DITHER_OPACITY,
      QR_STUDIO_LIMITS.MAX_DITHER_OPACITY,
      def.ditherOpacity,
    ),
    ditherAnimated:
      typeof input.ditherAnimated === 'boolean' ? input.ditherAnimated : def.ditherAnimated,
    dotStyle: pickEnum<QrDotStyle>(input.dotStyle, VALID_DOT, def.dotStyle),
    eyeStyle: pickEnum<QrEyeStyle>(input.eyeStyle, VALID_EYE, def.eyeStyle),
    dotColorMode: pickEnum<QrDotColorMode>(input.dotColorMode, VALID_COLOR_MODE, def.dotColorMode),
    dotColor: normalizeHexColor(input.dotColor) ?? def.dotColor,
    dotGradientEnd: normalizeHexColor(input.dotGradientEnd) ?? def.dotGradientEnd,
    eyeColor: normalizeHexColor(input.eyeColor) ?? def.eyeColor,
    logoMode,
    logoScalePct: clampNumber(
      input.logoScalePct,
      QR_STUDIO_LIMITS.MIN_LOGO_SCALE_PCT,
      QR_STUDIO_LIMITS.MAX_LOGO_SCALE_PCT,
      def.logoScalePct,
      true,
    ),
    showMascot: typeof input.showMascot === 'boolean' ? input.showMascot : def.showMascot,
    showTitle: typeof input.showTitle === 'boolean' ? input.showTitle : def.showTitle,
    errorCorrectionLevel: logoMode === 'none' ? rawEcc : 'H',
  };
}
