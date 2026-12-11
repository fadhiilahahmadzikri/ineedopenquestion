import type { ArtColorSpace } from './types';

export type Vec3 = [number, number, number];

// CIE Lab (D50) constants from CSS Color 4
const LAB_KAPPA = 24389 / 27;
const LAB_EPSILON = 216 / 24389;
const D50_X = 0.3457 / 0.3585;
const D50_Y = 1.0;
const D50_Z = (1.0 - 0.3457 - 0.3585) / 0.3585;

// 4096-entry lookup table for fast linear sRGB -> 8-bit sRGB encoding
const GAMMA_LUT = new Uint8Array(4096);
for (let i = 0; i < 4096; i++) {
  const c = i / 4095;
  const v = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
  GAMMA_LUT[i] = Math.max(0, Math.min(255, Math.round(v * 255)));
}

export function linearToSrgbByte(c: number): number {
  if (c <= 0) return 0;
  if (c >= 1) return 255;
  return GAMMA_LUT[(c * 4095 + 0.5) | 0] ?? 0;
}

function srgbToLinear(c: number): number {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

function parseAngleDeg(token: string): number {
  const t = token.trim().toLowerCase();
  if (t === 'none') return 0;
  const val = parseFloat(t);
  if (Number.isNaN(val)) return 0;
  if (t.endsWith('rad')) return (val * 180) / Math.PI;
  if (t.endsWith('grad')) return val * 0.9;
  if (t.endsWith('turn')) return val * 360;
  return val;
}

function parseNumberOrPercent(token: string, pctRef: number): number {
  const t = token.trim().toLowerCase();
  if (t === 'none') return 0;
  const val = parseFloat(t);
  if (Number.isNaN(val)) return 0;
  return t.endsWith('%') ? (val / 100) * pctRef : val;
}

/** Converts OKLab (L, a, b) to linear sRGB (r, g, b). */
export function oklabToLinearRgb(L: number, a: number, b: number): Vec3 {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  return [
    +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

/** Converts linear sRGB (r, g, b) to OKLab (L, a, b). */
export function linearRgbToOklab(r: number, g: number, b: number): Vec3 {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);

  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** Converts CIE Lab D50 (L, a, b) to linear sRGB with Bradford D50 -> D65 chromatic adaptation. */
export function cieLabToLinearRgb(L: number, a: number, b: number): Vec3 {
  const fy = (L + 16) / 116;
  const fx = a / 500 + fy;
  const fz = fy - b / 200;

  const fx3 = fx * fx * fx;
  const fz3 = fz * fz * fz;

  const xr = fx3 > LAB_EPSILON ? fx3 : (116 * fx - 16) / LAB_KAPPA;
  const yr = L > LAB_KAPPA * LAB_EPSILON ? fy * fy * fy : L / LAB_KAPPA;
  const zr = fz3 > LAB_EPSILON ? fz3 : (116 * fz - 16) / LAB_KAPPA;

  const x50 = xr * D50_X;
  const y50 = yr * D50_Y;
  const z50 = zr * D50_Z;

  const x65 = 0.9554734527042182 * x50 - 0.023098536874261423 * y50 + 0.0632593086610217 * z50;
  const y65 = -0.028369706963208136 * x50 + 1.0099954580058226 * y50 + 0.021041398966943008 * z50;
  const z65 = 0.012314001688319899 * x50 - 0.020507696433477912 * y50 + 1.3303659366080753 * z50;

  return [
    3.2409699419045213 * x65 - 1.5373831775700935 * y65 - 0.4986107602930033 * z65,
    -0.9692436362808798 * x65 + 1.8759675015077206 * y65 + 0.04155505740717561 * z65,
    0.05563007969699361 * x65 - 0.20397695888897657 * y65 + 1.0569715142428786 * z65,
  ];
}

/** Converts linear sRGB (r, g, b) to CIE Lab D50 with Bradford D65 -> D50 chromatic adaptation. */
export function linearRgbToCieLab(r: number, g: number, b: number): Vec3 {
  const x65 = 0.4123907992659595 * r + 0.357584339383878 * g + 0.1804807884018343 * b;
  const y65 = 0.21263900587151036 * r + 0.715168678767756 * g + 0.07219231536073371 * b;
  const z65 = 0.01933081871559185 * r + 0.11919477979462599 * g + 0.9505321522496607 * b;

  const x50 = 1.0479298208405488 * x65 + 0.022946793341019088 * y65 - 0.05019222954313557 * z65;
  const y50 = 0.029627815688159344 * x65 + 0.990434484573249 * y65 - 0.01707382502938514 * z65;
  const z50 = -0.009243058152591178 * x65 + 0.015055144896577895 * y65 + 0.7518742899580008 * z65;

  const f = (t: number) => (t > LAB_EPSILON ? Math.cbrt(t) : (LAB_KAPPA * t + 16) / 116);
  const fx = f(x50 / D50_X);
  const fy = f(y50 / D50_Y);
  const fz = f(z50 / D50_Z);

  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

/**
 * Parses `oklch(...)`, `lch(...)`, or `#hex` strings into perceptual `oklab` (`oklch`)
 * or `lab` (`lch`) coordinates for artifact-free color gradient interpolation.
 */
export function parseColorToSpace(color: string, target: ArtColorSpace): Vec3 {
  const s = color.trim().toLowerCase();

  const oklchMatch = /^oklch\(\s*([^)]+)\s*\)$/.exec(s);
  if (oklchMatch?.[1]) {
    const channelGroup = oklchMatch[1].split('/')[0] ?? '';
    const parts = channelGroup.trim().split(/[\s,]+/);
    const L = parseNumberOrPercent(parts[0] ?? '0.5', 1);
    const C = parseNumberOrPercent(parts[1] ?? '0', 0.4);
    const H = parseAngleDeg(parts[2] ?? '0');
    const rad = (H * Math.PI) / 180;
    const a = C * Math.cos(rad);
    const b = C * Math.sin(rad);
    if (target === 'oklch') return [L, a, b];
    const [r, g, bl] = oklabToLinearRgb(L, a, b);
    return linearRgbToCieLab(r, g, bl);
  }

  const lchMatch = /^lch\(\s*([^)]+)\s*\)$/.exec(s);
  if (lchMatch?.[1]) {
    const channelGroup = lchMatch[1].split('/')[0] ?? '';
    const parts = channelGroup.trim().split(/[\s,]+/);
    const L = parseNumberOrPercent(parts[0] ?? '50', 100);
    const C = parseNumberOrPercent(parts[1] ?? '0', 150);
    const H = parseAngleDeg(parts[2] ?? '0');
    const rad = (H * Math.PI) / 180;
    const a = C * Math.cos(rad);
    const b = C * Math.sin(rad);
    if (target === 'lch') return [L, a, b];
    const [r, g, bl] = cieLabToLinearRgb(L, a, b);
    return linearRgbToOklab(r, g, bl);
  }

  let h = s.replace(/^#/, '');
  if (h.length === 3) {
    h = `${h.charAt(0)}${h.charAt(0)}${h.charAt(1)}${h.charAt(1)}${h.charAt(2)}${h.charAt(2)}`;
  }
  const n = /^[0-9a-f]{6}$/i.test(h) ? parseInt(h, 16) : 0x808080;
  const r = srgbToLinear((n >> 16) & 255);
  const g = srgbToLinear((n >> 8) & 255);
  const bl = srgbToLinear(n & 255);
  return target === 'lch' ? linearRgbToCieLab(r, g, bl) : linearRgbToOklab(r, g, bl);
}
