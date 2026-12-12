import { DEFAULT_MASCOT_CONFIG, type MascotStudioConfig } from '@/shared/config';
import { resolveHandPoseTargets, type ConcreteMascotHandPose } from './arm-sdf';
import type {
  GhostBehaviorMode,
  GhostKinematicState,
  SmokeBurstMode,
  StepBehaviorEffects,
  StepBehaviorResult,
  StripBoundsBox,
} from './ghost-behavior-state';
import {
  createInitialGhostState,
  pickMixedHandPose,
  pickSafeInterviewEmotion,
  triggerVanishWarp,
} from './ghost-behavior-state';
import {
  stepDecoyChase,
  stepHomeIdle,
  stepReturningHome,
  stepWander,
} from './ghost-wander-stepper';
import { clamp, lerp, smoothstep } from './palette';
import type { GhostEmotion, GhostEyeStyle } from './viseme';

export {
  createInitialGhostState,
  pickMixedHandPose,
  pickSafeInterviewEmotion,
  triggerVanishWarp,
  type ConcreteMascotHandPose,
  type GhostBehaviorMode,
  type GhostKinematicState,
  type SmokeBurstMode,
  type StepBehaviorEffects,
  type StepBehaviorResult,
  type StripBoundsBox,
};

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
  stripBounds?: StripBoundsBox | null;
  voiceEnergy?: number;
  studioConfig?: MascotStudioConfig;
  waitingSleep?: boolean;
  isTalkingOrTyping?: boolean;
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
    studioConfig = DEFAULT_MASCOT_CONFIG,
    waitingSleep = false,
    isTalkingOrTyping = false,
    lockAnchor = false,
    effects,
  } = params;

  if (studioConfig.emotion === 'auto') {
    state.autoEmotionTimer -= dt;
    if (state.autoEmotionTimer <= 0) {
      state.autoEmotion = pickSafeInterviewEmotion(
        state.autoEmotion,
        studioConfig.allowExtremeAutoEmotions,
      );
      state.autoEmotionTimer = 4.5 + Math.random() * 3.5;
    }
  }

  if (studioConfig.pose === 'auto') {
    state.poseChangeCooldown -= dt;
    if (state.poseChangeCooldown <= 0) {
      state.autoPose = pickMixedHandPose(state.autoPose);
      state.poseChangeCooldown = 4.2 + Math.random() * 4.2;
    }
  }

  const clampedEmotionTarget: GhostEmotion = waitingSleep
    ? 'sleepy'
    : studioConfig.emotion === 'auto'
      ? state.autoEmotion
      : studioConfig.emotion;

  let effectiveEmotion: GhostEmotion = clampedEmotionTarget;
  if (isTalkingOrTyping && effectiveEmotion === 'sleepy') {
    effectiveEmotion = 'happy';
  }

  state.angryBlend = lerp(
    state.angryBlend,
    effectiveEmotion === 'angry' ? 1 : 0,
    Math.min(1, dt * 6),
  );
  state.darkBlend = lerp(
    state.darkBlend,
    effectiveEmotion === 'dark' ? 1 : 0,
    Math.min(1, dt * 6),
  );

  const stiffMult = clamp(studioConfig.stiffness, 0.35, 2.5);
  const bounceDamping = lerp(0.88, 0.34, clamp(studioConfig.bounce, 0, 1));
  state.dynSquash.setParams(3.3 * Math.sqrt(stiffMult), bounceDamping, 0.0);

  state.modeTimer -= dt;
  const idleElapsedMs = nowMs - state.lastPointerMoveTimeMs;
  const decoyEngaged =
    decoyEnabled &&
    !overlayOpen &&
    !lockAnchor &&
    state.pointerActive &&
    (state.pointerTouchDown || idleElapsedMs < idleTimeoutMs);

  const springMult = decoyEngaged ? 2.5 : 2.1;
  state.dynX.setParams(springMult * stiffMult, decoyEngaged ? bounceDamping : 0.72, 0.0);
  state.dynY.setParams(springMult * stiffMult, decoyEngaged ? bounceDamping : 0.72, 0.0);
  state.dynZ.setParams(springMult * stiffMult, decoyEngaged ? bounceDamping : 0.72, 0.0);

  if (!decoyEngaged && state.mode === 'decoy-chase') {
    state.pointerActive = false;
    state.pointerTouchDown = false;
    state.returningBurstFired = false;
    state.decoyWasVanished = false;
    state.mode = 'returning';
  }

  let isDashMotion = false;

  if (decoyEngaged) {
    stepDecoyChase(state, nowMs, dt, elapsed, vw, vh, studioConfig.squash, effects, stripBounds);
  } else {
    state.decoyWasVanished = false;
    if (state.vanishPhase === 'out') {
      state.vanishAmount = Math.min(1, state.vanishAmount + dt * 4.6);
      if (state.vanishAmount >= 1) {
        state.dynX.reset(state.pendingX);
        state.dynY.reset(state.pendingY);
        state.dynZ.reset(state.pendingZ);
        state.posX = state.pendingX;
        state.posY = state.pendingY;
        state.posZ = state.pendingZ;
        state.goalX = state.pendingX;
        state.goalY = state.pendingY;
        state.goalZ = state.pendingZ;
        state.vanishPhase = 'in';
        state.dynSquash.impulse(-0.65);
        effects.onPlayPhase?.(true);
        effects.onSpawnSmoke(
          state.pendingX,
          state.pendingY,
          state.vanishDirX,
          state.vanishDirY,
          1.0,
          'reappear',
        );
      }
    } else if (state.vanishPhase === 'in') {
      state.vanishAmount = Math.max(0, state.vanishAmount - dt * 4.2);
      if (state.vanishAmount <= 0) {
        state.vanishPhase = 'none';
      }
    } else if (state.vanishAmount > 0.001) {
      state.vanishAmount = Math.max(0, lerp(state.vanishAmount, 0, Math.min(1, dt * 8.5)));
    }

    if (state.mode === 'returning') {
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
      const res = stepWander(state, dt, elapsed, vw, vh, effects, stripBounds);
      isDashMotion = res.isDashMotion;
    }
  }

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
    ((Math.abs(state.smoothVelY) - Math.abs(state.smoothVelX) * 0.42) * 0.00024 +
      state.smoothVelZ * 0.04) *
      studioConfig.squash,
    -0.14,
    0.14,
  );
  const jellySquash = clamp(state.dynSquash.update(dt, targetSquash), -0.18, 0.18);

  const targetBend = clamp(state.smoothVelX * 0.0018 * studioConfig.tilt, -1.1, 1.1);
  const spineBend = clamp(state.dynBend.update(dt, targetBend), -1.2, 1.2);

  const targetClothEnergy = clamp(
    speed / 560 + speedZ * 0.35 + voiceEnergy * 0.25 + state.angryBlend * 0.28,
    0,
    1.15,
  );
  state.clothEnergy = lerp(state.clothEnergy, targetClothEnergy, 1 - Math.exp(-dt * 5.0));
  state.clothPhase +=
    dt * (2.9 + state.clothEnergy * 3.8 + state.angryBlend * 2.2) * studioConfig.clothSpeed;
  state.clothFlutterPhase +=
    dt * (5.2 + state.clothEnergy * 5.5 + state.angryBlend * 4.0) * studioConfig.clothSpeed;

  const gentleWind = Math.sin(elapsed * 1.7) * 2.2 + Math.cos(elapsed * 2.9) * 0.9;
  const dragMult = studioConfig.clothDrag;
  const targetClothMidX = clamp(-state.smoothVelX * 0.015 * dragMult + gentleWind * 0.5, -14, 14);
  const targetClothTailX = clamp(-state.smoothVelX * 0.032 * dragMult + gentleWind * 1.1, -26, 26);
  const targetClothTailY = clamp(
    -state.smoothVelY * 0.014 * dragMult - state.angryBlend * 4.2 - state.smoothVelZ * 4.0,
    -11,
    11,
  );

  const clothMidX = state.dynClothMidX.update(dt, targetClothMidX);
  const clothTailX = state.dynClothTailX.update(dt, targetClothTailX);
  const clothTailY = state.dynClothTailY.update(dt, targetClothTailY);

  const resolvedPose: ConcreteMascotHandPose =
    studioConfig.pose === 'auto' ? state.autoPose : studioConfig.pose;

  const armTargets = resolveHandPoseTargets({
    pose: resolvedPose,
    emotion: effectiveEmotion,
    elapsed,
  });
  const armMult = clamp(studioConfig.armReach, 0, 1.5);
  const armReachL = clamp(state.dynArmReachL.update(dt, armTargets.reachL * armMult), 0, 1.4);
  const armReachR = clamp(state.dynArmReachR.update(dt, armTargets.reachR * armMult), 0, 1.4);
  const armLiftL = clamp(state.dynArmLiftL.update(dt, armTargets.liftL), -0.9, 1.25);
  const armLiftR = clamp(state.dynArmLiftR.update(dt, armTargets.liftR), -0.9, 1.25);
  const armHipL = clamp(state.dynArmHipL.update(dt, armTargets.hipL), 0, 1);
  const armHipR = clamp(state.dynArmHipR.update(dt, armTargets.hipR), 0, 1);

  const clampedVoice = clamp(voiceEnergy, 0, 1);
  let rightHopPx = 0;
  let rightTiltDeg = 0;
  let rightStretch = 0;
  if (clampedVoice > 0.04) {
    const speakPhase = elapsed * 2.2;
    rightHopPx -= (0.5 - 0.5 * Math.cos(speakPhase)) * (0.45 + clampedVoice * 1.35);
    rightTiltDeg += Math.sin(elapsed * 1.45) * clampedVoice * 1.4;
    rightStretch += Math.sin(speakPhase) * clampedVoice * 0.024;
  }

  const hopVelY = (rightHopPx - state.prevHopPx) / Math.max(dt, 0.001);
  state.prevHopPx = rightHopPx;

  const speechFocusYaw = isTalkingOrTyping ? Math.sin(elapsed * 4.5) * 0.14 : state.targetGazeYaw;
  const speechFocusPitch = isTalkingOrTyping ? -0.05 : state.targetGazePitch;
  const gazeLerp = Math.min(1, dt * 8.5);
  state.currentGazeYaw = lerp(state.currentGazeYaw, speechFocusYaw, gazeLerp);
  state.currentGazePitch = lerp(state.currentGazePitch, speechFocusPitch, gazeLerp);

  let blinkScaleY = 1.0;
  if (state.blinkPhase >= 0) {
    state.blinkPhase += dt * 5.8;
    if (state.blinkPhase >= 1.0) {
      if (state.pendingDoubleBlink) {
        state.pendingDoubleBlink = false;
        state.blinkPhase = 0.0;
      } else {
        state.blinkPhase = -1;
        state.blinkCooldown = 2.1 + Math.random() * 2.8;
      }
    } else {
      const bp = state.blinkPhase;
      const closeAmt = bp < 0.42 ? smoothstep(0, 0.42, bp) : 1.0 - smoothstep(0.42, 1.0, bp);
      blinkScaleY = 1.0 - closeAmt * 0.92;
    }
  } else if (studioConfig.autoBlink && effectiveEmotion !== 'sleepy') {
    state.blinkCooldown -= dt;
    if (state.blinkCooldown <= 0) {
      state.blinkPhase = 0.0;
      state.pendingDoubleBlink = Math.random() < 0.24;
    }
  }

  state.voiceEyeBoost = lerp(state.voiceEyeBoost, clampedVoice * 0.16, Math.min(1, dt * 16));
  const eyeWideFactor = 1.0 + state.voiceEyeBoost;

  const eyeStyle: GhostEyeStyle = studioConfig.eyeStyle;

  return {
    isDashMotion,
    resolvedPose,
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
    armReachL,
    armReachR,
    armLiftL,
    armLiftR,
    armHipL,
    armHipR,
    vanishAmount: state.vanishAmount,
    vanishDirX: state.vanishDirX,
    vanishDirY: state.vanishDirY,
    angryBlend: state.angryBlend,
    darkBlend: state.darkBlend,
    blinkScaleY,
    eyeWideFactor,
    effectiveEmotion,
    eyeStyle,
    showRestMouth: studioConfig.mouthEnabled,
  };
}
