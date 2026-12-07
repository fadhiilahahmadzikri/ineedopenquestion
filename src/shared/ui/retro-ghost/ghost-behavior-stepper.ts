import {
  advanceGazeStep,
  createInitialGhostState,
  triggerSpoofSequence,
  type GhostBehaviorMode,
  type GhostKinematicState,
  type StepBehaviorEffects,
  type StepBehaviorResult,
} from './ghost-behavior-state';
import { stepWanderAndSpoof } from './ghost-wander-stepper';
import { pickWanderTarget } from './motion-helpers';
import { clamp, lerp, smoothstep } from './palette';

export {
  createInitialGhostState,
  triggerSpoofSequence,
  type GhostBehaviorMode,
  type GhostKinematicState,
  type StepBehaviorEffects,
  type StepBehaviorResult,
};

function stepDecoyChase(
  state: GhostKinematicState,
  dt: number,
  elapsed: number,
  vw: number,
  vh: number,
  effects: StepBehaviorEffects,
): void {
  state.mode = 'decoy-chase';
  state.posZ = lerp(state.posZ, 0, Math.min(1, dt * 6));
  state.velZ = 0;

  const offsetX = state.pointerIsTouch ? 34 : 42;
  const offsetY = state.pointerIsTouch ? -44 : -36;
  const desiredX = clamp(state.pointerX + offsetX, 64, Math.max(64, vw - 64));
  const desiredY = clamp(state.pointerY + offsetY, 72, Math.max(72, vh - 108));

  const dx = desiredX - state.posX;
  const dy = desiredY - state.posY;
  const distToGoal = Math.hypot(dx, dy);

  const reflexiveBoost = distToGoal > 95 ? 2.15 : 1.2;
  const stiffness = 24 * reflexiveBoost;
  const damping = 7.4;
  state.velX += (dx * stiffness - state.velX * damping) * dt;
  state.velY += (dy * stiffness - state.velY * damping) * dt;
  state.posX += state.velX * dt;
  state.posY += state.velY * dt;

  const chaseSpeed = Math.hypot(state.velX, state.velY);

  // Trigger dash smoke on either long pointer jumps OR brisk cursor/thumb sweeps.
  if ((distToGoal > 95 || chaseSpeed > 320) && elapsed - state.lastPointerZipSfxSec > 0.34) {
    state.lastPointerZipSfxSec = elapsed;
    effects.onPlayZip();
    effects.onSpawnSmoke(state.posX, state.posY, dx || state.velX, dy || state.velY, 1.0, 'dash');
  }

  if (chaseSpeed > 180) {
    state.wasFastDecoy = true;
  } else if (state.wasFastDecoy && chaseSpeed < 85) {
    state.wasFastDecoy = false;
    effects.onSpawnSmoke(state.posX, state.posY + 14, -state.velX || 0, -state.velY || 1, 0.9, 'brake');
  }

  const lookDx = state.pointerX - state.posX;
  const lookDy = state.pointerY - state.posY;
  const nextYaw = clamp(lookDx / 120, -1, 1);
  if (nextYaw > 0.45 && state.targetGazeYaw <= 0.35 && state.rightBounceProgress >= 0.95) {
    state.rightBounceProgress = 0.0;
  }
  state.targetGazeYaw = nextYaw;
  state.targetGazePitch = clamp(lookDy / 140, -0.7, 0.7);
}

function stepReturningHome(
  state: GhostKinematicState,
  dt: number,
  effects: StepBehaviorEffects,
): void {
  const dx = state.anchorX - state.posX;
  const dy = state.anchorY - state.posY;
  const dz = -state.posZ;
  const dist = Math.hypot(dx, dy);

  if (dist > 110 && !state.returningBurstFired) {
    state.returningBurstFired = true;
    effects.onPlayZip();
    effects.onSpawnSmoke(
      state.posX,
      state.posY,
      dx,
      dy,
      Math.pow(2.05, clamp(state.posZ, -1, 1.15)),
      'dash',
    );
  }

  state.velX += (dx * 15 - state.velX * 6.4) * dt;
  state.velY += (dy * 15 - state.velY * 6.4) * dt;
  state.velZ += (dz * 10 - state.velZ * 5.6) * dt;

  state.posX += state.velX * dt;
  state.posY += state.velY * dt;
  state.posZ += state.velZ * dt;

  state.targetGazeYaw = clamp(dx / 150, -0.8, 0.8);
  state.targetGazePitch = clamp(dy / 180, -0.4, 0.4);

  if (dist < 10 && Math.abs(state.posZ) < 0.06) {
    if (state.returningBurstFired) {
      effects.onSpawnSmoke(
        state.posX,
        state.posY + 14,
        -state.velX || 0,
        -state.velY || 1,
        0.9,
        'brake',
      );
    }
    state.returningBurstFired = false;
    state.wasFastDecoy = false;
    state.mode = 'home-idle';
    state.modeTimer = 1.6 + Math.random() * 1.4;
    if (state.bubbleTimer <= 0) {
      state.idleBubbleCooldown = Math.min(state.idleBubbleCooldown, 1.2);
    }
  }
}

function stepHomeIdle(
  state: GhostKinematicState,
  dt: number,
  elapsed: number,
  vw: number,
  vh: number,
  allowWander: boolean,
  effects: StepBehaviorEffects,
): void {
  const driftX = Math.sin(elapsed * 0.68) * 11;
  const driftY = Math.sin(elapsed * 1.18) * 8;
  const driftZ = Math.sin(elapsed * 0.65) * 0.22;

  const dx = state.anchorX + driftX - state.posX;
  const dy = state.anchorY + driftY - state.posY;
  const dz = driftZ - state.posZ;

  state.velX += (dx * 10 - state.velX * 5.8) * dt;
  state.velY += (dy * 10 - state.velY * 5.8) * dt;
  state.velZ += (dz * 8 - state.velZ * 5.0) * dt;

  state.posX += state.velX * dt;
  state.posY += state.velY * dt;
  state.posZ += state.velZ * dt;

  advanceGazeStep(state, dt, false, effects.onPlayBounce);

  if (state.bubbleTimer <= 0) {
    state.idleBubbleCooldown -= dt;
    if (state.idleBubbleCooldown <= 0) {
      effects.onSpawnBubble('idle');
      state.idleBubbleCooldown = 4.6 + Math.random() * 2.5;
    }
  }

  if (!allowWander) return;
  state.modeTimer -= dt;
  if (state.modeTimer > 0) return;

  const roll = Math.random();
  if (roll < 0.24) {
    triggerSpoofSequence(state, vw, vh, effects.onClearBubble);
  } else {
    const nextPt = pickWanderTarget(vw, vh);
    state.targetX = nextPt.x;
    state.targetY = nextPt.y;
    state.targetZ = nextPt.z;
    if (roll < 0.68) {
      // Keep active greeting bubble intact if still typing/reading, only leap cleanly.
      state.mode = 'dash-prep';
      state.modeTimer = 0.14;
    } else {
      state.mode = 'glide';
      state.modeTimer = 2.0 + Math.random() * 1.0;
    }
  }
}

/**
 * Advances one frame of the unified decoy / idle-return / subtle-hover / wander
 * kinematic state machine without gating out motion animations.
 */
export function stepGhostBehavior(params: {
  state: GhostKinematicState;
  nowMs: number;
  dt: number;
  elapsed: number;
  vw: number;
  vh: number;
  decoyEnabled: boolean;
  wanderEnabled: boolean;
  idleTimeoutMs: number;
  overlayOpen: boolean;
  effects: StepBehaviorEffects;
}): StepBehaviorResult {
  const {
    state,
    nowMs,
    dt,
    elapsed,
    vw,
    vh,
    decoyEnabled,
    wanderEnabled,
    idleTimeoutMs,
    overlayOpen,
    effects,
  } = params;

  const idleElapsedMs = nowMs - state.lastPointerMoveTimeMs;
  const decoyEngaged =
    !overlayOpen &&
    decoyEnabled &&
    state.pointerActive &&
    (state.pointerTouchDown || idleElapsedMs < idleTimeoutMs);

  if (!decoyEngaged && state.mode === 'decoy-chase') {
    state.pointerActive = false;
    state.pointerTouchDown = false;
    state.returningBurstFired = false;
    state.mode = 'returning';
  }

  let isSpoofClose = false;
  let isDashMotion = false;

  if (decoyEngaged) {
    stepDecoyChase(state, dt, elapsed, vw, vh, effects);
  } else if (state.mode === 'returning') {
    stepReturningHome(state, dt, effects);
  } else if (state.mode === 'home-idle') {
    const allowWander = wanderEnabled && !overlayOpen;
    stepHomeIdle(state, dt, elapsed, vw, vh, allowWander, effects);
  } else {
    const res = stepWanderAndSpoof(state, dt, elapsed, effects);
    isSpoofClose = res.isSpoofClose;
    isDashMotion = res.isDashMotion;
  }

  const gazeLerp = Math.min(1, dt * 8.5);
  state.currentGazeYaw = lerp(state.currentGazeYaw, state.targetGazeYaw, gazeLerp);
  state.currentGazePitch = lerp(state.currentGazePitch, state.targetGazePitch, gazeLerp);

  let rightHopPx = 0;
  let rightTiltDeg = 0;
  let rightStretch = 0;
  if (state.rightBounceProgress < 1.0) {
    state.rightBounceProgress = Math.min(1.0, state.rightBounceProgress + dt * 1.65);
    const p = state.rightBounceProgress;
    const env = Math.sin(p * Math.PI);
    const damped = Math.sin(p * Math.PI * 2.0) * Math.exp(-p * 2.2);
    rightHopPx = -(env * 14 + damped * 4.5);
    rightTiltDeg = env * 6.5;
    rightStretch = Math.sin(p * Math.PI * 2.0) * Math.exp(-p * 2.6) * 0.07;
  }

  const hopVelY = (rightHopPx - state.prevHopPx) / Math.max(dt, 0.001);
  state.prevHopPx = rightHopPx;

  let blinkScaleY = 1.0;
  if (state.blinkPhase >= 0) {
    state.blinkPhase += dt * 5.6;
    if (state.blinkPhase >= 1.0) {
      if (state.pendingDoubleBlink) {
        state.pendingDoubleBlink = false;
        state.blinkPhase = 0.0;
      } else {
        state.blinkPhase = -1;
        state.blinkCooldown = 2.2 + Math.random() * 2.8;
      }
    } else {
      const bp = state.blinkPhase;
      const closeAmt = bp < 0.42 ? smoothstep(0, 0.42, bp) : 1.0 - smoothstep(0.42, 1.0, bp);
      blinkScaleY = 1.0 - closeAmt * 0.92;
    }
  } else {
    state.blinkCooldown -= dt;
    if (state.blinkCooldown <= 0 && !isSpoofClose) {
      state.blinkPhase = 0.0;
      state.pendingDoubleBlink = Math.random() < 0.24;
    }
  }

  const velSmooth = Math.min(1, dt * 7.5);
  state.smoothVelX = lerp(state.smoothVelX, state.velX, velSmooth);
  state.smoothVelY = lerp(state.smoothVelY, state.velY + hopVelY, velSmooth);

  return {
    isSpoofClose,
    isDashMotion,
    rightHopPx,
    hopVelY,
    rightTiltDeg,
    rightStretch,
    blinkScaleY,
  };
}
