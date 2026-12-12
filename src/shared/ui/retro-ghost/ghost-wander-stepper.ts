import type {
  GhostKinematicState,
  StepBehaviorEffects,
  StripBoundsBox,
} from './ghost-behavior-state';
import {
  advanceGazeStep,
  startSmoothGlide,
  triggerSpoofSequence,
} from './ghost-behavior-state';
import { pickWanderTarget } from './motion-helpers';
import { clamp, lerp } from './palette';

export function stepDecoyChase(
  state: GhostKinematicState,
  dt: number,
  elapsed: number,
  vw: number,
  vh: number,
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

  const pointerDx = state.pointerX - state.posX;
  const pointerDy = state.pointerY - state.posY;
  const distToPointer = Math.hypot(pointerDx, pointerDy);
  const dodgeAngle = Math.atan2(pointerDy, pointerDx) + Math.PI * 0.72;
  const evadeRadius = stripBounds
    ? Math.min(72, Math.max(40, (stripBounds.right - stripBounds.left) * 0.2))
    : state.pointerIsTouch
      ? 68
      : Math.min(130, vw * 0.16);

  const safeMarginX = stripBounds ? 0 : Math.min(82, vw * 0.14);
  const safeMarginY = stripBounds ? 0 : Math.min(82, vh * 0.14);
  let targetX = state.pointerX + Math.cos(dodgeAngle) * evadeRadius;
  let targetY = state.pointerY + Math.sin(dodgeAngle) * evadeRadius - 14;

  if (stripBounds) {
    targetX = clamp(targetX, stripBounds.left, stripBounds.right);
    targetY = clamp(targetY, stripBounds.minY, stripBounds.maxY);
  } else {
    targetX = clamp(targetX, safeMarginX, Math.max(safeMarginX, vw - safeMarginX));
    targetY = clamp(targetY, safeMarginY, Math.max(safeMarginY, vh - safeMarginY));
  }

  state.goalX = lerp(state.goalX, targetX, 1 - Math.exp(-dt * 7.5));
  state.goalY = lerp(state.goalY, targetY, 1 - Math.exp(-dt * 7.5));
  state.goalZ = stripBounds
    ? clamp(0.06 + (1 - Math.min(1, distToPointer / 220)) * 0.08, -0.06, 0.14)
    : clamp(0.18 + (1 - Math.min(1, distToPointer / 280)) * 0.22, -0.1, 0.42);
  state.targetGazeYaw = clamp((pointerDx / Math.max(vw * 0.35, 160)) * 0.92, -0.95, 0.95);
  state.targetGazePitch = clamp((pointerDy / Math.max(vh * 0.35, 160)) * 0.42, -0.35, 0.35);

  const curSpeed = Math.hypot(state.velX, state.velY);
  if (curSpeed > 220 && Math.random() < dt * 7) {
    effects.onSpawnSmoke(
      state.posX,
      state.posY,
      state.velX,
      state.velY,
      Math.pow(1.9, state.posZ) * 0.82,
      'trail',
    );
  }
  if (curSpeed > 440 && !state.wasFastDecoy) {
    state.wasFastDecoy = true;
    state.dynSquash.impulse(-0.62);
    effects.onSpawnSmoke(
      state.posX,
      state.posY,
      state.velX,
      state.velY,
      Math.pow(1.9, state.posZ) * 0.85,
      'trail',
    );
    if (elapsed - state.lastPointerZipSfxSec > 0.6) {
      effects.onPlayZip();
      state.lastPointerZipSfxSec = elapsed;
    }
  } else if (curSpeed < 190) {
    state.wasFastDecoy = false;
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
      if (Math.random() < 0.2 && !stripBounds) {
        triggerSpoofSequence(state, vw, vh, effects, stripBounds);
      } else {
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
      }
    } else {
      state.modeTimer = 3.2 + Math.random() * 2.4;
    }
  }
}

export function stepWanderAndSpoof(
  state: GhostKinematicState,
  dt: number,
  elapsed: number,
  vw: number,
  vh: number,
  effects: StepBehaviorEffects,
  stripBounds?: StripBoundsBox | null,
): { isSpoofClose: boolean; isDashMotion: boolean } {
  const driftBias = Math.min(vw, 360) * 0.08;
  const maxSpoofZ = stripBounds ? 0.14 : 0.72;
  const returnZ = stripBounds ? 0 : 0.04;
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
    return { isSpoofClose: false, isDashMotion: false };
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
      if (Math.random() < 0.16 && !stripBounds) {
        triggerSpoofSequence(state, vw, vh, effects, stripBounds);
      } else {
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
    }
    return { isSpoofClose: false, isDashMotion: false };
  }

  if (state.mode === 'spoof-prep') {
    state.goalX = lerp(state.goalX, state.anchorX, dt * 2.5);
    state.goalY = lerp(state.goalY, state.anchorY + 12, dt * 2.5);
    state.targetGazeYaw = 0;
    state.targetGazePitch = 0;
    if (state.modeTimer <= 0) {
      state.goalX = state.targetX;
      state.goalY = state.targetY;
      state.goalZ = maxSpoofZ;
      state.mode = 'spoof-close';
      state.modeTimer = 0.6;
      state.dynSquash.impulse(-0.9);
      effects.onPlaySpoofLunge();
      effects.onSpawnSmoke(state.posX, state.posY, 0, -1, 0.9, 'spoof');
    }
    return { isSpoofClose: false, isDashMotion: false };
  }

  if (state.mode === 'spoof-close') {
    if (state.posZ > maxSpoofZ * 0.45 || state.modeTimer <= 0) {
      state.mode = 'spoof-hold';
      state.modeTimer = 1.65;
      state.dynSquash.impulse(0.9);
      effects.onPlayBounce(1.3);
      effects.onSpawnBubble('spoof');
      effects.onSpawnSmoke(state.posX, state.posY + 18, 0, 1, 1.35, 'spoof');
    }
    return { isSpoofClose: true, isDashMotion: true };
  }

  if (state.mode === 'spoof-hold') {
    state.targetGazeYaw = Math.sin(elapsed * 2.4) * 0.14;
    state.goalY = state.targetY + Math.sin(elapsed * 3.8) * (stripBounds ? 3 : 5.5);
    if (state.modeTimer <= 0) {
      if (stripBounds) {
        state.goalX = state.anchorX;
        state.goalY = state.anchorY;
        state.goalZ = 0;
        state.mode = 'returning';
        state.returningBurstFired = false;
      } else {
        const next = pickWanderTarget(vw, vh, stripBounds);
        state.goalX = next.x;
        state.goalY = next.y;
        state.goalZ = returnZ;
        state.mode = 'returning';
        state.returningBurstFired = false;
        effects.onSpawnSmoke(
          state.posX,
          state.posY,
          next.x - state.posX,
          next.y - state.posY,
          1.15,
          'trail',
        );
      }
    }
    return { isSpoofClose: true, isDashMotion: false };
  }

  return { isSpoofClose: false, isDashMotion: false };
}
