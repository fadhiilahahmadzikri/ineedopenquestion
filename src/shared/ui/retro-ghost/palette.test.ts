import { describe, expect, it } from 'vitest';
import { buildRetroGhostPalette, clamp, hexToRgb } from './palette';

describe('retro-ghost palette utilities', () => {
  it('parses 3-digit and 6-digit hex codes and falls back safely on malformed input', () => {
    expect(hexToRgb('#F6F9FF')).toEqual([246, 249, 255]);
    expect(hexToRgb('#abc')).toEqual([170, 187, 204]);
    expect(hexToRgb('not-a-hex')).toEqual([246, 249, 255]);
  });

  it('builds a 5-tone ramp and interpolates cleanly toward depth fog color', () => {
    const base = hexToRgb('#F6F9FF');
    const fog = hexToRgb('#060911');

    const clear = buildRetroGhostPalette({ baseRgb: base, fogRgb: fog, fogFactor: 0 });
    const foggy = buildRetroGhostPalette({ baseRgb: base, fogRgb: fog, fogFactor: 1 });

    expect(clear.ramp).toHaveLength(5);
    expect(clear.ramp[4]![0]).toBeGreaterThanOrEqual(clear.ramp[3]![0]);
    expect(foggy.ramp[3]).toEqual(fog);
    expect(foggy.darkVoid).toEqual(fog);
    expect(foggy.mouthOutline).toEqual(fog);
  });

  it('applies custom angry body tint and aura highlight colors when angryBlend is active', () => {
    const base = hexToRgb('#F6F9FF');
    const crimson = hexToRgb('#EF4444');
    const hellfire = hexToRgb('#F43F5E');

    const palette = buildRetroGhostPalette({
      baseRgb: base,
      angryBlend: 1,
      angryBodyRgb: crimson,
      angryTintStrength: 1,
      auraRgb: hellfire,
    });

    expect(palette.ramp[3]).toEqual(crimson);
    expect(palette.angryMark).toEqual(hellfire);
  });

  it('clamps out-of-range scalars cleanly', () => {
    expect(clamp(-5, 0, 10)).toBe(0);
    expect(clamp(25, 0, 10)).toBe(10);
    expect(clamp(4, 0, 10)).toBe(4);
  });
});
