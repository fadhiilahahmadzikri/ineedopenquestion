import { describe, expect, it } from 'vitest';
import { DEFAULT_MASCOT_CONFIG, MASCOT_SLIDER_BOUNDS, MASCOT_STUDIO_CONFIG } from '@/shared/config';
import {
  normalizeHexColor,
  parseMascotImportPayload,
  sanitizeMascotConfig,
  serializeMascotExportPayload,
} from './mascot-config-codec';

describe('mascot-config-codec', () => {
  it('normalizes 3-digit and 6-digit hex colors cleanly and rejects invalid inputs', () => {
    expect(normalizeHexColor('#abc')).toBe('#AABBCC');
    expect(normalizeHexColor(' #f43f5e ')).toBe('#F43F5E');
    expect(normalizeHexColor('rgb(1,2,3)')).toBeNull();
    expect(normalizeHexColor('not-a-hex')).toBeNull();
  });

  it('rejects removed legacy emotions and clamps numeric bounds cleanly', () => {
    const legacyInput = {
      emotion: 'sad',
      eyeStyle: 'nonexistent',
      pose: 'unknown-pose',
      color: '#ef4',
      angryBodyColor: '#ef4444',
      angryTintStrength: 99,
      scale: -5,
      batCount: 99,
      allowExtremeAutoEmotions: false,
      palette: ['#ef4', '#112233', '#112233', 'invalid'],
    };

    const sanitized = sanitizeMascotConfig(legacyInput);

    expect(sanitized.emotion).toBe('auto');
    expect(sanitized.eyeStyle).toBe(DEFAULT_MASCOT_CONFIG.eyeStyle);
    expect(sanitized.pose).toBe(DEFAULT_MASCOT_CONFIG.pose);
    expect(sanitized.color).toBe('#EEFF44');
    expect(sanitized.angryBodyColor).toBe('#EF4444');
    expect(sanitized.angryTintStrength).toBe(MASCOT_SLIDER_BOUNDS.angryTintStrength.max);
    expect(sanitized.scale).toBe(MASCOT_SLIDER_BOUNDS.scale.min);
    expect(sanitized.batCount).toBe(MASCOT_SLIDER_BOUNDS.batCount.max);
    expect(sanitized.allowExtremeAutoEmotions).toBe(false);
    expect(sanitized.palette).toEqual(['#EEFF44', '#112233']);
  });

  it('round-trips JSON export envelopes and rejects incompatible schemas', () => {
    const custom = sanitizeMascotConfig({
      ...DEFAULT_MASCOT_CONFIG,
      emotion: 'angry',
      angryBodyColor: '#EF4444',
      angryBubbleColor: '#FFE4E6',
      angryBubbleTextColor: '#450A0A',
    });

    const envelope = serializeMascotExportPayload(custom);
    expect(envelope.schema).toBe(MASCOT_STUDIO_CONFIG.EXPORT_SCHEMA);

    const parsed = parseMascotImportPayload(JSON.stringify(envelope));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value.emotion).toBe('angry');
      expect(parsed.value.angryBodyColor).toBe('#EF4444');
      expect(parsed.value.angryBubbleColor).toBe('#FFE4E6');
      expect(parsed.value.angryBubbleTextColor).toBe('#450A0A');
    }

    const wrongSchema = parseMascotImportPayload(
      JSON.stringify({ schema: 'other-schema-v99', config: {} }),
    );
    expect(wrongSchema.ok).toBe(false);
  });
});
