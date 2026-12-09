export type RgbColor = readonly [number, number, number];

export interface GhostPalette {
  ramp: readonly [RgbColor, RgbColor, RgbColor, RgbColor, RgbColor];
  cavity: RgbColor;
  eyeDark: RgbColor;
  eyeIris: RgbColor;
  eyeGlint: RgbColor;
  eyeSecondaryGlint: RgbColor;
  mouthDark: RgbColor;
  mouthTongue: RgbColor;
  mouthTongueLit: RgbColor;
  blush: RgbColor;
  tearFill: RgbColor;
  tearHighlight: RgbColor;
  swirlColor: RgbColor;
  zzzColor: RgbColor;
  sparkColor: RgbColor;
}

const DEFAULT_FALLBACK_RGB: RgbColor = [246, 249, 255];

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Parses 3-digit or 6-digit hex color strings into RGB channels, falling back
 * to classic ghost white when malformed.
 */
export function hexToRgb(hex: string): RgbColor {
  const clean = String(hex || '#F6F9FF')
    .replace('#', '')
    .trim();
  const expanded =
    clean.length === 3
      ? clean
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : clean.padEnd(6, 'F').slice(0, 6);

  if (!/^[0-9a-fA-F]{6}$/.test(expanded)) {
    return DEFAULT_FALLBACK_RGB;
  }

  const num = Number.parseInt(expanded, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function mixRgbFog(color: RgbColor, fogRgb: RgbColor, fogFactor: number): RgbColor {
  return [
    Math.round(lerp(color[0], fogRgb[0], fogFactor)),
    Math.round(lerp(color[1], fogRgb[1], fogFactor)),
    Math.round(lerp(color[2], fogRgb[2], fogFactor)),
  ];
}

/**
 * Builds a 5-tone hue-shifted retro palette with depth fog blending so
 * silhouette and cloth pleats are defined by shading without black outlines.
 */
export function buildRetroGhostPalette(
  baseRgb: RgbColor,
  fogRgb: RgbColor,
  fogFactor = 0,
): GhostPalette {
  const [r, g, b] = baseRgb;

  const highlight = mixRgbFog(
    [
      clamp(Math.round(r * 1.06 + 16), 0, 255),
      clamp(Math.round(g * 1.05 + 14), 0, 255),
      clamp(Math.round(b * 1.03 + 10), 0, 255),
    ],
    fogRgb,
    fogFactor,
  );

  const lit = mixRgbFog([clamp(Math.round(r), 0, 255), clamp(Math.round(g), 0, 255), clamp(Math.round(b), 0, 255)], fogRgb, fogFactor);

  // Shift shadow folds toward subtle cool indigo hues.
  const mid = mixRgbFog(
    [
      clamp(Math.round(r * 0.85 - 4), 0, 255),
      clamp(Math.round(g * 0.87 - 2), 0, 255),
      clamp(Math.round(b * 0.94 + 6), 0, 255),
    ],
    fogRgb,
    fogFactor,
  );

  const shadow = mixRgbFog(
    [
      clamp(Math.round(r * 0.67 - 10), 0, 255),
      clamp(Math.round(g * 0.71 - 6), 0, 255),
      clamp(Math.round(b * 0.84 + 10), 0, 255),
    ],
    fogRgb,
    fogFactor,
  );

  const deepFold = mixRgbFog(
    [
      clamp(Math.round(r * 0.51 - 12), 0, 255),
      clamp(Math.round(g * 0.56 - 8), 0, 255),
      clamp(Math.round(b * 0.72 + 12), 0, 255),
    ],
    fogRgb,
    fogFactor,
  );

  const cavity = mixRgbFog(
    [
      clamp(Math.round(r * 0.34 - 10), 0, 255),
      clamp(Math.round(g * 0.39 - 6), 0, 255),
      clamp(Math.round(b * 0.55 + 14), 0, 255),
    ],
    fogRgb,
    fogFactor,
  );

  return {
    ramp: [deepFold, shadow, mid, lit, highlight],
    cavity,
    eyeDark: mixRgbFog([15, 19, 36], fogRgb, fogFactor),
    eyeIris: mixRgbFog([36, 44, 78], fogRgb, fogFactor),
    eyeGlint: mixRgbFog([242, 248, 255], fogRgb, fogFactor),
    eyeSecondaryGlint: mixRgbFog([176, 198, 255], fogRgb, fogFactor),
    mouthDark: mixRgbFog([34, 24, 48], fogRgb, fogFactor),
    mouthTongue: mixRgbFog([242, 122, 148], fogRgb, fogFactor),
    mouthTongueLit: mixRgbFog([255, 166, 186], fogRgb, fogFactor),
    blush: mixRgbFog([255, 162, 192], fogRgb, fogFactor),
    tearFill: mixRgbFog([124, 206, 255], fogRgb, fogFactor),
    tearHighlight: mixRgbFog([235, 249, 255], fogRgb, fogFactor),
    swirlColor: mixRgbFog([144, 152, 245], fogRgb, fogFactor),
    zzzColor: mixRgbFog([186, 198, 255], fogRgb, fogFactor),
    sparkColor: mixRgbFog([238, 244, 255], fogRgb, fogFactor),
  };
}
