import { oklchToRgb, resolveDitherThemeTokens } from '../model/oklch-palettes';
import type {
  DashboardDitherConfig,
  DitherGlyphShape,
  DitherThemeMode,
  DitherTextureField,
  OklchColor,
} from '../model/types';

export interface RenderDitherCanvasOptions {
  config: DashboardDitherConfig;
  mode: DitherThemeMode;
  animPhase?: number;
  transparentBackground?: boolean;
  dpr?: number;
}

const LEVEL_WEIGHTS = [0, 0.35, 0.65, 1.0] as const;

function toRgbCss(color: OklchColor): string {
  const { r, g, b } = oklchToRgb(color);
  return `rgb(${r}, ${g}, ${b})`;
}

function drawGlyph(
  ctx: CanvasRenderingContext2D,
  shape: DitherGlyphShape,
  px: number,
  py: number,
  pixelSize: number,
  gap: number,
  intensity: number,
): void {
  if (shape === 'square') {
    ctx.fillRect(px, py, pixelSize, pixelSize);
    return;
  }

  const cx = px + pixelSize / 2;
  const cy = py + pixelSize / 2;

  if (shape === 'dot') {
    const r = Math.max(0.8, ((pixelSize * (0.3 + intensity * 0.25)) / 2) * 1.65);
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (shape === 'diamond') {
    const s = pixelSize * 0.56;
    ctx.beginPath();
    ctx.moveTo(cx, cy - s);
    ctx.lineTo(cx + s, cy);
    ctx.lineTo(cx, cy + s);
    ctx.lineTo(cx - s, cy);
    ctx.closePath();
    ctx.fill();
    return;
  }

  if (shape === 'cross') {
    const thickness = Math.max(1, Math.floor(pixelSize * 0.28));
    const arm = pixelSize * 0.52;
    ctx.fillRect(cx - arm, cy - thickness / 2, arm * 2, thickness);
    ctx.fillRect(cx - thickness / 2, cy - arm, thickness, arm * 2);
    return;
  }

  const barW = Math.max(1.2, pixelSize * 0.42);
  const barH = (pixelSize + gap * 0.5) * (0.4 + intensity * 0.2);
  ctx.fillRect(cx - barW / 2, cy - barH / 2, barW, barH);
}

/**
 * Renders a precomputed `DitherTextureField` onto a Canvas2D surface using
 * perceptual OKLCH palette inks and uniform shimmer animation across all glyph shapes.
 */
export function renderDitherFieldToCanvas(
  canvas: HTMLCanvasElement,
  field: DitherTextureField,
  options: RenderDitherCanvasOptions,
): void {
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return;

  const { config, mode, animPhase = 0, transparentBackground = false, dpr = 1 } = options;
  const safeDpr = Math.max(1, dpr);
  const targetW = Math.max(1, Math.round(field.width * safeDpr));
  const targetH = Math.max(1, Math.round(field.height * safeDpr));

  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }

  ctx.save();
  ctx.setTransform(safeDpr, 0, 0, safeDpr, 0, 0);

  const tokens = resolveDitherThemeTokens(config, mode);

  if (transparentBackground) {
    ctx.clearRect(0, 0, field.width, field.height);
  } else {
    ctx.globalAlpha = 1;
    ctx.fillStyle = toRgbCss(tokens.bg);
    ctx.fillRect(0, 0, field.width, field.height);
  }

  const inkColors = [
    '',
    toRgbCss(tokens.inkLow),
    toRgbCss(tokens.inkMid),
    toRgbCss(tokens.inkHigh),
  ] as const;

  const stride = config.pixelSize + config.gap;
  const { cols, rows, matrix, shape } = field;

  for (let y = 0; y < rows; y++) {
    const py = y * stride;
    for (let x = 0; x < cols; x++) {
      const intensity = matrix[y * cols + x]!;
      if (intensity === 0) continue;

      const weight = LEVEL_WEIGHTS[intensity] ?? 0.35;
      const shimmer =
        animPhase > 0 ? 0.72 + Math.sin(animPhase + x * 0.25 + y * 0.15) * 0.28 : 1;
      const alpha = Math.min(1, config.opacity * weight * shimmer);
      if (alpha <= 0.004) continue;

      ctx.globalAlpha = alpha;
      ctx.fillStyle = inkColors[intensity] ?? inkColors[1];
      drawGlyph(ctx, shape, x * stride, py, config.pixelSize, config.gap, intensity);
    }
  }

  ctx.restore();
}
