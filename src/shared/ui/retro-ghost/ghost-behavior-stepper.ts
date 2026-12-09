import {
  advanceGazeStep,
  createInitialGhostState,
  pickSafeInterviewEmotion,
  startSmoothGlide,
  triggerSpoofSequence,
  type GhostBehaviorMode,
  type GhostKinematicState,
  type StepBehaviorEffects,
  type StepBehaviorResult,
} from './ghost-behavior-state';
import { stepWanderAndSpoof } from './ghost-wander-stepper';
import { pickWanderTarget, type GhostStripBounds } from './motion-helpers';
import { clamp, lerp, smoothstep } from './palette';
import type { GhostEmotion, GhostEmotionMode, GhostEyeStyle } from './viseme';

export {
  createInitialGhostState,
  startSmoothGlide,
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
  stripBounds?: GhostStripBounds | null,
): void {
  state.mode = 'decoy-chase';
  state.dynX.setParams(2.35, 0.7, 0.0);
  state.dynY.setParams(2.35, 0.7, 0.0);
  state.dynZ.setParams(2.0, 0.74, 0.0);

  const offsetX = state.pointerIsTouch ? 34 : 44;
  const offsetY = state.pointerIsTouch ? -44 : -36;
  const rawX = state.pointerX + offsetX;
  const rawY = state.pointerY + offsetY;
  state.goalX = stripBounds
    ? clamp(rawX, stripBounds.left, stripBounds.right)
    : clamp(rawX, 72, Math.max(72, vw - 72));
  state.goalY = stripBounds
    ? clamp(lerp(stripBounds.centerY, rawY, 0.14), stripBounds.minY, stripBounds.maxY)
    : clamp(rawY, 76, Math.max(76, vh - 120));
  state.goalZ = 0.0;

  const dx = state.goalX - state.dynX.y;
  const dy = state.goalY - state.dynY.y;
  const distToGoal = Math.hypot(dx, dy);
  const chaseSpeed = Math.hypot(state.dynX.yd, state.dynY.yd);

  if ((distToGoal > 210 || chaseSpeed > 340) && elapsed - state.lastPointerZipSfxSec > 0.55) {
    state.lastPointerZipSfxSec = elapsed;
    effects.onPlayZip();
    effects.onSpawnSmoke(state.posX, state.posY, dx || state.velX, dy || state.velY, 1.0, 'dash');
  }

  if (chaseSpeed > 180) {
    state.wasFastDecoy = true;
  } else if (state.wasFastDecoy && chaseSpeed < 75) {
    state.wasFastDecoy = false;
    state.dynSquash.impulse(-0.55);
    effects.onSpawnSmoke(state.posX, state.posY + 14, -state.velX || 0, -state.velY || 1, 0.9, 'brake');
  }

  const lookDx = state.pointerX - state.posX;
  const lookDy = state.pointerY - state.posY;
  const nextYaw = clamp(lookDx / 120, -1, 1);
  if (Math.abs(nextYaw) > 0.45 && state.rightBounceProgress >= 0.95) {
    state.bounceDirection = nextYaw < 0 ? -1 : 1;
    state.rightBounceProgress = 0.0;
    state.dynSquash.impulse(0.45);
  }
  state.targetGazeYaw = nextYaw;
  state.targetGazePitch = clamp(lookDy / 140, -0.7, 0.7);
  void dt;
}

function stepReturningHome(
  state: GhostKinematicState,
  stripBounds: GhostStripBounds | null,
  effects: StepBehaviorEffects,
): void {
  state.dynX.setParams(1.85, 0.66, 0.0);
  state.dynY.setParams(1.85, 0.66, 0.0);
  state.dynZ.setParams(1.85, 0.66, 0.0);

  state.goalX = state.anchorX;
  state.goalY = stripBounds ? stripBounds.centerY : state.anchorY;
  state.goalZ = 0.0;

  const dx = state.goalX - state.dynX.y;
  const dy = state.goalY - state.dynY.y;
  const dist = Math.hypot(dx, dy);

  if (dist > 130 && !state.returningBurstFired) {
    state.returningBurstFired = true;
    effects.onPlayZip();
    effects.onSpawnSmoke(
      state.posX,
      state.posY,
      dx,
      dy,
      Math.pow(1.98, clamp(state.posZ, -1, 1.1)),
      'dash',
    );
  }

  state.targetGazeYaw = clamp(dx / 150, -0.8, 0.8);
  state.targetGazePitch = clamp(dy / 180, -0.4, 0.4);

  if (dist < 14 && Math.hypot(state.dynX.yd, state.dynY.yd) < 55 && Math.abs(state.dynZ.y) < 0.08) {
    if (state.returningBurstFired) {
      state.dynSquash.impulse(-0.55);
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
    state.modeTimer = 1.8 + Math.random() * 1.4;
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
  lockAnchor: boolean,
  effects: StepBehaviorEffects,
  stripBounds?: GhostStripBounds | null,
  voiceEnergy = 0,
): void {
  state.dynX.setParams(1.65, 0.72, 0.0);
  state.dynY.setParams(1.65, 0.72, 0.0);
  state.dynZ.setParams(1.6, 0.72, 0.0);

  // When question bubble subtitle is locked above head, suppress horizontal drift so pointer never wobbles.
  const driftX = lockAnchor
    ? 0
    : Math.sin(elapsed * 0.62) * (stripBounds ? 13 + voiceEnergy * 2.5 : 10 + voiceEnergy * 2.5);
  const driftY = lockAnchor
    ? Math.sin(elapsed * 0.9) * 1.8
    : Math.sin(elapsed * 1.02) * (stripBounds ? 2.6 + voiceEnergy * 1.2 : 6.5 + voiceEnergy * 2.0);
  const driftZ = lockAnchor
    ? 0
    : stripBounds
      ? Math.sin(elapsed * 0.65) * 0.08
      : Math.sin(elapsed * 0.65) * 0.2;

  state.goalX = state.anchorX + driftX;
  state.goalY = (stripBounds ? stripBounds.centerY : state.anchorY) + driftY;
  state.goalZ = driftZ;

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
  if (!stripBounds && roll < 0.24) {
    triggerSpoofSequence(state, vw, vh, effects.onClearBubble);
  } else {
    const nextPt = pickWanderTarget(vw, vh, stripBounds);
    startSmoothGlide(state, nextPt.x, nextPt.y, nextPt.z, vw, vh, roll < 0.55, stripBounds);
  }
}

/**
 * Advances one frame of the SecondOrderDynamics cartoon physics, cloth simulation,
 * anticipation/overshoot state machine, and safe facial expression variants.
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
  stripBounds?: GhostStripBounds | null;
  voiceEnergy?: number;
  emotionMode?: GhostEmotionMode;
  waitingSleep?: boolean;
  isTalkingOrTyping?: boolean;
  allowLegacyAndMouthlessVariations?: boolean;
  lockAnchor?: boolean;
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
    stripBounds = null,
    voiceEnergy = 0,
    emotionMode = 'auto',
    waitingSleep = false,
    isTalkingOrTyping = false,
    allowLegacyAndMouthlessVariations = true,
    lockAnchor = false,
    effects,
  } = params;

  // Cycle safe auto emotions and calm legacy / no-blink / mouthless idle variations.
  state.autoEmotionTimer -= dt;
  if (state.autoEmotionTimer <= 0) {
    state.autoEmotion = pickSafeInterviewEmotion(state.autoEmotion);
    state.autoEmotionTimer = 5.4 + Math.random() * 4.2;
  }

  state.styleVariationTimer -= dt;
  if (state.styleVariationTimer <= 0) {
    if (allowLegacyAndMouthlessVariations) {
      const pick = Math.random();
      state.idleEyeStyle = pick < 0.34 ? 'legacy' : 'expressive';
      state.idleAllowBlink = Math.random() > 0.28;
      state.idleShowMouth = state.idleEyeStyle === 'legacy' ? false : Math.random() > 0.35;
    } else {
      state.idleEyeStyle = 'expressive';
      state.idleAllowBlink = true;
      state.idleShowMouth = true;
    }
    state.styleVariationTimer = 4.0 + Math.random() * 4.0;
  }

  const idleElapsedMs = nowMs - state.lastPointerMoveTimeMs;
  const decoyEngaged =
    !overlayOpen &&
    !lockAnchor &&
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
    stepDecoyChase(state, dt, elapsed, vw, vh, effects, stripBounds);
  } else if (state.mode === 'returning') {
    stepReturningHome(state, stripBounds, effects);
  } else if (state.mode === 'home-idle') {
    const allowWander = wanderEnabled && !overlayOpen && !lockAnchor;
    stepHomeIdle(
      state,
      dt,
      elapsed,
      vw,
      vh,
      allowWander,
      lockAnchor,
      effects,
      stripBounds,
      voiceEnergy,
    );
  } else {
    const res = stepWanderAndSpoof(state, dt, elapsed, vw, vh, effects, stripBounds);
    isSpoofClose = res.isSpoofClose;
    isDashMotion = res.isDashMotion;
  }

  // Integrate SecondOrderDynamics springs seamlessly without dead stops.
  let posX = state.dynX.update(dt, state.goalX);
  let posY = state.dynY.update(dt, state.goalY);
  let posZ = state.dynZ.update(dt, state.goalZ);

  if (stripBounds) {
    posX = clamp(posX, stripBounds.left, stripBounds.right);
    posY = clamp(posY, stripBounds.minY, stripBounds.maxY);
    posZ = clamp(posZ, -0.18, 0.18);
  }

  state.posX = posX;
  state.posY = posY;
  state.posZ = posZ;
  state.velX = state.dynX.yd;
  state.velY = state.dynY.yd;
  state.velZ = state.dynZ.yd;

  const velFilter = 1 - Math.exp(-dt * 9.5);
  state.smoothVelX = lerp(state.smoothVelX, state.velX, velFilter);
  state.smoothVelY = lerp(state.smoothVelY, state.velY, velFilter);
  state.smoothVelZ = lerp(state.smoothVelZ, state.velZ, velFilter);

  const speed = Math.hypot(state.smoothVelX, state.smoothVelY);
  const speedZ = Math.abs(state.smoothVelZ);

  const targetSquash = clamp(
    (Math.abs(state.smoothVelY) - Math.abs(state.smoothVelX) * 0.42) * 0.00024 +
      state.smoothVelZ * 0.04,
    -0.13,
    0.13,
  );
  const jellySquash = clamp(state.dynSquash.update(dt, targetSquash), -0.17, 0.17);

  const targetBend = clamp(state.smoothVelX * 0.0012, -0.85, 0.85);
  const spineBend = clamp(state.dynBend.update(dt, targetBend), -1.0, 1.0);

  // Full 2-tier cloth simulation (free of jagged phase jumps).
  const gentleWind = Math.sin(elapsed * 1.7) * 2.2 + Math.cos(elapsed * 2.9) * 0.9;
  const targetClothMidX = clamp(-state.smoothVelX * 0.02 + gentleWind * 0.55, -13, 13);
  const targetClothTailX = clamp(-state.smoothVelX * 0.04 + gentleWind * 1.15, -22, 22);
  const targetClothTailY = clamp(-state.smoothVelY * 0.018 - state.smoothVelZ * 4.5, -7, 9);

  const clothMidX = state.dynClothMidX.update(dt, targetClothMidX);
  const clothTailX = state.dynClothTailX.update(dt, targetClothTailX);
  const clothTailY = state.dynClothTailY.update(dt, targetClothTailY);

  const targetClothEnergy = clamp(speed / 560 + speedZ * 0.35 + voiceEnergy * 0.25, 0, 1.15);
  state.clothEnergy = lerp(state.clothEnergy, targetClothEnergy, 1 - Math.exp(-dt * 5.0));
  state.clothPhase += dt * (2.6 + state.clothEnergy * 2.1);
  state.clothFlutterPhase += dt * (4.1 + state.clothEnergy * 2.6);

  const gazeLerp = Math.min(1, dt * 9.5);
  state.currentGazeYaw = lerp(state.currentGazeYaw, state.targetGazeYaw, gazeLerp);
  state.currentGazePitch = lerp(state.currentGazePitch, state.targetGazePitch, gazeLerp);

  let rightHopPx = 0;
  let rightTiltDeg = Math.sin(elapsed * 1.15) * 1.6;
  let rightStretch = Math.sin(elapsed * 1.65) * 0.02;

  if (state.rightBounceProgress < 1.0) {
    state.rightBounceProgress = Math.min(1.0, state.rightBounceProgress + dt * 1.45);
    const p = state.rightBounceProgress;
    const arch = Math.sin(p * Math.PI);
    const elastic = Math.sin(p * Math.PI * 2.5) * Math.exp(-p * 2.4);
    rightHopPx = -(arch * 7.0) + elastic * 2.2;
    rightTiltDeg += state.bounceDirection * arch * 3.4;
    rightStretch += elastic * 0.05;
  }

  const clampedVoice = clamp(voiceEnergy, 0, 1);
  if (clampedVoice > 0.04) {
    const speakPhase = elapsed * 2.2;
    rightHopPx -= (0.5 - 0.5 * Math.cos(speakPhase)) * (0.45 + clampedVoice * 1.35);
    rightTiltDeg += Math.sin(elapsed * 1.45) * clampedVoice * 1.4;
    rightStretch += Math.sin(speakPhase) * clampedVoice * 0.024;
  }

  const hopVelY = (rightHopPx - state.prevHopPx) / Math.max(dt, 0.001);
  state.prevHopPx = rightHopPx;

  let effectiveEmotion: GhostEmotion = isSpoofClose
    ? 'surprised'
    : waitingSleep
      ? 'sleepy'
      : emotionMode === 'auto'
        ? state.autoEmotion
        : emotionMode;
  if (isTalkingOrTyping && effectiveEmotion === 'sleepy') {
    effectiveEmotion = 'happy';
  }

  const eyeStyle: GhostEyeStyle =
    isTalkingOrTyping || effectiveEmotion !== 'happy' ? 'expressive' : state.idleEyeStyle;
  const allowBlinkNow =
    isTalkingOrTyping || (effectiveEmotion !== 'sleepy' && state.idleAllowBlink);

  let blinkScaleY = 1.0;
  if (state.blinkPhase >= 0) {
    state.blinkPhase += dt * 5.8;
    if (state.blinkPhase >= 1.0) {
      if (state.pendingDoubleBlink) {
        state.pendingDoubleBlink = false;
        state.blinkPhase = 0.0;
      } else {
        state.blinkPhase = -1;
        state.blinkCooldown = 2.0 + Math.random() * 2.8;
      }
    } else {
      const bp = state.blinkPhase;
      const closeAmt = bp < 0.42 ? smoothstep(0, 0.42, bp) : 1.0 - smoothstep(0.42, 1.0, bp);
      blinkScaleY = 1.0 - closeAmt * 0.92;
    }
  } else if (allowBlinkNow && !isSpoofClose && effectiveEmotion !== 'sleepy') {
    state.blinkCooldown -= dt;
    if (state.blinkCooldown <= 0) {
      state.blinkPhase = 0.0;
      state.pendingDoubleBlink = Math.random() < 0.25;
    }
  }

  state.voiceEyeBoost = lerp(state.voiceEyeBoost, clampedVoice * 0.16, Math.min(1, dt * 16));
  const eyeWideFactor =
    (isSpoofClose ? 1.2 : 1.0) +
    state.voiceEyeBoost +
    (effectiveEmotion === 'surprised' ? 0.08 : 0);

  const showRestMouth =
    isTalkingOrTyping ||
    effectiveEmotion === 'surprised' ||
    effectiveEmotion === 'sleepy' ||
    effectiveEmotion === 'sad' ||
    state.idleShowMouth;

  return {
    isSpoofClose,
    isDashMotion,
    rightHopPx,
    hopVelY,
    rightTiltDeg,
    rightStretch,
    jellySquash,
    spineBend,
    clothMidX,
    clothTailX,
    clothTailY,
    clothPhase: state.clothPhase,
    clothFlutterPhase: state.clothFlutterPhase,
    clothEnergy: state.clothEnergy,
    blinkScaleY,
    eyeWideFactor,
    effectiveEmotion,
    eyeStyle,
    showRestMouth,
  };
}
