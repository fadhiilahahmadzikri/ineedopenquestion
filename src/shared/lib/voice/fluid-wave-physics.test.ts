import { describe, expect, it } from 'vitest';
import type { AmbientSpectrumFrame } from './ambient-audio-source';
import { FluidWaveSimulation, encodeWaveTextureRgba } from './fluid-wave-physics';
import { FLUID_SOFT_SMOKE_CONFIG } from './fluid-webgl-shaders';

function buildFrame(energy: number, rawEnergy: number, active: boolean): AmbientSpectrumFrame {
  const bands = new Float32Array(FLUID_SOFT_SMOKE_CONFIG.LOBE_COUNT).fill(energy);
  return { bands, energy, rawEnergy, active };
}

describe('FluidWaveSimulation & encodeWaveTextureRgba', () => {
  it('advances flowOffset and wispOffset monotonically and accelerates sharply on voice input', () => {
    const sim = new FluidWaveSimulation('dome');
    const idleFrame = buildFrame(0.24, 0, false);

    let prevFlow = -1;
    let prevWisp = -1;
    let idleEndVelocity = 0;

    for (let i = 0; i < 40; i++) {
      const u = sim.step(0.016, idleFrame, { curveMode: 'dome' });
      expect(u.flowOffset).toBeGreaterThan(prevFlow);
      expect(u.wispOffset).toBeGreaterThan(prevWisp);
      prevFlow = u.flowOffset;
      prevWisp = u.wispOffset;
      idleEndVelocity = u.currentVelocity;
    }

    const voicedFrame = buildFrame(0.76, 0.72, true);
    let voicedVelocity = idleEndVelocity;
    let peakSmoke = 0;

    for (let i = 0; i < 30; i++) {
      const u = sim.step(0.016, voicedFrame, { curveMode: 'dome' });
      expect(u.flowOffset).toBeGreaterThan(prevFlow);
      expect(u.wispOffset).toBeGreaterThan(prevWisp);
      prevFlow = u.flowOffset;
      prevWisp = u.wispOffset;
      voicedVelocity = u.currentVelocity;
      peakSmoke = Math.max(peakSmoke, u.smokeIntensity);
    }

    expect(voicedVelocity).toBeGreaterThan(idleEndVelocity * 2.2);
    expect(peakSmoke).toBeGreaterThan(FLUID_SOFT_SMOKE_CONFIG.SMOKE_INTENSITY_DEFAULT);

    // Silence decay remains forward-moving and eases down smoothly without negative flow
    let prevVel = voicedVelocity;
    for (let i = 0; i < 12; i++) {
      const u = sim.step(0.016, idleFrame, { curveMode: 'dome' });
      expect(u.flowOffset).toBeGreaterThan(prevFlow);
      expect(u.currentVelocity).toBeLessThanOrEqual(prevVel + 0.0001);
      prevFlow = u.flowOffset;
      prevVel = u.currentVelocity;
    }
  });

  it('encodes 15 fluid lobes into a 64x1 RGBA buffer with Hermite interpolation and opaque alpha', () => {
    const lobes = FLUID_SOFT_SMOKE_CONFIG.LOBE_COUNT;
    const heights = new Float32Array(lobes).fill(0.2);
    heights[7] = 1.15;
    const wake = new Float32Array(lobes).fill(0.6);
    const surge = new Float32Array(lobes).fill(0.5);
    const out = new Uint8Array(FLUID_SOFT_SMOKE_CONFIG.TEX_WIDTH * 4);

    encodeWaveTextureRgba(heights, wake, surge, out);

    expect(out.length).toBe(256);
    expect(out[3]).toBe(255);
    expect(out[255]).toBe(255);

    const edgeHeight = out[0] ?? 0;
    const midByteIdx = Math.floor(FLUID_SOFT_SMOKE_CONFIG.TEX_WIDTH / 2) * 4;
    const centerHeight = out[midByteIdx] ?? 0;
    expect(centerHeight).toBeGreaterThan(edgeHeight);
    expect(centerHeight).toBeLessThanOrEqual(255);
  });
});
