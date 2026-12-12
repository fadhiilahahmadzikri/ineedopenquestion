import type {
  GhostKinematicState,
  StepBehaviorEffects,
  StripBoundsBox,
} from './ghost-behavior-state';
import {
  advanceGazeStep,
  startSmoothGlide,
} from './ghost-behavior-state';
import { pickWanderTarget } from './motion-helpers';
import { clamp, lerp } from './palette';

export function stepDecoyChase(
  state: GhostKinematicState,
  nowMs: number,
  dt: number,
  elapsed: number,
  vw: number,
  vh: number,
  squashMult: number,
  effects: StepBehaviorEffects,
  stripBounds?: StripBoundsBox | null,
): void {
  if (state.mode !== 'decoy-chase') {
    state.mode = 'decoy-chase';
    state.returningBurstFired = false;
    state.wasFastDecoy = false;
    effects.onClearBubble();
    state.dynSquash.impulse(-0.55);
  }

  const idlePointerMs = nowMs - state.lastPointerMoveTimeMs;
  const idlePointerSec = idlePointerMs / 1000;

  let targetX = state.pointerX + 46;
  let targetY = state.pointerY - 38;
  if (stripBounds) {
    targetX = clamp(targetX, stripBounds.left, stripBounds.right);
    targetY = clamp(targetY, stripBounds.minY, stripBounds.maxY);
  } else {
    const safeX = Math.min(78, vw * 0.12);
    const safeY = Math.min(80, vh * 0.12);
    targetX = clamp(targetX, safeX, Math.max(safeX, vw - safeX));
    targetY = clamp(targetY, safeY, Math.max(safeY, vh - safeY));
  }

  state.goalX = targetX;
  state.goalY = targetY;
  state.goalZ = 0;

  const dxGoal = state.goalX - state.posX;
  const dyGoal = state.goalY - state.posY;
  const distGoal = Math.hypot(dxGoal, dyGoal);
  const curSpeed = Math.hypot(state.velX, state.velY);

  const cursorIsMoving = state.pointerActive && idlePointerSec < 0.22;
  const shouldBeMist = cursorIsMoving || distGoal > 46 || curSpeed > 155;
  let targetVanish = 0;

  if (shouldBeMist) {
    targetVanish = distGoal > 95 || cursorIsMoving ? 1.0 : 0.78;
    if (distGoal > 6) {
      state.vanishDirX = lerp(state.vanishDirX, dxGoal / distGoal, Math.min(1, dt * 12));
      state.vanishDirY = lerp(state.vanishDirY, dyGoal / distGoal, Math.min(1, dt * 12));
    }
    if (!state.decoyWasVanished && state.vanishAmount > 0.3) {
      state.decoyWasVanished = true;
      if (elapsed - state.lastPointerZipSfxSec > 0.5) {
        state.lastPointerZipSfxSec = elapsed;
        effects.onPlayPhase?.(false);
      }
      effects.onSpawnSmoke(
        state.posX,
        state.posY,
        dxGoal,
        dyGoal,
        Math.pow(1.9, state.posZ),
        'vanish-out',
      );
    }
    state.decoyTrailCooldown -= dt;
    if (state.decoyTrailCooldown <= 0) {
      state.decoyTrailCooldown = 0.032;
      effects.onSpawnSmoke(
        state.posX,
        state.posY,
        dxGoal,
        dyGoal,
        Math.pow(1.9, state.posZ) * 0.96,
        'trail',
      );
    }
  } else if (state.decoyWasVanished && state.vanishAmount < 0.55) {
    state.decoyWasVanished = false;
    state.dynSquash.impulse(0.75 * squashMult);
    if (elapsed - state.lastPointerZipSfxSec > 0.35) {
      state.lastPointerZipSfxSec = elapsed;
      effects.onPlayPhase?.(true);
    }
    effects.onSpawnSmoke(
      state.posX,
      state.posY,
      state.vanishDirX,
      state.vanishDirY,
      Math.pow(1.9, state.posZ),
      'reappear',
    );
  }

  const vanishRate = targetVanish > state.vanishAmount ? 9.0 : 3.6;
  state.vanishAmount = lerp(state.vanishAmount, targetVanish, Math.min(1, dt * vanishRate));

  if (state.pointerActive && idlePointerSec < 1.35) {
    state.targetGazeYaw = clamp((state.pointerX - state.posX) / 130, -1, 1);
    state.targetGazePitch = clamp((state.pointerY - state.posY) / 140, -0.65, 0.65);
  } else {
    advanceGazeStep(state, dt);
  }
}

export function stepReturningHome(
  state: GhostKinematicState,
  stripBounds: StripBoundsBox | null | undefined,
  effects: StepBehaviorEffects,
): void {
  state.goalX = state.anchorX;
  state.goalY = state.anchorY;
  state.goalZ = 0;
  const distHome = Math.hypot(state.anchorX - state.posX, state.anchorY - state.posY);

  if (!state.returningBurstFired && distHome > (stripBounds ? 48 : 80)) {
    state.returningBurstFired = true;
    effects.onSpawnSmoke(
      state.posX,
      state.posY,
      state.anchorX - state.posX,
      state.anchorY - state.posY,
      0.9,
      'trail',
    );
  }

  if (distHome < 16) {
    state.mode = 'home-idle';
    state.modeTimer = 2.6 + Math.random() * 2.4;
    state.idleBubbleCooldown = 2.0 + Math.random() * 2.2;
    state.decoyWasVanished = false;
    state.targetGazeYaw = 0;
    state.targetGazePitch = 0;
    state.dynSquash.impulse(0.65);
    effects.onPlayBounce(1.0);
  }
}

export function stepHomeIdle(
  state: GhostKinematicState,
  dt: number,
  elapsed: number,
  vw: number,
  vh: number,
  allowWander: boolean,
  lockAnchor: boolean,
  effects: StepBehaviorEffects,
  stripBounds: StripBoundsBox | null | undefined,
  voiceEnergy: number,
): void {
  advanceGazeStep(state, dt);

  if (voiceEnergy > 0.08) {
    state.targetGazeYaw = 0;
    state.targetGazePitch = -0.04;
  }

  const swayAmpX = lockAnchor ? 0 : stripBounds ? 6.5 : Math.min(18, vw * 0.015);
  const swayAmpY = lockAnchor ? 0 : stripBounds ? 2.5 : 4.5;
  state.goalX = state.anchorX + Math.sin(elapsed * 0.72) * swayAmpX;
  state.goalY = state.anchorY + Math.cos(elapsed * 1.1) * swayAmpY;
  state.goalZ = lockAnchor ? 0 : Math.sin(elapsed * 0.55) * (stripBounds ? 0.03 : 0.06);

  if (!lockAnchor) {
    state.idleBubbleCooldown -= dt;
    if (state.idleBubbleCooldown <= 0) {
      effects.onSpawnBubble('idle');
      state.idleBubbleCooldown = 7.5 + Math.random() * 5.0;
    }
  }

  if (state.modeTimer <= 0) {
    if (allowWander) {
      const next = pickWanderTarget(vw, vh, stripBounds);
      state.pendingX = next.x;
      state.pendingY = next.y;
      state.pendingZ = stripBounds ? 0 : (Math.random() - 0.5) * 0.45;
      startSmoothGlide(
        state,
        next.x,
        next.y,
        state.pendingZ,
        elapsed,
        vw,
        vh,
        effects,
        stripBounds ? 2.2 : 1.7,
      );
    } else {
      state.modeTimer = 3.2 + Math.random() * 2.4;
    }
  }
}

export function stepWander(
  state: GhostKinematicState,
  dt: number,
  elapsed: number,
  vw: number,
  _vh: number,
  effects: StepBehaviorEffects,
  stripBounds?: StripBoundsBox | null,
): { isDashMotion: boolean } {
  const driftBias = Math.min(vw, 360) * 0.08;
  const hoverAmp = stripBounds ? 7.5 : 13;

  if (state.mode === 'wander-zip') {
    const dist = Math.hypot(state.goalX - state.posX, state.goalY - state.posY);

    if (state.vanishPhase === 'none') {
      if (Math.random() < dt * 4.5 && dist > 60) {
        effects.onSpawnSmoke(
          state.posX,
          state.posY,
          state.goalX - state.posX,
          state.goalY - state.posY,
          Math.pow(1.9, state.posZ) * 0.78,
          'trail',
        );
      }

      if (dist < 28 || state.modeTimer <= 0) {
        state.mode = 'wander-hover';
        state.modeTimer = 2.6 + Math.random() * 2.2;
        state.gazeStepIdx = 0;
        state.gazeHoldTimer = 1.6;
        state.targetGazeYaw = 0;
        state.targetGazePitch = 0;
        state.dynSquash.impulse(-0.62);
        effects.onPlayBounce(1.0);
        if (Math.random() < 0.72) {
          effects.onSpawnBubble('idle');
        }
      }
    }
    return { isDashMotion: false };
  }

  if (state.mode === 'wander-hover') {
    advanceGazeStep(state, dt);
    const orbitX = Math.sin(elapsed * 0.95) * (stripBounds ? 10 : driftBias);
    const orbitY = Math.cos(elapsed * 1.15) * hoverAmp;
    state.goalX = state.pendingX + orbitX;
    state.goalY = state.pendingY + orbitY;
    if (stripBounds) {
      state.goalX = clamp(state.goalX, stripBounds.left, stripBounds.right);
      state.goalY = clamp(state.goalY, stripBounds.minY, stripBounds.maxY);
    }
    state.goalZ = state.pendingZ + Math.sin(elapsed * 0.7) * (stripBounds ? 0.04 : 0.06);

    if (state.modeTimer <= 0) {
      state.goalX = state.anchorX;
      state.goalY = state.anchorY;
      state.goalZ = 0;
      state.mode = 'returning';
      state.returningBurstFired = false;
      effects.onSpawnSmoke(
        state.posX,
        state.posY,
        state.anchorX - state.posX,
        state.anchorY - state.posY,
        0.95,
        'trail',
      );
    }
    return { isDashMotion: false };
  }

  return { isDashMotion: false };
}
