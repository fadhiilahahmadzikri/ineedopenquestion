import QRCode from 'qrcode';
import {
  QR_STUDIO_LIMITS,
  type QrErrorCorrectionLevel,
} from '@/shared/config';

export interface QrModuleCoord {
  row: number;
  col: number;
}

export interface QrCutoutCircle {
  centerModules: number;
  radiusModules: number;
}

export interface QrRenderModel {
  size: number;
  quietZone: number;
  totalSize: number;
  effectiveEcc: QrErrorCorrectionLevel;
  finderOrigins: ReadonlyArray<QrModuleCoord>;
  dataModules: ReadonlyArray<QrModuleCoord>;
  cutout: QrCutoutCircle | null;
}

export interface BuildQrRenderModelOptions {
  errorCorrectionLevel: QrErrorCorrectionLevel;
  logoEnabled: boolean;
  logoScalePct: number;
  quietZone?: number;
}

export const QR_FINDER_BOX_SIZE = 7;

export function isInsideQrFinder(row: number, col: number, matrixSize: number): boolean {
  const inTop = row < QR_FINDER_BOX_SIZE;
  const inBottom = row >= matrixSize - QR_FINDER_BOX_SIZE;
  const inLeft = col < QR_FINDER_BOX_SIZE;
  const inRight = col >= matrixSize - QR_FINDER_BOX_SIZE;
  return (inTop && inLeft) || (inTop && inRight) || (inBottom && inLeft);
}

/**
 * Generates an immutable QR render model with transparent module coords, finder corner origins,
 * and automatic Level H error correction + circular center punch-out when a logo is shown.
 */
export function buildQrRenderModel(
  value: string,
  options: BuildQrRenderModelOptions,
): QrRenderModel {
  const normalizedValue = value.trim() || 'https://wawancara.local';
  const effectiveEcc: QrErrorCorrectionLevel = options.logoEnabled
    ? 'H'
    : options.errorCorrectionLevel;

  const qr = QRCode.create(normalizedValue, {
    errorCorrectionLevel: effectiveEcc,
  });

  const size = qr.modules.size;
  const quietZone = options.quietZone ?? QR_STUDIO_LIMITS.QUIET_ZONE_MODULES;
  const totalSize = size + quietZone * 2;
  const finderOrigins: QrModuleCoord[] = [
    { row: 0, col: 0 },
    { row: 0, col: size - QR_FINDER_BOX_SIZE },
    { row: size - QR_FINDER_BOX_SIZE, col: 0 },
  ];

  const centerModules = size / 2;
  const clampedLogoPct = Math.min(
    QR_STUDIO_LIMITS.MAX_LOGO_SCALE_PCT,
    Math.max(QR_STUDIO_LIMITS.MIN_LOGO_SCALE_PCT, options.logoScalePct),
  );
  const cutoutRadiusModules = options.logoEnabled
    ? (clampedLogoPct / 100) * size * 0.5 + 0.9
    : 0;

  const dataModules: QrModuleCoord[] = [];
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (isInsideQrFinder(row, col, size)) continue;
      if (!qr.modules.get(row, col)) continue;

      if (cutoutRadiusModules > 0) {
        const dx = col + 0.5 - centerModules;
        const dy = row + 0.5 - centerModules;
        if (Math.hypot(dx, dy) < cutoutRadiusModules) continue;
      }

      dataModules.push({ row, col });
    }
  }

  return {
    size,
    quietZone,
    totalSize,
    effectiveEcc,
    finderOrigins,
    dataModules,
    cutout:
      cutoutRadiusModules > 0
        ? { centerModules, radiusModules: cutoutRadiusModules }
        : null,
  };
}
