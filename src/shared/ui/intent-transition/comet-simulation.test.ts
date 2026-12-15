import { describe, expect, it } from 'vitest';
import {
  ACTIVE_INTENT_TRANSITION_PALETTE_ID,
  INTENT_TRANSITION_CONFIG,
  INTENT_TRANSITION_PALETTES,
} from '@/shared/config';
import { CometTransitionSimulation, computeGranularPhase } from './comet-simulation';

describe('CometTransitionSimulation physics and choreography', () => {
  it('fires phase changes, midpoint swap at 0.68, and completes cleanly at 1.0', () => {
    const palette = INTENT_TRANSITION_PALETTES[ACTIVE_INTENT_TRANSITION_PALETTE_ID];
    const sim = new CometTransitionSimulation();
    const bounds = { halfW: 0.25, halfH: 0.5 };
    sim.reset(bounds, palette);

    const seenPhases: number[] = [];
    let midpointCount = 0;
    let completeCount = 0;

    // Step through a 1600ms transition in 30ms increments (~65 iterations exceeds 1.0 cleanly).
    for (let i = 0; i < 70; i++) {
      if (!sim.active) break;
      const res = sim.step(0.03, INTENT_TRANSITION_CONFIG.DURATION_MS, false, bounds, palette);
      if (res.phaseChangedTo !== null) {
        seenPhases.push(res.phaseChangedTo);
      }
      if (res.shouldFireMidpoint) {
        midpointCount += 1;
        expect(res.frame.progress).toBeGreaterThanOrEqual(INTENT_TRANSITION_CONFIG.MIDPOINT_PROGRESS);
      }
      if (res.shouldFireComplete) {
        completeCount += 1;
        expect(res.frame.progress).toBe(1);
      }
    }

    expect(seenPhases).toEqual([0, 1, 2, 3]);
    expect(midpointCount).toBe(1);
    expect(completeCount).toBe(1);
    expect(sim.active).toBe(false);
  });

  it('populates finite ribbon strip coordinates and bounded particle counts', () => {
    const palette = INTENT_TRANSITION_PALETTES[ACTIVE_INTENT_TRANSITION_PALETTE_ID];
    const sim = new CometTransitionSimulation();
    const bounds = { halfW: 0.28, halfH: 0.5 };
    sim.reset(bounds, palette);

    let stepRes = sim.step(0.016, INTENT_TRANSITION_CONFIG.DURATION_MS, true, bounds, palette);
    expect(stepRes.frame.activeParticleCount).toBeLessThanOrEqual(sim.maxParticles);

    for (let i = 0; i < 8; i++) {
      stepRes = sim.step(0.025, INTENT_TRANSITION_CONFIG.DURATION_MS, true, bounds, palette);
    }
    expect(stepRes.frame.activeParticleCount).toBeGreaterThan(0);
    expect(stepRes.frame.activeParticleCount).toBeLessThanOrEqual(sim.maxParticles);
    for (let i = 0; i < sim.ribbonData.length; i++) {
      expect(Number.isFinite(sim.ribbonData[i])).toBe(true);
    }
    expect(computeGranularPhase(0.1)).toBe(0);
    expect(computeGranularPhase(0.35)).toBe(1);
    expect(computeGranularPhase(0.55)).toBe(2);
    expect(computeGranularPhase(0.75)).toBe(3);
  });
});
