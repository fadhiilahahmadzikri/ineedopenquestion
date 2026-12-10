'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { DASHBOARD_DITHER_CONFIG } from '@/shared/config';
import { DITHER_OKLCH_PALETTES } from './oklch-palettes';
import { DITHER_TEXTURE_STRATEGIES } from './strategies';
import type {
  DashboardDitherConfig,
  DitherColorSource,
  DitherHeightAnchor,
  DitherPalettePresetId,
  DitherPixelShape,
  OklchColor,
} from './types';

const VALID_COLOR_SOURCES = new Set<DitherColorSource>(['codebase', 'preset', 'custom']);
const VALID_HEIGHT_ANCHORS = new Set<DitherHeightAnchor>(['bottom', 'top', 'center', 'edges']);
const VALID_SHAPES = new Set<DitherPixelShape>(['auto', 'square', 'dot', 'diamond', 'cross', 'bar']);
const VALID_TEXTURE_IDS = new Set<string>(DITHER_TEXTURE_STRATEGIES.map((t) => t.id));
const VALID_PALETTE_IDS = new Set<string>(Object.keys(DITHER_OKLCH_PALETTES));

export const DEFAULT_DASHBOARD_DITHER_CONFIG: DashboardDitherConfig = {
  ...DASHBOARD_DITHER_CONFIG.DEFAULT,
  customColor: { ...DASHBOARD_DITHER_CONFIG.DEFAULT.customColor },
};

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
  const rawHue = typeof candidate.h === 'number' && Number.isFinite(candidate.h) ? candidate.h : def.h;
  const normalizedHue = ((rawHue % 360) + 360) % 360;
  return {
    l: Math.round(clampNumber(candidate.l, b.OKLCH_L.min / 100, b.OKLCH_L.max / 100, def.l) * 1000) / 1000,
    c: Math.round(clampNumber(candidate.c, b.OKLCH_C.min, b.OKLCH_C.max, def.c) * 1000) / 1000,
    h: Math.round(normalizedHue * 10) / 10,
  };
}

/** Validates and normalizes untrusted partial input against canonical bounds and strategy IDs. */
export function sanitizeDashboardDitherConfig(raw: unknown): DashboardDitherConfig {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_DASHBOARD_DITHER_CONFIG, customColor: { ...DEFAULT_DASHBOARD_DITHER_CONFIG.customColor } };
  }
  const input = raw as Partial<Record<keyof DashboardDitherConfig, unknown>>;
  const def = DEFAULT_DASHBOARD_DITHER_CONFIG;
  const b = DASHBOARD_DITHER_CONFIG.BOUNDS;

  const textureId =
    typeof input.textureId === 'string' && VALID_TEXTURE_IDS.has(input.textureId)
      ? input.textureId
      : def.textureId;
  const colorSource =
    typeof input.colorSource === 'string' && VALID_COLOR_SOURCES.has(input.colorSource as DitherColorSource)
      ? (input.colorSource as DitherColorSource)
      : def.colorSource;
  const paletteId =
    typeof input.paletteId === 'string' && VALID_PALETTE_IDS.has(input.paletteId)
      ? (input.paletteId as DitherPalettePresetId)
      : def.paletteId;
  const heightAnchor =
    typeof input.heightAnchor === 'string' && VALID_HEIGHT_ANCHORS.has(input.heightAnchor as DitherHeightAnchor)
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
    ditherHeight: clampNumber(input.ditherHeight, b.DITHER_HEIGHT.min / 100, b.DITHER_HEIGHT.max / 100, def.ditherHeight),
    heightAnchor,
    pixelSize: clampInt(input.pixelSize, b.PIXEL_SIZE.min, b.PIXEL_SIZE.max, def.pixelSize),
    gap: clampInt(input.gap, b.GAP.min, b.GAP.max, def.gap),
    density: clampNumber(input.density, b.DENSITY.min / 100, b.DENSITY.max / 100, def.density),
    contrast: clampNumber(input.contrast, b.CONTRAST.min, b.CONTRAST.max, def.contrast),
    opacity: clampNumber(input.opacity, b.OPACITY.min / 100, b.OPACITY.max / 100, def.opacity),
    seed: clampInt(input.seed, b.SEED.min, b.SEED.max, def.seed),
    invert: typeof input.invert === 'boolean' ? input.invert : def.invert,
    shapeOverride,
    animated: typeof input.animated === 'boolean' ? input.animated : def.animated,
  };
}

let cachedRawJson: string | null | undefined;
let cachedSnapshot: DashboardDitherConfig = DEFAULT_DASHBOARD_DITHER_CONFIG;

function notifyDitherChange(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(DASHBOARD_DITHER_CONFIG.CHANGE_EVENT));
}

function getServerSnapshot(): DashboardDitherConfig {
  return DEFAULT_DASHBOARD_DITHER_CONFIG;
}

function getClientSnapshot(): DashboardDitherConfig {
  if (typeof window === 'undefined') return DEFAULT_DASHBOARD_DITHER_CONFIG;
  try {
    const raw = window.localStorage.getItem(DASHBOARD_DITHER_CONFIG.STORAGE_KEY);
    if (raw === cachedRawJson) return cachedSnapshot;
    cachedRawJson = raw;
    if (!raw || raw.length > DASHBOARD_DITHER_CONFIG.MAX_STORAGE_BYTES) {
      cachedSnapshot = DEFAULT_DASHBOARD_DITHER_CONFIG;
      return cachedSnapshot;
    }
    cachedSnapshot = sanitizeDashboardDitherConfig(JSON.parse(raw));
    return cachedSnapshot;
  } catch {
    cachedRawJson = null;
    cachedSnapshot = DEFAULT_DASHBOARD_DITHER_CONFIG;
    return cachedSnapshot;
  }
}

export function loadDashboardDitherConfig(): DashboardDitherConfig {
  return getClientSnapshot();
}

export function saveDashboardDitherConfig(next: DashboardDitherConfig): DashboardDitherConfig {
  const sanitized = sanitizeDashboardDitherConfig(next);
  if (typeof window !== 'undefined') {
    try {
      const encoded = JSON.stringify(sanitized);
      if (encoded.length <= DASHBOARD_DITHER_CONFIG.MAX_STORAGE_BYTES) {
        window.localStorage.setItem(DASHBOARD_DITHER_CONFIG.STORAGE_KEY, encoded);
        cachedRawJson = encoded;
        cachedSnapshot = sanitized;
      }
    } catch {
      cachedSnapshot = sanitized;
    }
    notifyDitherChange();
  }
  return sanitized;
}

export function resetDashboardDitherConfig(): DashboardDitherConfig {
  const reset = {
    ...DEFAULT_DASHBOARD_DITHER_CONFIG,
    customColor: { ...DEFAULT_DASHBOARD_DITHER_CONFIG.customColor },
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(DASHBOARD_DITHER_CONFIG.STORAGE_KEY);
    } catch {
      // Ignore storage quota/privacy mode removal errors
    }
    cachedRawJson = null;
    cachedSnapshot = reset;
    notifyDitherChange();
  }
  return reset;
}

function subscribeDitherConfig(onStoreChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === DASHBOARD_DITHER_CONFIG.STORAGE_KEY) {
      onStoreChange();
    }
  };
  const handleLocalChange = () => onStoreChange();
  window.addEventListener('storage', handleStorage);
  window.addEventListener(DASHBOARD_DITHER_CONFIG.CHANGE_EVENT, handleLocalChange);
  return () => {
    window.removeEventListener('storage', handleStorage);
    window.removeEventListener(DASHBOARD_DITHER_CONFIG.CHANGE_EVENT, handleLocalChange);
  };
}

/** Reactive subscription to persisted dashboard dither settings across studio and main body. */
export function useDashboardDitherConfig() {
  const config = useSyncExternalStore(subscribeDitherConfig, getClientSnapshot, getServerSnapshot);

  const saveConfig = useCallback((next: DashboardDitherConfig) => {
    return saveDashboardDitherConfig(next);
  }, []);

  const resetConfig = useCallback(() => {
    return resetDashboardDitherConfig();
  }, []);

  return { config, saveConfig, resetConfig };
}
