import {
  QR_STUDIO_LIMITS,
  type QrDotStyle,
  type QrEyeStyle,
  type QrStudioConfig,
} from '@/shared/config';
import {
  QR_FINDER_BOX_SIZE,
  buildQrRenderModel,
  type QrRenderModel,
} from './qr-matrix';

export interface PaintQrRect {
  x: number;
  y: number;
  size: number;
}

export interface PaintStyledQrOptions {
  logoImage?: CanvasImageSource | null;
}

function fillRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const safeR = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, safeR);
  ctx.fill();
}

function paintDataModule(
  ctx: CanvasRenderingContext2D,
  style: QrDotStyle,
  x: number,
  y: number,
  unit: number,
): void {
  if (style === 'dots') {
    ctx.beginPath();
    ctx.arc(x + unit / 2, y + unit / 2, unit * 0.41, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  if (style === 'rounded') {
    fillRoundedRect(ctx, x + unit * 0.08, y + unit * 0.08, unit * 0.84, unit * 0.84, unit * 0.25);
    return;
  }
  ctx.fillRect(x, y, unit, unit);
}

function paintFinderEye(
  ctx: CanvasRenderingContext2D,
  eyeStyle: QrEyeStyle,
  originX: number,
  originY: number,
  unit: number,
  eyeColor: string,
): void {
  const outerSize = QR_FINDER_BOX_SIZE * unit;
  const strokeWidth = unit;
  const ringHalf = strokeWidth / 2;

  ctx.save();
  ctx.strokeStyle = eyeColor;
  ctx.fillStyle = eyeColor;
  ctx.lineWidth = strokeWidth;

  if (eyeStyle === 'circle') {
    const cx = originX + outerSize / 2;
    const cy = originY + outerSize / 2;
    ctx.beginPath();
    ctx.arc(cx, cy, outerSize / 2 - ringHalf, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, unit * 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  const outerRadius = eyeStyle === 'rounded' ? unit * 1.5 : 0;
  ctx.beginPath();
  ctx.roundRect(
    originX + ringHalf,
    originY + ringHalf,
    outerSize - strokeWidth,
    outerSize - strokeWidth,
    outerRadius,
  );
  ctx.stroke();

  const innerOffset = unit * 2;
  const innerSize = unit * 3;
  if (eyeStyle === 'rounded') {
    fillRoundedRect(ctx, originX + innerOffset, originY + innerOffset, innerSize, innerSize, unit * 0.8);
  } else {
    ctx.fillRect(originX + innerOffset, originY + innerOffset, innerSize, innerSize);
  }
  ctx.restore();
}

/**
 * Draws the styled transparent QR modules, finder eyes, and optional center emblem onto Canvas2D
 * using exact geometry shared with `StyledQrCode`.
 */
export function paintStyledQrToCanvas(
  ctx: CanvasRenderingContext2D,
  rect: PaintQrRect,
  value: string,
  config: QrStudioConfig,
  options: PaintStyledQrOptions = {},
): QrRenderModel {
  const logoEnabled = config.logoMode !== 'none';
  const model = buildQrRenderModel(value, {
    errorCorrectionLevel: config.errorCorrectionLevel,
    logoEnabled,
    logoScalePct: config.logoScalePct,
  });

  const unit = rect.size / model.totalSize;
  const originX = rect.x + model.quietZone * unit;
  const originY = rect.y + model.quietZone * unit;

  ctx.save();

  if (config.dotColorMode === 'gradient') {
    const grad = ctx.createLinearGradient(rect.x, rect.y, rect.x + rect.size, rect.y + rect.size);
    grad.addColorStop(0, config.dotColor);
    grad.addColorStop(1, config.dotGradientEnd);
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = config.dotColor;
  }

  for (const mod of model.dataModules) {
    paintDataModule(
      ctx,
      config.dotStyle,
      originX + mod.col * unit,
      originY + mod.row * unit,
      unit,
    );
  }

  for (const finder of model.finderOrigins) {
    paintFinderEye(
      ctx,
      config.eyeStyle,
      originX + finder.col * unit,
      originY + finder.row * unit,
      unit,
      config.eyeColor,
    );
  }

  if (logoEnabled && model.cutout && options.logoImage) {
    const cx = originX + model.cutout.centerModules * unit;
    const cy = originY + model.cutout.centerModules * unit;
    const badgeRadius = model.cutout.radiusModules * unit * 0.84;
    const logoSize = badgeRadius * 1.48;

    ctx.save();
    ctx.fillStyle = QR_STUDIO_LIMITS.FLAME_FLUID_BASE_HEX;
    ctx.globalAlpha = 0.88;
    ctx.beginPath();
    ctx.arc(cx, cy, badgeRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 0.3;
    ctx.strokeStyle = config.eyeColor;
    ctx.lineWidth = Math.max(2, unit * 0.14);
    ctx.stroke();

    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, badgeRadius * 0.88, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(
      options.logoImage,
      cx - logoSize / 2,
      cy - logoSize / 2,
      logoSize,
      logoSize,
    );
    ctx.restore();
  }

  ctx.restore();
  return model;
}
