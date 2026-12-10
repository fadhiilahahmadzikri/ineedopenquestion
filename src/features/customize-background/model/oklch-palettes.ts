import type {
  DashboardDitherConfig,
  DitherPalettePreset,
  DitherPalettePresetId,
  DitherThemeMode,
  DitherThemeTokens,
  OklchColor,
} from './types';

/**
 * Codebase obsidian/alabaster OKLCH tokens aligned directly with `src/app/styles/globals.css`.
 */
export const CODEBASE_THEME_TOKENS: Record<DitherThemeMode, DitherThemeTokens> = {
  dark: {
    bg: { l: 0.115, c: 0.01, h: 260 },
    surface: { l: 0.168, c: 0.012, h: 258 },
    border: { l: 0.28, c: 0.012, h: 260 },
    inkLow: { l: 0.23, c: 0.015, h: 260 },
    inkMid: { l: 0.39, c: 0.022, h: 258 },
    inkHigh: { l: 0.64, c: 0.026, h: 258 },
    accent: { l: 0.948, c: 0.004, h: 280 },
  },
  light: {
    bg: { l: 1.0, c: 0.0, h: 265 },
    surface: { l: 0.958, c: 0.004, h: 260 },
    border: { l: 0.91, c: 0.004, h: 265 },
    inkLow: { l: 0.87, c: 0.007, h: 262 },
    inkMid: { l: 0.64, c: 0.01, h: 262 },
    inkHigh: { l: 0.28, c: 0.01, h: 265 },
    accent: { l: 0.205, c: 0.006, h: 270 },
  },
};

export const DITHER_OKLCH_PALETTES: Readonly<Record<DitherPalettePresetId, DitherPalettePreset>> = {
  neutral: {
    id: 'neutral',
    name: 'Geist Neutral',
    badge: 'Mono',
    dark: {
      bg: { l: 0.115, c: 0.006, h: 260 },
      surface: { l: 0.168, c: 0.008, h: 260 },
      border: { l: 0.27, c: 0.008, h: 260 },
      inkLow: { l: 0.25, c: 0.008, h: 260 },
      inkMid: { l: 0.42, c: 0.01, h: 260 },
      inkHigh: { l: 0.72, c: 0.012, h: 260 },
      accent: { l: 0.93, c: 0.004, h: 260 },
    },
    light: {
      bg: { l: 0.99, c: 0.002, h: 260 },
      surface: { l: 0.96, c: 0.003, h: 260 },
      border: { l: 0.88, c: 0.005, h: 260 },
      inkLow: { l: 0.84, c: 0.005, h: 260 },
      inkMid: { l: 0.56, c: 0.006, h: 260 },
      inkHigh: { l: 0.18, c: 0.005, h: 260 },
      accent: { l: 0.15, c: 0.005, h: 260 },
    },
  },
  blue: {
    id: 'blue',
    name: 'Geist Blue',
    badge: '255 deg',
    dark: {
      bg: { l: 0.115, c: 0.01, h: 255 },
      surface: { l: 0.168, c: 0.012, h: 255 },
      border: { l: 0.28, c: 0.025, h: 255 },
      inkLow: { l: 0.26, c: 0.055, h: 255 },
      inkMid: { l: 0.48, c: 0.145, h: 255 },
      inkHigh: { l: 0.68, c: 0.195, h: 252 },
      accent: { l: 0.64, c: 0.205, h: 255 },
    },
    light: {
      bg: { l: 0.985, c: 0.006, h: 255 },
      surface: { l: 0.955, c: 0.01, h: 255 },
      border: { l: 0.86, c: 0.025, h: 255 },
      inkLow: { l: 0.82, c: 0.065, h: 255 },
      inkMid: { l: 0.6, c: 0.165, h: 255 },
      inkHigh: { l: 0.42, c: 0.195, h: 258 },
      accent: { l: 0.54, c: 0.215, h: 255 },
    },
  },
  teal: {
    id: 'teal',
    name: 'Geist Teal',
    badge: '190 deg',
    dark: {
      bg: { l: 0.115, c: 0.008, h: 195 },
      surface: { l: 0.168, c: 0.01, h: 195 },
      border: { l: 0.28, c: 0.025, h: 192 },
      inkLow: { l: 0.27, c: 0.045, h: 192 },
      inkMid: { l: 0.52, c: 0.105, h: 188 },
      inkHigh: { l: 0.76, c: 0.135, h: 184 },
      accent: { l: 0.72, c: 0.138, h: 186 },
    },
    light: {
      bg: { l: 0.985, c: 0.005, h: 190 },
      surface: { l: 0.955, c: 0.01, h: 190 },
      border: { l: 0.86, c: 0.025, h: 190 },
      inkLow: { l: 0.83, c: 0.055, h: 188 },
      inkMid: { l: 0.62, c: 0.115, h: 188 },
      inkHigh: { l: 0.4, c: 0.11, h: 192 },
      accent: { l: 0.55, c: 0.125, h: 188 },
    },
  },
  purple: {
    id: 'purple',
    name: 'Geist Violet',
    badge: '292 deg',
    dark: {
      bg: { l: 0.115, c: 0.01, h: 292 },
      surface: { l: 0.168, c: 0.014, h: 292 },
      border: { l: 0.29, c: 0.032, h: 292 },
      inkLow: { l: 0.27, c: 0.065, h: 292 },
      inkMid: { l: 0.48, c: 0.155, h: 292 },
      inkHigh: { l: 0.69, c: 0.195, h: 296 },
      accent: { l: 0.64, c: 0.215, h: 294 },
    },
    light: {
      bg: { l: 0.985, c: 0.006, h: 292 },
      surface: { l: 0.955, c: 0.012, h: 292 },
      border: { l: 0.86, c: 0.028, h: 292 },
      inkLow: { l: 0.82, c: 0.068, h: 292 },
      inkMid: { l: 0.58, c: 0.165, h: 292 },
      inkHigh: { l: 0.39, c: 0.185, h: 294 },
      accent: { l: 0.52, c: 0.215, h: 294 },
    },
  },
  amber: {
    id: 'amber',
    name: 'Geist Amber',
    badge: '75 deg',
    dark: {
      bg: { l: 0.115, c: 0.007, h: 75 },
      surface: { l: 0.168, c: 0.01, h: 75 },
      border: { l: 0.28, c: 0.022, h: 75 },
      inkLow: { l: 0.28, c: 0.05, h: 72 },
      inkMid: { l: 0.56, c: 0.125, h: 74 },
      inkHigh: { l: 0.8, c: 0.16, h: 78 },
      accent: { l: 0.77, c: 0.168, h: 75 },
    },
    light: {
      bg: { l: 0.988, c: 0.006, h: 80 },
      surface: { l: 0.958, c: 0.012, h: 80 },
      border: { l: 0.86, c: 0.028, h: 78 },
      inkLow: { l: 0.84, c: 0.065, h: 78 },
      inkMid: { l: 0.66, c: 0.145, h: 74 },
      inkHigh: { l: 0.44, c: 0.125, h: 68 },
      accent: { l: 0.64, c: 0.165, h: 72 },
    },
  },
  green: {
    id: 'green',
    name: 'Geist Green',
    badge: '148 deg',
    dark: {
      bg: { l: 0.115, c: 0.008, h: 150 },
      surface: { l: 0.168, c: 0.011, h: 150 },
      border: { l: 0.28, c: 0.025, h: 148 },
      inkLow: { l: 0.27, c: 0.055, h: 148 },
      inkMid: { l: 0.52, c: 0.13, h: 148 },
      inkHigh: { l: 0.74, c: 0.175, h: 146 },
      accent: { l: 0.7, c: 0.18, h: 148 },
    },
    light: {
      bg: { l: 0.985, c: 0.005, h: 148 },
      surface: { l: 0.955, c: 0.01, h: 148 },
      border: { l: 0.86, c: 0.025, h: 148 },
      inkLow: { l: 0.83, c: 0.06, h: 148 },
      inkMid: { l: 0.6, c: 0.14, h: 148 },
      inkHigh: { l: 0.38, c: 0.13, h: 150 },
      accent: { l: 0.54, c: 0.165, h: 148 },
    },
  },
  pink: {
    id: 'pink',
    name: 'Geist Pink',
    badge: '350 deg',
    dark: {
      bg: { l: 0.115, c: 0.009, h: 350 },
      surface: { l: 0.168, c: 0.012, h: 350 },
      border: { l: 0.28, c: 0.028, h: 350 },
      inkLow: { l: 0.27, c: 0.062, h: 350 },
      inkMid: { l: 0.5, c: 0.155, h: 350 },
      inkHigh: { l: 0.7, c: 0.195, h: 352 },
      accent: { l: 0.66, c: 0.215, h: 350 },
    },
    light: {
      bg: { l: 0.985, c: 0.006, h: 350 },
      surface: { l: 0.955, c: 0.01, h: 350 },
      border: { l: 0.86, c: 0.025, h: 350 },
      inkLow: { l: 0.82, c: 0.065, h: 350 },
      inkMid: { l: 0.6, c: 0.165, h: 350 },
      inkHigh: { l: 0.42, c: 0.175, h: 352 },
      accent: { l: 0.56, c: 0.215, h: 350 },
    },
  },
  red: {
    id: 'red',
    name: 'Geist Red',
    badge: '25 deg',
    dark: {
      bg: { l: 0.115, c: 0.009, h: 25 },
      surface: { l: 0.168, c: 0.012, h: 25 },
      border: { l: 0.28, c: 0.028, h: 25 },
      inkLow: { l: 0.27, c: 0.06, h: 25 },
      inkMid: { l: 0.49, c: 0.155, h: 25 },
      inkHigh: { l: 0.67, c: 0.2, h: 27 },
      accent: { l: 0.63, c: 0.22, h: 25 },
    },
    light: {
      bg: { l: 0.985, c: 0.005, h: 25 },
      surface: { l: 0.955, c: 0.01, h: 25 },
      border: { l: 0.86, c: 0.025, h: 25 },
      inkLow: { l: 0.83, c: 0.062, h: 25 },
      inkMid: { l: 0.6, c: 0.165, h: 25 },
      inkHigh: { l: 0.42, c: 0.18, h: 24 },
      accent: { l: 0.55, c: 0.215, h: 25 },
    },
  },
};

function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

function srgbGamma(x: number): number {
  const c = clamp01(x);
  return c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
}

function srgbLinearize(x: number): number {
  const c = clamp01(x);
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

/** Formats an OKLCH color object to a CSS `oklch(...)` string. */
export function oklchToCss(color: OklchColor, alpha = 1): string {
  const lStr = color.l.toFixed(3);
  const cStr = color.c.toFixed(3);
  const hStr = color.h.toFixed(1);
  return alpha < 1
    ? `oklch(${lStr} ${cStr} ${hStr} / ${(alpha * 100).toFixed(0)}%)`
    : `oklch(${lStr} ${cStr} ${hStr})`;
}

/** Converts pure OKLCH to gamut-clamped 8-bit sRGB channels using Bjorn Ottosson's transform. */
export function oklchToRgb({ l, c, h }: OklchColor): { r: number; g: number; b: number } {
  const hRad = (h * Math.PI) / 180;
  const a = c * Math.cos(hRad);
  const b = c * Math.sin(hRad);

  const l_ = l + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = l - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = l - 0.0894841775 * a - 1.291485548 * b;

  const l3 = l_ * l_ * l_;
  const m3 = m_ * m_ * m_;
  const s3 = s_ * s_ * s_;

  const rLin = +4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3;
  const gLin = -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3;
  const bLin = -0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3;

  return {
    r: Math.round(srgbGamma(rLin) * 255),
    g: Math.round(srgbGamma(gLin) * 255),
    b: Math.round(srgbGamma(bLin) * 255),
  };
}

export function oklchToHex(color: OklchColor): string {
  const { r, g, b } = oklchToRgb(color);
  const hex = (n: number) => n.toString(16).padStart(2, '0');
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}

/** Inverse sRGB hex (`#rrggbb`) to OKLCH coordinates for synced interactive picking. */
export function hexToOklch(hex: string): OklchColor | null {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return null;
  const raw = match[1]!;
  const r = srgbLinearize(parseInt(raw.slice(0, 2), 16) / 255);
  const g = srgbLinearize(parseInt(raw.slice(2, 4), 16) / 255);
  const b = srgbLinearize(parseInt(raw.slice(4, 6), 16) / 255);

  const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
  const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
  const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;

  const l_ = Math.cbrt(l);
  const m_ = Math.cbrt(m);
  const s_ = Math.cbrt(s);

  const bigL = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_;
  const aVal = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_;
  const bVal = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_;

  const chroma = Math.hypot(aVal, bVal);
  const rawHue = (Math.atan2(bVal, aVal) * 180) / Math.PI;
  const hue = (rawHue + 360) % 360;

  return {
    l: Math.round(clamp01(bigL) * 1000) / 1000,
    c: Math.round(Math.min(0.37, Math.max(0, chroma)) * 1000) / 1000,
    h: Math.round(hue * 10) / 10,
  };
}

/**
 * Derives balanced 3-step ink tokens from a user-picked custom OKLCH accent color
 * while anchoring canvas surface and borders cleanly to the active theme mode.
 */
export function deriveCustomOklchTokens(
  custom: OklchColor,
  mode: DitherThemeMode,
): DitherThemeTokens {
  const base = CODEBASE_THEME_TOKENS[mode];
  const h = Number.isFinite(custom.h) ? ((custom.h % 360) + 360) % 360 : 255;
  const c = Math.min(0.37, Math.max(0, custom.c));
  const l = Math.min(0.95, Math.max(0.15, custom.l));

  if (mode === 'dark') {
    const highL = Math.max(0.55, Math.min(0.88, l));
    const midL = Math.max(0.34, highL - 0.18);
    const lowL = Math.max(0.22, midL - 0.16);
    return {
      bg: base.bg,
      surface: base.surface,
      border: { l: 0.28, c: Math.min(0.03, c * 0.25), h },
      inkLow: { l: lowL, c: c * 0.42, h },
      inkMid: { l: midL, c: c * 0.78, h },
      inkHigh: { l: highL, c, h },
      accent: { l, c, h },
    };
  }

  const highL = Math.min(0.46, Math.max(0.22, l * 0.62));
  const midL = Math.min(0.66, highL + 0.18);
  const lowL = Math.min(0.86, midL + 0.18);
  return {
    bg: base.bg,
    surface: base.surface,
    border: { l: 0.88, c: Math.min(0.03, c * 0.22), h },
    inkLow: { l: lowL, c: c * 0.35, h },
    inkMid: { l: midL, c: c * 0.75, h },
    inkHigh: { l: highL, c, h },
    accent: { l, c, h },
  };
}

/** Resolves effective OKLCH palette tokens for either codebase, preset, or custom OKLCH source. */
export function resolveDitherThemeTokens(
  config: Pick<DashboardDitherConfig, 'colorSource' | 'paletteId' | 'customColor'>,
  mode: DitherThemeMode,
): DitherThemeTokens {
  if (config.colorSource === 'codebase') {
    return CODEBASE_THEME_TOKENS[mode];
  }
  if (config.colorSource === 'custom') {
    return deriveCustomOklchTokens(config.customColor, mode);
  }
  const preset = DITHER_OKLCH_PALETTES[config.paletteId] ?? DITHER_OKLCH_PALETTES.neutral;
  return preset[mode];
}
