export interface OklchColor {
  l: number;
  c: number;
  h: number;
}

export type DitherThemeMode = 'dark' | 'light';

export type DitherColorSource = 'codebase' | 'preset' | 'custom';

export type DitherPalettePresetId =
  | 'neutral'
  | 'blue'
  | 'teal'
  | 'purple'
  | 'amber'
  | 'green'
  | 'pink'
  | 'red';

export type DitherHeightAnchor = 'bottom' | 'top' | 'center' | 'edges';

export type DitherPixelShape = 'auto' | 'square' | 'dot' | 'diamond' | 'cross' | 'bar';

export type DitherGlyphShape = Exclude<DitherPixelShape, 'auto'>;

export type DitherTextureCategory =
  | 'Gradient & Fade'
  | 'Ordered & Halftone'
  | 'Optical & Glass'
  | 'Error Diffusion'
  | 'Generative & Glitch';

export interface DitherThemeTokens {
  bg: OklchColor;
  surface: OklchColor;
  border: OklchColor;
  inkLow: OklchColor;
  inkMid: OklchColor;
  inkHigh: OklchColor;
  accent: OklchColor;
}

export interface DitherPalettePreset {
  id: DitherPalettePresetId;
  name: string;
  badge: string;
  dark: DitherThemeTokens;
  light: DitherThemeTokens;
}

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

export interface DitherTextureStrategy {
  id: string;
  name: string;
  category: DitherTextureCategory;
  shape: DitherGlyphShape;
  description: string;
  generate: (width: number, height: number, config: DashboardDitherConfig) => Uint8Array;
}

export interface DitherTextureField {
  strategy: DitherTextureStrategy;
  width: number;
  height: number;
  cols: number;
  rows: number;
  matrix: Uint8Array;
  shape: DitherGlyphShape;
  computeMs: number;
  totalCells: number;
}

export interface DitherRenderMetrics {
  computeMs: number;
  cols: number;
  rows: number;
  totalCells: number;
  canvasHeight: number;
}
