export type {
  DashboardDitherConfig,
  DitherColorSource,
  DitherGlyphShape,
  DitherHeightAnchor,
  DitherPalettePresetId,
  DitherPixelShape,
  DitherRenderMetrics,
  DitherTextureCategory,
  DitherTextureField,
  DitherTextureStrategy,
  DitherThemeMode,
  DitherThemeTokens,
  OklchColor,
} from './model/types';

export {
  DEFAULT_DASHBOARD_DITHER_CONFIG,
  loadDashboardDitherConfig,
  resetDashboardDitherConfig,
  sanitizeDashboardDitherConfig,
  saveDashboardDitherConfig,
  useDashboardDitherConfig,
} from './model/background-config-storage';

export { executeGenerateTextureMatrix } from './model/generate-texture-matrix';
export {
  DITHER_OKLCH_PALETTES,
  hexToOklch,
  oklchToCss,
  oklchToHex,
  oklchToRgb,
  resolveDitherThemeTokens,
} from './model/oklch-palettes';
export {
  DITHER_TEXTURE_CATEGORIES,
  DITHER_TEXTURE_STRATEGIES,
  getDitherTextureById,
} from './model/strategies';

export {
  renderDitherFieldToCanvas,
  type RenderDitherCanvasOptions,
} from './lib/canvas-dither-renderer';
export { AdminSettingsConsole } from './ui/AdminSettingsConsole';
export { DashboardDitherConfigProvider } from './ui/DashboardDitherConfigProvider';
export { DashboardDitherLayer } from './ui/DashboardDitherLayer';
export { DitherBackground } from './ui/DitherBackground';
export { DitherSettingsRow } from './ui/DitherSettingsRow';
export { DitherStudioDialog } from './ui/DitherStudioDialog';
export { DitherStudioWorkspace } from './ui/DitherStudioWorkspace';
