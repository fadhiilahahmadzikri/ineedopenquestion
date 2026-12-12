import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_MASCOT_CONFIG } from '@/shared/config';
import { detectVocalFormantFromBins } from '@/shared/lib/voice';
import { buildClothArmSpec, resolveHandPoseTargets } from './arm-sdf';
import {
  createInitialGhostState,
  pickMixedHandPose,
  pickSafeInterviewEmotion,
  stepGhostBehavior,
  triggerVanishWarp,
  type StepBehaviorEffects,
} from './ghost-behavior-stepper';
import { SecondOrderDynamics } from './physics';
import {
  EXTREME_INTERVIEW_EMOTION_POOL,
  INTERVIEW_EMOTION_POOL,
  charToMouthViseme,
} from './viseme';

function createNoopEffects(): StepBehaviorEffects {
  return {
    onSpawnBubble: vi.fn(),
    onClearBubble: vi.fn(),
    onPlayZip: vi.fn(),
    onPlayBounce: vi.fn(),
    onPlayPhase: vi.fn(),
    onSpawnSmoke: vi.fn(),
  };
}

describe('stepGhostBehavior and POC core kinematics', () => {
  it('follows POC decoy dissolve chase beside pointer without zigzag and returns home after idle timeout', () => {
    const state = createInitialGhostState(200, 300);
    const effects = createNoopEffects();

    state.pointerActive = true;
    state.pointerX = 560;
    state.pointerY = 180;
    state.lastPointerMoveTimeMs = 1000;

    for (let i = 0; i < 40; i++) {
      stepGhostBehavior({
        state,
        nowMs: 1100,
        dt: 0.016,
        elapsed: 0.5 + i * 0.016,
        vw: 1000,
        vh: 800,
        decoyEnabled: true,
        wanderEnabled: true,
        idleTimeoutMs: 1500,
        overlayOpen: false,
        effects,
      });
    }

    expect(state.mode).toBe('decoy-chase');
    expect(state.goalX).toBe(606);
    expect(state.goalY).toBe(142);
    expect(state.posX).toBeGreaterThan(220);
    expect(state.posY).toBeLessThan(305);
    expect(effects.onSpawnSmoke).toHaveBeenCalled();

    stepGhostBehavior({
      state,
      nowMs: 3200,
      dt: 0.016,
      elapsed: 1.4,
      vw: 1000,
      vh: 800,
      decoyEnabled: true,
      wanderEnabled: true,
      idleTimeoutMs: 1500,
      overlayOpen: false,
      effects,
    });

    expect(state.mode).toBe('returning');

    for (let i = 0; i < 120; i++) {
      stepGhostBehavior({
        state,
        nowMs: 3300 + i * 16,
        dt: 0.016,
        elapsed: 1.5 + i * 0.016,
        vw: 1000,
        vh: 800,
        decoyEnabled: true,
        wanderEnabled: true,
        idleTimeoutMs: 1500,
        overlayOpen: false,
        effects,
      });
    }

    expect(state.mode).toBe('home-idle');
    expect(Math.hypot(state.posX - state.anchorX, state.posY - state.anchorY)).toBeLessThan(18);
  });

  it('performs subtle micro-motion at home-idle and transitions directly to wander-zip without spoof lunge', () => {
    const state = createInitialGhostState(200, 300);
    const effects = createNoopEffects();

    stepGhostBehavior({
      state,
      nowMs: 1000,
      dt: 0.016,
      elapsed: 1.0,
      vw: 1000,
      vh: 800,
      decoyEnabled: false,
      wanderEnabled: true,
      idleTimeoutMs: 1500,
      overlayOpen: false,
      effects,
    });

    expect(state.mode).toBe('home-idle');
    expect(state.posX).not.toBe(200);
    expect(Math.abs(state.posZ)).toBeGreaterThan(0);

    state.modeTimer = 0.001;
    stepGhostBehavior({
      state,
      nowMs: 1100,
      dt: 0.02,
      elapsed: 2.0,
      vw: 1000,
      vh: 800,
      decoyEnabled: false,
      wanderEnabled: true,
      idleTimeoutMs: 1500,
      overlayOpen: false,
      effects,
    });

    expect(state.mode).toBe('wander-zip');
  });

  it('spawns greeting bubbles in home-idle and tracks voice hop vertical velocity', () => {
    const state = createInitialGhostState(240, 260);
    const effects = createNoopEffects();
    state.idleBubbleCooldown = 0.005;

    const stepResult = stepGhostBehavior({
      state,
      nowMs: 1000,
      dt: 0.016,
      elapsed: 0.8,
      vw: 1000,
      vh: 800,
      decoyEnabled: false,
      wanderEnabled: false,
      idleTimeoutMs: 1500,
      overlayOpen: false,
      voiceEnergy: 0.85,
      effects,
    });

    expect(effects.onSpawnBubble).toHaveBeenCalledWith('idle');
    expect(Math.abs(stepResult.hopVelY)).toBeGreaterThan(0);
  });

  it('constrains motion inside stripBounds, computes SDF arm springs, and transitions vanish warp cleanly', () => {
    const state = createInitialGhostState(300, 120);
    const effects = createNoopEffects();
    const stripBounds = {
      left: 220,
      right: 380,
      centerX: 300,
      centerY: 120,
      minY: 70,
      maxY: 170,
    };

    state.pointerActive = true;
    state.pointerX = 900;
    state.pointerY = 700;
    state.lastPointerMoveTimeMs = 1000;

    let latestResult = stepGhostBehavior({
      state,
      nowMs: 1050,
      dt: 0.016,
      elapsed: 0.5,
      vw: 1000,
      vh: 800,
      decoyEnabled: true,
      wanderEnabled: true,
      idleTimeoutMs: 1500,
      overlayOpen: false,
      stripBounds,
      voiceEnergy: 0.8,
      studioConfig: { ...DEFAULT_MASCOT_CONFIG, pose: 'cheer' },
      effects,
    });

    for (let i = 0; i < 30; i++) {
      latestResult = stepGhostBehavior({
        state,
        nowMs: 1100 + i * 16,
        dt: 0.016,
        elapsed: 0.6 + i * 0.016,
        vw: 1000,
        vh: 800,
        decoyEnabled: true,
        wanderEnabled: true,
        idleTimeoutMs: 1500,
        overlayOpen: false,
        stripBounds,
        voiceEnergy: 0.8,
        studioConfig: { ...DEFAULT_MASCOT_CONFIG, pose: 'cheer' },
        effects,
      });
    }

    expect(state.posX).toBeGreaterThanOrEqual(stripBounds.left);
    expect(state.posX).toBeLessThanOrEqual(stripBounds.right);
    expect(state.posY).toBeGreaterThanOrEqual(stripBounds.minY);
    expect(state.posY).toBeLessThanOrEqual(stripBounds.maxY);
    expect(latestResult.armReachL).toBeGreaterThan(0.2);
    expect(latestResult.armReachR).toBeGreaterThan(0.2);

    triggerVanishWarp(state, 1000, 800, effects, stripBounds);
    expect(state.vanishPhase).toBe('out');
    expect(effects.onPlayPhase).toHaveBeenCalledWith(false);
  });

  it('excludes legacy sad/surprised emotions, honors waitingSleep, and resolves anime mouth visemes + formants', () => {
    expect(INTERVIEW_EMOTION_POOL as readonly string[]).not.toContain('sad');
    expect(INTERVIEW_EMOTION_POOL as readonly string[]).not.toContain('surprised');
    expect(EXTREME_INTERVIEW_EMOTION_POOL as readonly string[]).toContain('angry');
    expect(EXTREME_INTERVIEW_EMOTION_POOL as readonly string[]).toContain('dark');
    expect(EXTREME_INTERVIEW_EMOTION_POOL as readonly string[]).not.toContain('sad');
    expect(EXTREME_INTERVIEW_EMOTION_POOL as readonly string[]).not.toContain('surprised');

    const spring = new SecondOrderDynamics(2.0, 0.5, 0, 0);
    let maxVal = 0;
    for (let i = 0; i < 120; i++) {
      const val = spring.update(0.016, 100);
      if (val > maxVal) maxVal = val;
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

    const armSpec = buildClothArmSpec({
      side: 1,
      reachRaw: 0.96,
      liftVal: 0.78,
      hipRaw: 0,
      armSpineX: 64,
      armAnchorY: 60.5,
      headCenterY: 40,
      headR: 18,
      gazeYaw: 0,
      clothMidX: 0,
      clothPhase: 0,
    });
    expect(armSpec).not.toBeNull();
    expect(resolveHandPoseTargets({
      pose: 'right-up-left-hip',
      emotion: 'happy',
      elapsed: 0,
    }).hipL).toBe(1);

    let angryCount = 0;
    for (let i = 0; i < 200; i++) {
      if (pickSafeInterviewEmotion('happy', true) === 'angry') angryCount += 1;
    }
    expect(angryCount).toBeGreaterThan(60);
    expect(pickMixedHandPose('cheer')).not.toBe('cheer');

    expect(charToMouthViseme('A')).toBe('A');
    expect(charToMouthViseme('i')).toBe('I');
    expect(charToMouthViseme('u')).toBe('U');
    expect(charToMouthViseme('e')).toBe('E');
    expect(charToMouthViseme('o')).toBe('O');
    expect(charToMouthViseme('b')).toBe('CLOSED');

    const fft = new Uint8Array(128).fill(0);
    fft[11] = 220;
    fft[12] = 240;
    fft[13] = 220;
    const sample = detectVocalFormantFromBins(fft, 44100, 128);
    expect(['I', 'E']).toContain(sample.viseme);
    expect(sample.energy).toBeGreaterThan(0.05);
  });
});
