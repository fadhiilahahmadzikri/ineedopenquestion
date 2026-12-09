import { describe, expect, it, vi } from 'vitest';
import { detectVocalFormantFromBins } from '@/shared/lib/voice';
import { createInitialGhostState, stepGhostBehavior } from './ghost-behavior-stepper';
import { SecondOrderDynamics } from './physics';
import { INTERVIEW_EMOTION_POOL, charToVisemeKey } from './viseme';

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

    // Wait frames until SecondOrderDynamics spring settles cleanly at home anchor
    for (let i = 0; i < 240; i++) {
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
    expect(Math.hypot(state.posX - state.anchorX, state.posY - state.anchorY)).toBeLessThan(18);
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

    expect(['move-prep', 'glide', 'spoof-prep']).toContain(state.mode);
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

  it('uses SecondOrderDynamics overshoot, waitingSleep mood, zero angry emotions, and A/I/U/E/O formants', () => {
    expect(INTERVIEW_EMOTION_POOL as readonly string[]).not.toContain('angry');

    const spring = new SecondOrderDynamics(2.0, 0.62, 0.0, 0);
    let maxVal = 0;
    for (let i = 0; i < 60; i++) {
      maxVal = Math.max(maxVal, spring.update(0.016, 100));
    }
    expect(maxVal).toBeGreaterThan(100);
    expect(spring.y).toBeGreaterThan(95);

    const state = createInitialGhostState(300, 200);
    const effects = createNoopEffects();
    const sleepingStep = stepGhostBehavior({
      state,
      nowMs: 1000,
      dt: 0.016,
      elapsed: 0.5,
      vw: 800,
      vh: 600,
      decoyEnabled: false,
      wanderEnabled: false,
      idleTimeoutMs: 1500,
      overlayOpen: false,
      waitingSleep: true,
      effects,
    });
    expect(sleepingStep.effectiveEmotion).toBe('sleepy');

    expect(charToVisemeKey('A')).toBe('A');
    expect(charToVisemeKey('i')).toBe('I');
    expect(charToVisemeKey('u')).toBe('U');
    expect(charToVisemeKey('e')).toBe('E');
    expect(charToVisemeKey('o')).toBe('O');
    expect(charToVisemeKey('b')).toBe('REST');

    const fft = new Uint8Array(128).fill(0);
    // Boost high vocal band around ~2.2kHz -> bin ~13 at 44.1kHz/256
    fft[11] = 220;
    fft[12] = 240;
    fft[13] = 220;
    const sample = detectVocalFormantFromBins(fft, 44100, 128);
    expect(['I', 'E']).toContain(sample.viseme);
    expect(sample.energy).toBeGreaterThan(0.05);
  });
});
