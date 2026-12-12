import type {
  DashboardDitherConfig,
  DitherColorSource,
  DitherGlyphShape,
  DitherHeightAnchor,
  DitherPalettePresetId,
  DitherPixelShape,
  DitherThemeMode,
  OklchColor,
} from '@/shared/config';

export type {
  DashboardDitherConfig,
  DitherColorSource,
  DitherGlyphShape,
  DitherHeightAnchor,
  DitherPalettePresetId,
  DitherPixelShape,
  DitherThemeMode,
  OklchColor,
};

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
