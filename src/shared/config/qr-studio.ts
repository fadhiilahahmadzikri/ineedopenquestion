import type { DitherPalettePresetId, DitherTextureId, OklchColor } from './dither';

export const QR_BACKGROUND_TYPES = ['flame_fluid', 'dither'] as const;
export type QrBackgroundType = (typeof QR_BACKGROUND_TYPES)[number];

export const QR_FLUID_CURVE_MODES = ['dome', 'bowl'] as const;
export type QrFluidCurveMode = (typeof QR_FLUID_CURVE_MODES)[number];

export const QR_DITHER_SOURCES = ['dashboard', 'custom'] as const;
export type QrDitherSource = (typeof QR_DITHER_SOURCES)[number];

export const QR_DOT_STYLES = ['dots', 'rounded', 'square'] as const;
export type QrDotStyle = (typeof QR_DOT_STYLES)[number];

export const QR_EYE_STYLES = ['rounded', 'circle', 'square'] as const;
export type QrEyeStyle = (typeof QR_EYE_STYLES)[number];

export const QR_DOT_COLOR_MODES = ['solid', 'gradient'] as const;
export type QrDotColorMode = (typeof QR_DOT_COLOR_MODES)[number];

export const QR_LOGO_MODES = ['brand', 'mascot', 'none'] as const;
export type QrLogoMode = (typeof QR_LOGO_MODES)[number];

export const QR_ERROR_CORRECTION_LEVELS = ['M', 'Q', 'H'] as const;
export type QrErrorCorrectionLevel = (typeof QR_ERROR_CORRECTION_LEVELS)[number];

export interface QrStudioConfig {
  backgroundType: QrBackgroundType;
  fluidCurveMode: QrFluidCurveMode;
  fluidSmokeIntensity: number;
  ditherSource: QrDitherSource;
  ditherTextureId: DitherTextureId;
  ditherPaletteId: DitherPalettePresetId;
  ditherCustomColor: OklchColor;
  ditherUseCustomColor: boolean;
  ditherOpacity: number;
  ditherAnimated: boolean;
  dotStyle: QrDotStyle;
  eyeStyle: QrEyeStyle;
  dotColorMode: QrDotColorMode;
  dotColor: string;
  dotGradientEnd: string;
  eyeColor: string;
  logoMode: QrLogoMode;
  logoScalePct: number;
  showMascot: boolean;
  showTitle: boolean;
  errorCorrectionLevel: QrErrorCorrectionLevel;
}

export const QR_BRAND_PNG_PATH = '/images/ghost-mascot.png';

export const QR_STUDIO_LIMITS = {
  MIN_FLUID_SMOKE: 0.55,
  MAX_FLUID_SMOKE: 1.48,
  DEFAULT_FLUID_SMOKE: 1.08,
  MIN_DITHER_OPACITY: 0.2,
  MAX_DITHER_OPACITY: 1.0,
  DEFAULT_DITHER_OPACITY: 0.85,
  MIN_LOGO_SCALE_PCT: 16,
  MAX_LOGO_SCALE_PCT: 28,
  DEFAULT_LOGO_SCALE_PCT: 26,
  MIN_CONTRAST_RATIO: 4.5,
  CHANGE_EVENT: 'oq:qr-studio-change',
  SYNC_CHANNEL_NAME: 'oq:qr-studio-sync',
  EXPORT_WIDTH_PX: 1080,
  EXPORT_HEIGHT_PX: 1560,
  FLAME_FLUID_BASE_HEX: '#060911',
  FLAME_FLUID_GLOW_SAMPLE_HEX: '#1D4ED8',
  QUIET_ZONE_MODULES: 3,
} as const;

export const DEFAULT_QR_STUDIO_CONFIG: QrStudioConfig = {
  backgroundType: 'flame_fluid',
  fluidCurveMode: 'dome',
  fluidSmokeIntensity: QR_STUDIO_LIMITS.DEFAULT_FLUID_SMOKE,
  ditherSource: 'dashboard',
  ditherTextureId: 'bottom-cascade',
  ditherPaletteId: 'blue',
  ditherCustomColor: { l: 0.68, c: 0.14, h: 245 },
  ditherUseCustomColor: false,
  ditherOpacity: QR_STUDIO_LIMITS.DEFAULT_DITHER_OPACITY,
  ditherAnimated: true,
  dotStyle: 'dots',
  eyeStyle: 'rounded',
  dotColorMode: 'gradient',
  dotColor: '#FFFFFF',
  dotGradientEnd: '#BAE6FD',
  eyeColor: '#FFFFFF',
  logoMode: 'brand',
  logoScalePct: QR_STUDIO_LIMITS.DEFAULT_LOGO_SCALE_PCT,
  showMascot: true,
  showTitle: true,
  errorCorrectionLevel: 'H',
};

export interface QrStudioPreset {
  id: string;
  label: string;
  description: string;
  patch: Partial<QrStudioConfig>;
}

export const QR_STUDIO_PRESETS: ReadonlyArray<QrStudioPreset> = [
  {
    id: 'vapor-glacier',
    label: 'Flame Vapor Es',
    description: 'Gelombang api biru kobalt dengan titik QR gradasi putih ke biru es.',
    patch: {
      backgroundType: 'flame_fluid',
      fluidCurveMode: 'dome',
      fluidSmokeIntensity: 1.08,
      dotStyle: 'dots',
      eyeStyle: 'rounded',
      dotColorMode: 'gradient',
      dotColor: '#FFFFFF',
      dotGradientEnd: '#BAE6FD',
      eyeColor: '#FFFFFF',
      logoMode: 'brand',
    },
  },
  {
    id: 'vapor-emerald',
    label: 'Flame Mint Cerah',
    description: 'Asap kobalt dengan titik bulat gradasi zamrud terang kontras tinggi.',
    patch: {
      backgroundType: 'flame_fluid',
      fluidCurveMode: 'bowl',
      fluidSmokeIntensity: 1.24,
      dotStyle: 'dots',
      eyeStyle: 'circle',
      dotColorMode: 'gradient',
      dotColor: '#ECFDF5',
      dotGradientEnd: '#A7F3D0',
      eyeColor: '#D1FAE5',
      logoMode: 'brand',
    },
  },
  {
    id: 'vapor-amber',
    label: 'Flame Emas Kontras',
    description: 'Titik kuning gading hangat di atas kabut gelap untuk ruang redup.',
    patch: {
      backgroundType: 'flame_fluid',
      fluidCurveMode: 'dome',
      fluidSmokeIntensity: 1.0,
      dotStyle: 'dots',
      eyeStyle: 'rounded',
      dotColorMode: 'gradient',
      dotColor: '#FFFBEB',
      dotGradientEnd: '#FDE68A',
      eyeColor: '#FEF3C7',
      logoMode: 'mascot',
    },
  },
  {
    id: 'dither-dashboard',
    label: 'Dithering Akun',
    description: 'Mengikuti pola background OKLCH dithering dari pengaturan studio.',
    patch: {
      backgroundType: 'dither',
      ditherSource: 'dashboard',
      dotStyle: 'dots',
      eyeStyle: 'rounded',
      dotColorMode: 'solid',
      dotColor: '#F8FAFC',
      eyeColor: '#FFFFFF',
      logoMode: 'brand',
    },
  },
  {
    id: 'dither-aurora',
    label: 'Dither Aurora Bulat',
    description: 'Tekstur halftones radial khusus dengan sudut mata QR melingkar.',
    patch: {
      backgroundType: 'dither',
      ditherSource: 'custom',
      ditherTextureId: 'aurora-soft-matrix',
      ditherPaletteId: 'teal',
      ditherOpacity: 0.78,
      ditherAnimated: true,
      dotStyle: 'dots',
      eyeStyle: 'circle',
      dotColorMode: 'gradient',
      dotColor: '#F0FDF4',
      dotGradientEnd: '#5EEAD4',
      eyeColor: '#CCFBF1',
      logoMode: 'brand',
    },
  },
];
