import { describe, expect, it } from 'vitest';
import { DEFAULT_QR_STUDIO_CONFIG, QR_STUDIO_LIMITS } from '@/shared/config';
import { buildQrRenderModel, evaluateQrScanContrast, isInsideQrFinder } from './index';

describe('qr-matrix & qr-contrast', () => {
  it('forces ECC Level H and punches out center dots while keeping finder boxes intact when logo is enabled', () => {
    const model = buildQrRenderModel('https://openquestion.my.id/i/survei-pasien', {
      errorCorrectionLevel: 'M',
      logoEnabled: true,
      logoScalePct: 22,
    });

    expect(model.effectiveEcc).toBe('H');
    expect(model.finderOrigins).toHaveLength(3);
    expect(model.cutout).not.toBeNull();

    const center = model.size / 2;
    for (const dot of model.dataModules) {
      expect(isInsideQrFinder(dot.row, dot.col, model.size)).toBe(false);
      const dist = Math.hypot(dot.col + 0.5 - center, dot.row + 0.5 - center);
      expect(dist).toBeGreaterThanOrEqual(model.cutout!.radiusModules);
    }
  });

  it('respects selected ECC and keeps center modules intact when logo is disabled', () => {
    const model = buildQrRenderModel('https://openquestion.my.id/i/survei-pasien', {
      errorCorrectionLevel: 'M',
      logoEnabled: false,
      logoScalePct: 22,
    });

    expect(model.effectiveEcc).toBe('M');
    expect(model.cutout).toBeNull();
  });

  it('evaluates scan contrast against flame base and glow colors accurately', () => {
    const passing = evaluateQrScanContrast(DEFAULT_QR_STUDIO_CONFIG, [
      QR_STUDIO_LIMITS.FLAME_FLUID_BASE_HEX,
      QR_STUDIO_LIMITS.FLAME_FLUID_GLOW_SAMPLE_HEX,
    ]);
    expect(passing.passesAa).toBe(true);
    expect(passing.worstRatio).toBeGreaterThanOrEqual(QR_STUDIO_LIMITS.MIN_CONTRAST_RATIO);

    const lowContrast = evaluateQrScanContrast({
      ...DEFAULT_QR_STUDIO_CONFIG,
      dotColorMode: 'solid',
      dotColor: '#0F172A',
      eyeColor: '#1E293B',
    });
    expect(lowContrast.passesAa).toBe(false);
    expect(lowContrast.worstRatio).toBeLessThan(QR_STUDIO_LIMITS.MIN_CONTRAST_RATIO);
  });
});
