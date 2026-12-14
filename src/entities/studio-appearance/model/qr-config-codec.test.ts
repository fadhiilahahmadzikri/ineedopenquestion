import { describe, expect, it } from 'vitest';
import { DEFAULT_QR_STUDIO_CONFIG, QR_STUDIO_LIMITS } from '@/shared/config';
import { sanitizeQrConfig } from './qr-config-codec';

describe('qr-config-codec', () => {
  it('returns default config when input is null or malformed', () => {
    expect(sanitizeQrConfig(null)).toEqual(DEFAULT_QR_STUDIO_CONFIG);
    expect(sanitizeQrConfig(['invalid'])).toEqual(DEFAULT_QR_STUDIO_CONFIG);
  });

  it('clamps numeric bounds, validates hex colors, and locks ECC H when logo is active', () => {
    const res = sanitizeQrConfig({
      backgroundType: 'dither',
      fluidSmokeIntensity: 99,
      ditherOpacity: 0.05,
      dotStyle: 'rounded',
      dotColor: '#aabbcc',
      dotGradientEnd: 'bad-color',
      logoMode: 'brand',
      logoScalePct: 80,
      errorCorrectionLevel: 'M',
    });

    expect(res.backgroundType).toBe('dither');
    expect(res.fluidSmokeIntensity).toBe(QR_STUDIO_LIMITS.MAX_FLUID_SMOKE);
    expect(res.ditherOpacity).toBe(QR_STUDIO_LIMITS.MIN_DITHER_OPACITY);
    expect(res.dotStyle).toBe('rounded');
    expect(res.dotColor).toBe('#AABBCC');
    expect(res.dotGradientEnd).toBe(DEFAULT_QR_STUDIO_CONFIG.dotGradientEnd);
    expect(res.logoScalePct).toBe(QR_STUDIO_LIMITS.MAX_LOGO_SCALE_PCT);
    expect(res.errorCorrectionLevel).toBe('H');
  });

  it('preserves chosen lower ECC when logo is turned off', () => {
    const res = sanitizeQrConfig({
      logoMode: 'none',
      errorCorrectionLevel: 'M',
    });
    expect(res.logoMode).toBe('none');
    expect(res.errorCorrectionLevel).toBe('M');
  });
});
