import { DEFAULT_FOG_COLOR } from './constants';

export type RgbColor = readonly [number, number, number];
export type MutableRgbColor = [number, number, number];

export interface FlameColorRamp {
  deep: RgbColor;
  mid: RgbColor;
  bright: RgbColor;
  core: RgbColor;
}

export interface GhostPalette {
  ramp: readonly [RgbColor, RgbColor, RgbColor, RgbColor, RgbColor];
  cavity: RgbColor;
  darkVoid: RgbColor;
  darkShadow: RgbColor;
  darkWisp: RgbColor;
  mouthOutline: RgbColor;
  mouthDeep: RgbColor;
  mouthMid: RgbColor;
  mouthTongue: RgbColor;
  mouthTongueLit: RgbColor;
  mouthTeeth: RgbColor;
  mouthTeethShade: RgbColor;
  blush: RgbColor;
  angryMark: RgbColor;
  angryMarkLight: RgbColor;
  angryRim: RgbColor;
  angryUnderGlow: RgbColor;
  zzzColor: RgbColor;
  sparkColor: RgbColor;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const denom = edge1 - edge0;
  if (Math.abs(denom) < 1e-6) return x >= edge1 ? 1 : 0;
  const t = clamp((x - edge0) / denom, 0, 1);
  return t * t * (3 - 2 * t);
}

export function hexToRgb(hex: string): MutableRgbColor {
  const clean = (hex || '#F6F9FF').replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, 'F').slice(0, 6);
  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num)) return [246, 249, 255];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export function buildFlameRampFromRgb(rgb: RgbColor): FlameColorRamp {
  const [r, g, b] = rgb;
  return {
    deep: [
      clamp(Math.round(r * 0.45), 0, 255),
      clamp(Math.round(g * 0.45), 0, 255),
      clamp(Math.round(b * 0.65 + 16), 0, 255),
    ],
    mid: [clamp(Math.round(r), 0, 255), clamp(Math.round(g), 0, 255), clamp(Math.round(b), 0, 255)],
    bright: [
      clamp(Math.round(lerp(r, 255, 0.48)), 0, 255),
      clamp(Math.round(lerp(g, 255, 0.48)), 0, 255),
      clamp(Math.round(lerp(b, 255, 0.48)), 0, 255),
    ],
    core: [
      clamp(Math.round(lerp(r, 255, 0.84)), 0, 255),
      clamp(Math.round(lerp(g, 255, 0.84)), 0, 255),
      clamp(Math.round(lerp(b, 255, 0.84)), 0, 255),
    ],
  };
}

export interface BuildRetroGhostPaletteOptions {
  baseRgb: RgbColor;
  fogFactor?: number;
  angryBlend?: number;
  darkBlend?: number;
  auraRgb?: RgbColor;
  angryBodyRgb?: RgbColor | null;
  angryTintStrength?: number;
  darkVoidRgb?: RgbColor | null;
  fogRgb?: RgbColor;
}

export function buildRetroGhostPalette(
  baseOrOptions: RgbColor | BuildRetroGhostPaletteOptions,
  fogFactorArg = 0,
  angryBlendArg = 0,
  darkBlendArg = 0,
  auraRgbArg: RgbColor = [56, 189, 248],
  fogRgbArg: RgbColor = hexToRgb(DEFAULT_FOG_COLOR),
): GhostPalette {
  const opts: BuildRetroGhostPaletteOptions =
    'baseRgb' in baseOrOptions
      ? baseOrOptions
      : {
          baseRgb: baseOrOptions,
          fogFactor: fogFactorArg,
          angryBlend: angryBlendArg,
          darkBlend: darkBlendArg,
          auraRgb: auraRgbArg,
          fogRgb: fogRgbArg,
        };

  const baseRgb = opts.baseRgb;
  const fogFactor = opts.fogFactor ?? 0;
  const angryBlend = opts.angryBlend ?? 0;
  const darkBlend = opts.darkBlend ?? 0;
  const auraRgb = opts.auraRgb ?? [56, 189, 248];
  const fogRgb = opts.fogRgb ?? hexToRgb(DEFAULT_FOG_COLOR);
  const tintStrength = clamp(opts.angryTintStrength ?? 0.72, 0, 1);

  const angryTargetR = opts.angryBodyRgb ? opts.angryBodyRgb[0] : lerp(baseRgb[0], auraRgb[0], 0.34);
  const angryTargetG = opts.angryBodyRgb ? opts.angryBodyRgb[1] : lerp(baseRgb[1], auraRgb[1], 0.34);
  const angryTargetB = opts.angryBodyRgb ? opts.angryBodyRgb[2] : lerp(baseRgb[2], auraRgb[2], 0.38);

  const blendAmt = clamp(angryBlend * tintStrength, 0, 1);
  let rBase = lerp(baseRgb[0], angryTargetR, blendAmt);
  let gBase = lerp(baseRgb[1], angryTargetG, blendAmt);
  let bBase = lerp(baseRgb[2], angryTargetB, opts.angryBodyRgb ? blendAmt : clamp(angryBlend * (tintStrength + 0.04), 0, 1));

  if (darkBlend > 0.001) {
    const luma = rBase * 0.3 + gBase * 0.59 + bBase * 0.11;
    rBase = lerp(rBase, luma * 0.86, darkBlend * 0.55);
    gBase = lerp(gBase, luma * 0.89, darkBlend * 0.55);
    bBase = lerp(bBase, Math.min(255, luma * 0.98 + 8), darkBlend * 0.55);
  }

  const mixFog = (c: RgbColor): RgbColor => [
    Math.round(lerp(c[0], fogRgb[0], fogFactor)),
    Math.round(lerp(c[1], fogRgb[1], fogFactor)),
    Math.round(lerp(c[2], fogRgb[2], fogFactor)),
  ];

  const highlight = mixFog([
    clamp(Math.round(rBase * 1.06 + 16), 0, 255),
    clamp(Math.round(gBase * 1.05 + 14), 0, 255),
    clamp(Math.round(bBase * 1.03 + 10), 0, 255),
  ]);
  const lit = mixFog([
    clamp(Math.round(rBase), 0, 255),
    clamp(Math.round(gBase), 0, 255),
    clamp(Math.round(bBase), 0, 255),
  ]);
  const mid = mixFog([
    clamp(Math.round(rBase * 0.85 - 4), 0, 255),
    clamp(Math.round(gBase * 0.86 - 2), 0, 255),
    clamp(Math.round(bBase * 0.94 + 6), 0, 255),
  ]);
  const shadow = mixFog([
    clamp(Math.round(rBase * 0.67 - 10), 0, 255),
    clamp(Math.round(gBase * 0.7 - 6), 0, 255),
    clamp(Math.round(bBase * 0.84 + 10), 0, 255),
  ]);
  const deepFold = mixFog([
    clamp(Math.round(rBase * 0.5 - 12), 0, 255),
    clamp(Math.round(gBase * 0.55 - 8), 0, 255),
    clamp(Math.round(bBase * 0.72 + 12), 0, 255),
  ]);
  const cavity = mixFog([
    clamp(Math.round(rBase * 0.33 - 10), 0, 255),
    clamp(Math.round(gBase * 0.38 - 6), 0, 255),
    clamp(Math.round(bBase * 0.55 + 14), 0, 255),
  ]);

  const darkVoidBase = opts.darkVoidRgb ?? [5, 6, 13];

  return {
    ramp: [deepFold, shadow, mid, lit, highlight],
    cavity,
    darkVoid: mixFog(darkVoidBase),
    darkShadow: mixFog([
      clamp(Math.round(darkVoidBase[0] + 21), 0, 255),
      clamp(Math.round(darkVoidBase[1] + 24), 0, 255),
      clamp(Math.round(darkVoidBase[2] + 39), 0, 255),
    ]),
    darkWisp: mixFog([
      clamp(Math.round(darkVoidBase[0] + 61), 0, 255),
      clamp(Math.round(darkVoidBase[1] + 68), 0, 255),
      clamp(Math.round(darkVoidBase[2] + 105), 0, 255),
    ]),
    mouthOutline: mixFog([46, 20, 44]),
    mouthDeep: mixFog([92, 38, 66]),
    mouthMid: mixFog([158, 72, 102]),
    mouthTongue: mixFog([242, 138, 166]),
    mouthTongueLit: mixFog([255, 174, 196]),
    mouthTeeth: mixFog([252, 253, 255]),
    mouthTeethShade: mixFog([214, 222, 244]),
    blush: mixFog([255, 162, 192]),
    angryMark: mixFog(auraRgb),
    angryMarkLight: mixFog([
      clamp(Math.round(lerp(auraRgb[0], 255, 0.76)), 0, 255),
      clamp(Math.round(lerp(auraRgb[1], 255, 0.76)), 0, 255),
      clamp(Math.round(lerp(auraRgb[2], 255, 0.76)), 0, 255),
    ]),
    angryRim: mixFog([
      clamp(Math.round(lerp(auraRgb[0], 255, 0.25)), 0, 255),
      clamp(Math.round(lerp(auraRgb[1], 255, 0.25)), 0, 255),
      clamp(Math.round(lerp(auraRgb[2], 255, 0.25)), 0, 255),
    ]),
    angryUnderGlow: mixFog([
      clamp(Math.round(auraRgb[0] * 0.68), 0, 255),
      clamp(Math.round(auraRgb[1] * 0.68), 0, 255),
      clamp(Math.round(auraRgb[2] * 0.78), 0, 255),
    ]),
    zzzColor: mixFog([186, 198, 255]),
    sparkColor: mixFog([238, 244, 255]),
  };
}
