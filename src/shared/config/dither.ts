import { DASHBOARD_DITHER_CONFIG } from './constants';

export interface OklchColor {
  l: number;
  c: number;
  h: number;
}

export type DitherThemeMode = 'dark' | 'light';
export type DitherColorSource = 'codebase' | 'preset' | 'custom';

export const DITHER_PALETTE_IDS = [
  'neutral',
  'blue',
  'teal',
  'purple',
  'amber',
  'green',
  'pink',
  'red',
] as const;
export type DitherPalettePresetId = (typeof DITHER_PALETTE_IDS)[number];

export const DITHER_HEIGHT_ANCHORS = ['bottom', 'top', 'center', 'edges'] as const;
export type DitherHeightAnchor = (typeof DITHER_HEIGHT_ANCHORS)[number];

export const DITHER_PIXEL_SHAPES = ['auto', 'square', 'dot', 'diamond', 'cross', 'bar'] as const;
export type DitherPixelShape = (typeof DITHER_PIXEL_SHAPES)[number];
export type DitherGlyphShape = Exclude<DitherPixelShape, 'auto'>;

export const DITHER_TEXTURE_IDS = [
  'bayer-4x4-ordered',
  'bayer-8x8-mesh',
  'floyd-steinberg',
  'atkinson-dither',
  'stucki-smooth',
  'radial-horizon-vortex',
  'halftone-dots',
  'diagonal-scanlines',
  'diamond-screen',
  'architectural-grid',
  'perspective-fade-grid',
  'jarvis-judice-ninke',
  'burkes-diffusion',
  'sierra-lite-diffusion',
  'interleaved-gradient-noise',
  'checkerboard-fade',
  'isometric-brick-weave',
  'swiss-editorial-split',
  'bottom-cascade',
  'dashboard-frame-vignette',
  'top-pixel-rain',
  'blue-noise-dust',
  'corner-vignette',
  'stepped-horizon-fog',
  'micro-airbrush-grain',
  'dual-edge-curtains',
  'fluted-halftone-columns',
  'ribbed-glass-ripples',
  'brushed-anisotropic',
  'stained-pixel-tiles',
  'aurora-soft-matrix',
  'silk-contour-wave',
  'isometric-glow-cube',
  'kinetic-twist-ribbon',
  'concentric-moire',
  'spiral-vortex-dots',
  'polar-starburst',
  'starlight-clusters',
  'fbm-cloud-dither',
  'cross-hatch-tech',
  'mosaic-block-glitch',
  'wave-interference',
  'plasma-ink-blobs',
  'motion-glitch-streaks',
  'binary-stream-matrix',
  'vertical-scan-equalizer',
  'voronoi-cellular-mesh',
  'topographic-isolines',
  'matrix-data-waterfall',
  'glitch-scan-tearing',
] as const;
export type DitherTextureId = (typeof DITHER_TEXTURE_IDS)[number];

export interface DashboardDitherConfig {
  enabled: boolean;
  textureId: string;
  colorSource: DitherColorSource;
  paletteId: DitherPalettePresetId;
  customColor: OklchColor;
  ditherHeight: number;
  heightAnchor: DitherHeightAnchor;
  pixelSize: number;
  gap: number;
  density: number;
  contrast: number;
  opacity: number;
  seed: number;
  invert: boolean;
  shapeOverride: DitherPixelShape;
  animated: boolean;
}

export const DEFAULT_DASHBOARD_DITHER_CONFIG: DashboardDitherConfig = {
  ...DASHBOARD_DITHER_CONFIG.DEFAULT,
  customColor: { ...DASHBOARD_DITHER_CONFIG.DEFAULT.customColor },
};

const VALID_COLOR_SOURCES = new Set<DitherColorSource>(['codebase', 'preset', 'custom']);
const VALID_HEIGHT_ANCHORS = new Set<DitherHeightAnchor>(DITHER_HEIGHT_ANCHORS);
const VALID_SHAPES = new Set<DitherPixelShape>(DITHER_PIXEL_SHAPES);
const VALID_PALETTE_IDS = new Set<string>(DITHER_PALETTE_IDS);
const VALID_TEXTURE_IDS = new Set<string>(DITHER_TEXTURE_IDS);

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  return Math.round(clampNumber(value, min, max, fallback));
}

function sanitizeCustomColor(raw: unknown): OklchColor {
  const def = DEFAULT_DASHBOARD_DITHER_CONFIG.customColor;
  if (!raw || typeof raw !== 'object') return { ...def };
  const candidate = raw as Partial<Record<keyof OklchColor, unknown>>;
  const b = DASHBOARD_DITHER_CONFIG.BOUNDS;
  const rawHue =
    typeof candidate.h === 'number' && Number.isFinite(candidate.h) ? candidate.h : def.h;
  const normalizedHue = ((rawHue % 360) + 360) % 360;
  return {
    l:
      Math.round(
        clampNumber(candidate.l, b.OKLCH_L.min / 100, b.OKLCH_L.max / 100, def.l) * 1000,
      ) / 1000,
    c: Math.round(clampNumber(candidate.c, b.OKLCH_C.min, b.OKLCH_C.max, def.c) * 1000) / 1000,
    h: Math.round(normalizedHue * 10) / 10,
  };
}

/** Validates and normalizes untrusted partial input against canonical bounds and strategy IDs. */
export function sanitizeDashboardDitherConfig(raw: unknown): DashboardDitherConfig {
  if (!raw || typeof raw !== 'object') {
    return {
      ...DEFAULT_DASHBOARD_DITHER_CONFIG,
      customColor: { ...DEFAULT_DASHBOARD_DITHER_CONFIG.customColor },
    };
  }
  const input = raw as Partial<Record<keyof DashboardDitherConfig, unknown>>;
  const def = DEFAULT_DASHBOARD_DITHER_CONFIG;
  const b = DASHBOARD_DITHER_CONFIG.BOUNDS;

  const textureId =
    typeof input.textureId === 'string' && VALID_TEXTURE_IDS.has(input.textureId)
      ? input.textureId
      : def.textureId;
  const colorSource =
    typeof input.colorSource === 'string' &&
    VALID_COLOR_SOURCES.has(input.colorSource as DitherColorSource)
      ? (input.colorSource as DitherColorSource)
      : def.colorSource;
  const paletteId =
    typeof input.paletteId === 'string' && VALID_PALETTE_IDS.has(input.paletteId)
      ? (input.paletteId as DitherPalettePresetId)
      : def.paletteId;
  const heightAnchor =
    typeof input.heightAnchor === 'string' &&
    VALID_HEIGHT_ANCHORS.has(input.heightAnchor as DitherHeightAnchor)
      ? (input.heightAnchor as DitherHeightAnchor)
      : def.heightAnchor;
  const shapeOverride =
    typeof input.shapeOverride === 'string' && VALID_SHAPES.has(input.shapeOverride as DitherPixelShape)
      ? (input.shapeOverride as DitherPixelShape)
      : def.shapeOverride;

  return {
    enabled: typeof input.enabled === 'boolean' ? input.enabled : def.enabled,
    textureId,
    colorSource,
    paletteId,
    customColor: sanitizeCustomColor(input.customColor),
    ditherHeight: clampNumber(
      input.ditherHeight,
      b.DITHER_HEIGHT.min / 100,
      b.DITHER_HEIGHT.max / 100,
      def.ditherHeight,
    ),
    heightAnchor,
    pixelSize: clampInt(input.pixelSize, b.PIXEL_SIZE.min, b.PIXEL_SIZE.max, def.pixelSize),
    gap: clampInt(input.gap, b.GAP.min, b.GAP.max, def.gap),
    density: clampNumber(
      input.density,
      b.DENSITY.min / 100,
      b.DENSITY.max / 100,
      def.density,
    ),
    contrast:
      Math.round(clampNumber(input.contrast, b.CONTRAST.min, b.CONTRAST.max, def.contrast) * 100) /
      100,
    opacity: clampNumber(input.opacity, b.OPACITY.min / 100, b.OPACITY.max / 100, def.opacity),
    seed: clampInt(input.seed, b.SEED.min, b.SEED.max, def.seed),
    invert: typeof input.invert === 'boolean' ? input.invert : def.invert,
    shapeOverride,
    animated: typeof input.animated === 'boolean' ? input.animated : def.animated,
  };
}
