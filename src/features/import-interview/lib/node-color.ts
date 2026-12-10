import type { CSSProperties } from 'react';
import { QUESTION_NODE_COLOR_REGEX } from '@/entities/interview';

interface RgbColor {
  r: number;
  g: number;
  b: number;
}

const CANVAS_BG_RGB: RgbColor = { r: 6, g: 9, b: 17 };
const CARD_SURFACE_RGB: RgbColor = { r: 19, g: 25, b: 38 };
const SHELTER_BASE_RGB: RgbColor = { r: 11, g: 18, b: 32 };
const WHITE_RGB: RgbColor = { r: 255, g: 255, b: 255 };

function parseHexRgb(hex: string): RgbColor | null {
  const normalized = hex.trim();
  if (!QUESTION_NODE_COLOR_REGEX.test(normalized)) return null;
  const r = Number.parseInt(normalized.slice(1, 3), 16);
  const g = Number.parseInt(normalized.slice(3, 5), 16);
  const b = Number.parseInt(normalized.slice(5, 7), 16);
  return { r, g, b };
}

function rgbToHex({ r, g, b }: RgbColor): string {
  const clampByte = (value: number) => Math.max(0, Math.min(255, Math.round(value)));
  const hexByte = (value: number) => clampByte(value).toString(16).padStart(2, '0');
  return `#${hexByte(r)}${hexByte(g)}${hexByte(b)}`;
}

function mixRgb(base: RgbColor, tint: RgbColor, weight: number): RgbColor {
  const t = Math.max(0, Math.min(1, weight));
  return {
    r: base.r + (tint.r - base.r) * t,
    g: base.g + (tint.g - base.g) * t,
    b: base.b + (tint.b - base.b) * t,
  };
}

function linearizeChannel(channel: number): number {
  const s = channel / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function relativeLuminance(rgb: RgbColor): number {
  return (
    0.2126 * linearizeChannel(rgb.r) +
    0.7152 * linearizeChannel(rgb.g) +
    0.0722 * linearizeChannel(rgb.b)
  );
}

function contrastRatio(a: RgbColor, b: RgbColor): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const lighter = Math.max(la, lb);
  const darker = Math.min(la, lb);
  return (lighter + 0.05) / (darker + 0.05);
}

function ensureMinContrastOnDark(fg: RgbColor, bg: RgbColor, minRatio: number): RgbColor {
  if (contrastRatio(fg, bg) >= minRatio) return fg;
  for (let step = 1; step <= 20; step += 1) {
    const candidate = mixRgb(fg, WHITE_RGB, step * 0.05);
    if (contrastRatio(candidate, bg) >= minRatio) {
      return candidate;
    }
  }
  return WHITE_RGB;
}

/**
 * Validates and normalizes an optional node tint color into lowercase `#rrggbb`.
 */
export function normalizeNodeColorHex(raw?: string): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim().toLowerCase();
  return QUESTION_NODE_COLOR_REGEX.test(trimmed) ? trimmed : undefined;
}

/**
 * Builds contrast-safe dark card and SkeuomorphicShelter styles from a picked node color.
 */
export function buildCustomNodeStyleProps(
  nodeColor: string | undefined,
  options?: { isDisabled?: boolean; isHighlighted?: boolean },
): { cardStyle?: CSSProperties; shelterStyle?: CSSProperties } {
  if (!nodeColor || options?.isDisabled) return {};
  const picked = parseHexRgb(nodeColor);
  if (!picked) return {};

  const cardFill = mixRgb(CARD_SURFACE_RGB, picked, 0.16);
  const borderAccent = ensureMinContrastOnDark(picked, CANVAS_BG_RGB, 3.4);
  const shelterTop = mixRgb(SHELTER_BASE_RGB, picked, 0.25);
  const shelterBottom = mixRgb(SHELTER_BASE_RGB, picked, 0.11);
  const shelterText = ensureMinContrastOnDark(picked, shelterTop, 5.2);

  return {
    cardStyle: {
      backgroundColor: rgbToHex(cardFill),
      borderColor: `rgba(${Math.round(borderAccent.r)}, ${Math.round(borderAccent.g)}, ${Math.round(borderAccent.b)}, ${options?.isHighlighted ? 0.95 : 0.62})`,
    },
    shelterStyle: {
      backgroundImage: `linear-gradient(to bottom, ${rgbToHex(shelterTop)}, ${rgbToHex(shelterBottom)})`,
      borderColor: `rgba(${Math.round(borderAccent.r)}, ${Math.round(borderAccent.g)}, ${Math.round(borderAccent.b)}, 0.48)`,
      color: rgbToHex(shelterText),
    },
  };
}

export type FlowchartHighlightTone =
  | 'selection'
  | 'branch'
  | 'flowActive'
  | 'flowVisited'
  | 'diff';

const HIGHLIGHT_TONE_COLORS: Record<FlowchartHighlightTone, { ring: string; halo: string }> = {
  selection: { ring: 'rgba(56, 189, 248, 0.96)', halo: 'rgba(56, 189, 248, 0.28)' },
  branch: { ring: 'rgba(56, 189, 248, 0.96)', halo: 'rgba(56, 189, 248, 0.25)' },
  flowActive: { ring: 'rgba(52, 211, 153, 0.98)', halo: 'rgba(16, 185, 129, 0.30)' },
  flowVisited: { ring: 'rgba(52, 211, 153, 0.78)', halo: 'rgba(16, 185, 129, 0.18)' },
  diff: { ring: 'rgba(251, 191, 36, 0.96)', halo: 'rgba(251, 191, 36, 0.28)' },
};

/**
 * Scales node highlight ring and outer glow thickness uniformly from global `highlightWidth`.
 */
export function buildFlowchartNodeHighlightStyle(
  tone: FlowchartHighlightTone | null,
  highlightWidth: number,
): CSSProperties | undefined {
  if (!tone) return undefined;
  const clamped = Math.max(1, Math.min(8, highlightWidth));
  const ringPx = Math.round(Math.max(1.5, Math.min(4.2, 1 + clamped * 0.4)) * 10) / 10;
  const haloPx = Math.round((2 + clamped * 1.15) * 10) / 10;
  const colors = HIGHLIGHT_TONE_COLORS[tone];
  return {
    boxShadow: `0 0 0 ${ringPx}px ${colors.ring}, 0 0 0 ${Math.round((ringPx + haloPx) * 10) / 10}px ${colors.halo}`,
  };
}

/**
 * Resolves hex tokens for SVG/PNG flowchart exports with consistent custom-color contrast.
 */
export function resolveExportNodeColors(
  nodeColor: string | undefined,
  isDisabled: boolean,
  questionType: 'open' | 'binary',
): {
  cardFill: string;
  cardStroke: string;
  cardStrokeOpacity: string;
  shelterFill: string;
  accentColor: string;
} {
  if (isDisabled) {
    return {
      cardFill: '#131926',
      cardStroke: '#ffffff',
      cardStrokeOpacity: '0.14',
      shelterFill: '#0b1220',
      accentColor: '#64748b',
    };
  }

  const picked = nodeColor ? parseHexRgb(nodeColor) : null;
  if (!picked) {
    return {
      cardFill: '#131926',
      cardStroke: '#ffffff',
      cardStrokeOpacity: '0.14',
      shelterFill: '#0b1220',
      accentColor: questionType === 'binary' ? '#f59e0b' : '#38bdf8',
    };
  }

  const cardFill = mixRgb(CARD_SURFACE_RGB, picked, 0.16);
  const borderAccent = ensureMinContrastOnDark(picked, CANVAS_BG_RGB, 3.4);
  const shelterFill = mixRgb(SHELTER_BASE_RGB, picked, 0.22);
  const textAccent = ensureMinContrastOnDark(picked, shelterFill, 5.2);

  return {
    cardFill: rgbToHex(cardFill),
    cardStroke: rgbToHex(borderAccent),
    cardStrokeOpacity: '0.68',
    shelterFill: rgbToHex(shelterFill),
    accentColor: rgbToHex(textAccent),
  };
}

const DEFAULT_EDGE_PILL_BY_HEX: Record<string, { fill: string; text: string; glowRgba: string }> = {
  '#10b981': { fill: '#12392b', text: '#a7f3d0', glowRgba: 'rgba(16, 185, 129, 0.38)' },
  '#f59e0b': { fill: '#3b2d10', text: '#fde68a', glowRgba: 'rgba(245, 158, 11, 0.38)' },
};

/**
 * Resolves dark pill surface and WCAG AA text fill colors from a branch arrow color,
 * preserving canonical branch pill palettes when defaults are unchanged.
 */
export function resolveEdgePillColors(strokeColor: string): {
  pillFill: string;
  pillText: string;
  glowRgba: string;
  ringColor: string;
} {
  const normalized = strokeColor.trim().toLowerCase();
  const preset = DEFAULT_EDGE_PILL_BY_HEX[normalized];
  if (preset) {
    return {
      pillFill: preset.fill,
      pillText: preset.text,
      glowRgba: preset.glowRgba,
      ringColor: normalized,
    };
  }

  const picked = parseHexRgb(normalized);
  if (!picked) {
    return {
      pillFill: '#1e293b',
      pillText: '#e2e8f0',
      glowRgba: 'rgba(148, 163, 184, 0.32)',
      ringColor: '#94a3b8',
    };
  }

  const pillFill = mixRgb(SHELTER_BASE_RGB, picked, 0.24);
  const pillText = ensureMinContrastOnDark(picked, pillFill, 5.2);
  const ringAccent = ensureMinContrastOnDark(picked, CANVAS_BG_RGB, 3.6);

  return {
    pillFill: rgbToHex(pillFill),
    pillText: rgbToHex(pillText),
    glowRgba: `rgba(${Math.round(ringAccent.r)}, ${Math.round(ringAccent.g)}, ${Math.round(ringAccent.b)}, 0.38)`,
    ringColor: rgbToHex(ringAccent),
  };
}
