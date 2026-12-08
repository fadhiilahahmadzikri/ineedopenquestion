import { describe, expect, it, vi } from 'vitest';
import { createInitialGhostState, stepGhostBehavior } from './ghost-behavior-stepper';

function createNoopEffects() {
  return {
    onSpawnBubble: vi.fn(),
    onClearBubble: vi.fn(),
    onPlayZip: vi.fn(),
    onPlayBounce: vi.fn(),
    onPlaySpoofLunge: vi.fn(),
    onSpawnSmoke: vi.fn(),
  };
}

describe('stepGhostBehavior state machine', () => {
  it('chases active decoy pointer and returns to home anchor after idle timeout expires', () => {
    const state = createInitialGhostState(200, 320);
    state.pointerX = 500;
    state.pointerY = 120;
    state.pointerActive = true;
    state.lastPointerMoveTimeMs = 1000;
    state.mode = 'decoy-chase';

    const effects = createNoopEffects();

    // Pointer actively moving within timeout: stays in decoy-chase and moves away from origin
    for (let i = 1; i <= 10; i++) {
      stepGhostBehavior({
        state,
        nowMs: 1200 + i * 16,
        dt: 0.016,
        elapsed: i * 0.016,
        vw: 900,
        vh: 700,
        decoyEnabled: true,
        wanderEnabled: true,
        idleTimeoutMs: 1600,
        overlayOpen: false,
        effects,
      });
    }

    expect(state.mode).toBe('decoy-chase');
    expect(state.posX).toBeGreaterThan(220);
    expect(state.posY).toBeLessThan(305);
    expect(effects.onSpawnSmoke).toHaveBeenCalledWith(
      expect.any(Number),
      expect.any(Number),
      expect.any(Number),
      expect.any(Number),
      1,
      'dash',
    );

    // Once pointer stays idle past 1600ms, transitions to returning back to home anchor
    stepGhostBehavior({
      state,
      nowMs: 3000,
      dt: 0.016,
      elapsed: 1.0,
      vw: 900,
      vh: 700,
      decoyEnabled: true,
      wanderEnabled: true,
      idleTimeoutMs: 1600,
      overlayOpen: false,
      effects,
    });
    expect(state.mode).toBe('returning');

    // Step frames until settled back at anchor
    for (let i = 0; i < 160; i++) {
      stepGhostBehavior({
        state,
        nowMs: 3016 + i * 16,
        dt: 0.016,
        elapsed: 1.0 + i * 0.016,
        vw: 900,
        vh: 700,
        decoyEnabled: true,
        wanderEnabled: true,
        idleTimeoutMs: 1600,
        overlayOpen: false,
        effects,
      });
      const currentMode: string = state.mode;
      if (currentMode === 'home-idle') break;
    }

    expect(state.mode).toBe('home-idle');
    expect(Math.hypot(state.posX - state.anchorX, state.posY - state.anchorY)).toBeLessThan(15);
  });

  it('performs subtle micro-motion at home-idle and can wander across the screen when idle timer expires', () => {
    const state = createInitialGhostState(200, 320);
    state.modeTimer = 0.05;
    const effects = createNoopEffects();

    stepGhostBehavior({
      state,
      nowMs: 5000,
      dt: 0.02,
      elapsed: 0.5,
      vw: 900,
      vh: 700,
      decoyEnabled: true,
      wanderEnabled: false,
      idleTimeoutMs: 1600,
      overlayOpen: false,
      effects,
    });

    // Subtle micro-motion shifts position slightly around anchor without leaving for wander
    expect(state.mode).toBe('home-idle');
    expect(state.posX).not.toBe(200);
    expect(Math.abs(state.posZ)).toBeGreaterThan(0);

    // Enabling wander transitions out of home-idle when timer reaches zero
    state.modeTimer = 0.01;
    stepGhostBehavior({
      state,
      nowMs: 5050,
      dt: 0.05,
      elapsed: 1.2,
      vw: 900,
      vh: 700,
      decoyEnabled: true,
      wanderEnabled: true,
      idleTimeoutMs: 1600,
      overlayOpen: false,
      effects,
    });

    expect(['dash-prep', 'glide', 'spoof-prep']).toContain(state.mode);
  });

  it('spawns greeting bubbles in home-idle and tracks hop vertical velocity', () => {
    const state = createInitialGhostState(200, 320);
    state.idleBubbleCooldown = 0.02;
    state.rightBounceProgress = 0.1;
    const effects = createNoopEffects();

    const stepResult = stepGhostBehavior({
      state,
      nowMs: 1000,
      dt: 0.05,
      elapsed: 0.9,
      vw: 900,
      vh: 700,
      decoyEnabled: true,
      wanderEnabled: true,
      idleTimeoutMs: 1500,
      overlayOpen: false,
      effects,
    });

    expect(effects.onSpawnBubble).toHaveBeenCalledWith('idle');
    expect(Math.abs(stepResult.hopVelY)).toBeGreaterThan(0);
  });

  it('constrains roaming and decoy chase inside stripBounds and reacts to voiceEnergy', () => {
    const state = createInitialGhostState(300, 140);
    state.pointerX = 880;
    state.pointerY = 660;
    state.pointerActive = true;
    state.lastPointerMoveTimeMs = 1000;
    state.mode = 'decoy-chase';

    const stripBounds = {
      left: 180,
      right: 420,
      centerY: 140,
      minY: 134,
      maxY: 146,
    };
    const effects = createNoopEffects();

    let latestResult = stepGhostBehavior({
      state,
      nowMs: 1100,
      dt: 0.02,
      elapsed: 0.5,
      vw: 900,
      vh: 700,
      decoyEnabled: true,
      wanderEnabled: true,
      idleTimeoutMs: 1500,
      overlayOpen: false,
      stripBounds,
      voiceEnergy: 0.85,
      effects,
    });

    for (let i = 1; i <= 25; i++) {
      latestResult = stepGhostBehavior({
        state,
        nowMs: 1100 + i * 20,
        dt: 0.02,
        elapsed: 0.5 + i * 0.02,
        vw: 900,
        vh: 700,
        decoyEnabled: true,
        wanderEnabled: true,
        idleTimeoutMs: 1500,
        overlayOpen: false,
        stripBounds,
        voiceEnergy: 0.85,
        effects,
      });
    }

    expect(state.posX).toBeGreaterThanOrEqual(stripBounds.left);
    expect(state.posX).toBeLessThanOrEqual(stripBounds.right);
    expect(state.posY).toBeGreaterThanOrEqual(stripBounds.minY);
    expect(state.posY).toBeLessThanOrEqual(stripBounds.maxY);
    expect(latestResult.eyeWideFactor).toBeGreaterThan(1.1);

    // Bidirectional jelly bounce shifts lean left when gaze points left
    state.pointerX = 40;
    state.rightBounceProgress = 0.96;
    latestResult = stepGhostBehavior({
      state,
      nowMs: 1700,
      dt: 0.02,
      elapsed: 1.5,
      vw: 900,
      vh: 700,
      decoyEnabled: true,
      wanderEnabled: true,
      idleTimeoutMs: 1500,
      overlayOpen: false,
      stripBounds,
      voiceEnergy: 0.5,
      effects,
    });
    expect(state.bounceDirection).toBe(-1);
    expect(Math.abs(latestResult.rightStretch)).toBeGreaterThan(0);
  });
});
