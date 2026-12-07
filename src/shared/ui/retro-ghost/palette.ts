export type RgbColor = readonly [number, number, number];

export interface GhostPalette {
  ramp: readonly [RgbColor, RgbColor, RgbColor, RgbColor, RgbColor];
  cavity: RgbColor;
  eyeDark: RgbColor;
  eyeGlint: RgbColor;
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
    eyeDark: mixRgbFog([18, 22, 40], fogRgb, fogFactor),
    eyeGlint: mixRgbFog([215, 228, 255], fogRgb, fogFactor),
  };
}
