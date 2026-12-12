import type { BubbleVariant } from './constants';
import { GAZE_SEQUENCE } from './constants';
import { pickWanderTarget } from './motion-helpers';
import { clamp } from './palette';
import { SecondOrderDynamics } from './physics';
import {
  EXTREME_INTERVIEW_EMOTION_POOL,
  INTERVIEW_EMOTION_POOL,
  type GhostEmotion,
  type GhostEyeStyle,
} from './viseme';

export type GhostBehaviorMode =
  | 'home-idle'
  | 'decoy-chase'
  | 'returning'
  | 'wander-zip'
  | 'wander-hover'
  | 'spoof-prep'
  | 'spoof-close'
  | 'spoof-hold';

export type SmokeBurstMode = 'trail' | 'vanish-out' | 'reappear' | 'spoof';

export interface StripBoundsBox {
  left: number;
  right: number;
  minY: number;
  maxY: number;
  centerX: number;
  centerY: number;
}

export interface GhostKinematicState {
  anchorX: number;
  anchorY: number;
  posX: number;
  posY: number;
  posZ: number;
  velX: number;
  velY: number;
  velZ: number;
  goalX: number;
  goalY: number;
  goalZ: number;
  pendingX: number;
  pendingY: number;
  pendingZ: number;

  dynX: SecondOrderDynamics;
  dynY: SecondOrderDynamics;
  dynZ: SecondOrderDynamics;
  dynSquash: SecondOrderDynamics;
  dynBend: SecondOrderDynamics;
  dynClothMidX: SecondOrderDynamics;
  dynClothTailX: SecondOrderDynamics;
  dynClothTailY: SecondOrderDynamics;
  dynArmReachL: SecondOrderDynamics;
  dynArmReachR: SecondOrderDynamics;
  dynArmLiftL: SecondOrderDynamics;
  dynArmLiftR: SecondOrderDynamics;
  dynArmHipL: SecondOrderDynamics;
  dynArmHipR: SecondOrderDynamics;

  pointerX: number;
  pointerY: number;
  pointerActive: boolean;
  pointerIsTouch: boolean;
  pointerTouchDown: boolean;
  lastPointerMoveTimeMs: number;
  lastPointerZipSfxSec: number;

  mode: GhostBehaviorMode;
  modeTimer: number;
  idleBubbleCooldown: number;
  returningBurstFired: boolean;
  wasFastDecoy: boolean;
  clickReactionCount: number;

  targetX: number;
  targetY: number;
  targetZ: number;

  bubbleTimer: number;
  lastMsgIdx: number;

  blinkPhase: number;
  blinkCooldown: number;
  pendingDoubleBlink: boolean;
  autoEmotion: GhostEmotion;
  autoEmotionTimer: number;

  styleVariationTimer: number;
  idleEyeStyle: GhostEyeStyle;
  idleAllowBlink: boolean;
  idleShowMouth: boolean;

  gazeStepIdx: number;
  gazeHoldTimer: number;
  targetGazeYaw: number;
  targetGazePitch: number;
  currentGazeYaw: number;
  currentGazePitch: number;

  clothPhase: number;
  clothFlutterPhase: number;
  clothEnergy: number;
  smoothVelX: number;
  smoothVelY: number;
  smoothVelZ: number;

  angryBlend: number;
  darkBlend: number;
  vanishPhase: 'none' | 'out' | 'in';
  vanishAmount: number;
  vanishDirX: number;
  vanishDirY: number;

  prevHopPx: number;
  voiceEyeBoost: number;
  lastSoundBounceSec: number;
  typingAgeSec: number;
  lastTypedChar: string;
}

export interface StepBehaviorEffects {
  onSpawnBubble: (variant: BubbleVariant) => void;
  onClearBubble: () => void;
  onPlayZip: () => void;
  onPlayBounce: (intensity?: number) => void;
  onPlaySpoofLunge: () => void;
  onPlayPhase?: (isReappear: boolean) => void;
  onSpawnSmoke: (
    originX: number,
    originY: number,
    dirX: number,
    dirY: number,
    depthScale: number,
    mode: SmokeBurstMode,
  ) => void;
}

export interface StepBehaviorResult {
  isSpoofClose: boolean;
  isDashMotion: boolean;
  rightHopPx: number;
  hopVelY: number;
  rightTiltDeg: number;
  rightStretch: number;
  jellySquash: number;
  spineBend: number;
  clothMidX: number;
  clothTailX: number;
  clothTailY: number;
  clothPhase: number;
  clothFlutterPhase: number;
  clothEnergy: number;
  armReachL: number;
  armReachR: number;
  armLiftL: number;
  armLiftR: number;
  armHipL: number;
  armHipR: number;
  vanishAmount: number;
  vanishDirX: number;
  vanishDirY: number;
  angryBlend: number;
  darkBlend: number;
  blinkScaleY: number;
  eyeWideFactor: number;
  effectiveEmotion: GhostEmotion;
  eyeStyle: GhostEyeStyle;
  showRestMouth: boolean;
}

export function pickSafeInterviewEmotion(
  current: GhostEmotion,
  allowExtreme = false,
): GhostEmotion {
  const pool = allowExtreme ? EXTREME_INTERVIEW_EMOTION_POOL : INTERVIEW_EMOTION_POOL;
  const candidates = pool.filter((e) => e !== current);
  if (candidates.length === 0) return 'happy';
  return candidates[Math.floor(Math.random() * candidates.length)] ?? 'happy';
}

export function createInitialGhostState(anchorX: number, anchorY: number): GhostKinematicState {
  return {
    anchorX,
    anchorY,
    posX: anchorX,
    posY: anchorY,
    posZ: 0,
    velX: 0,
    velY: 0,
    velZ: 0,
    goalX: anchorX,
    goalY: anchorY,
    goalZ: 0,
    pendingX: anchorX,
    pendingY: anchorY,
    pendingZ: 0,

    dynX: new SecondOrderDynamics(1.95, 0.65, 0.0, anchorX),
    dynY: new SecondOrderDynamics(1.95, 0.65, 0.0, anchorY),
    dynZ: new SecondOrderDynamics(1.9, 0.65, 0.0, 0),
    dynSquash: new SecondOrderDynamics(3.1, 0.62, 0.0, 0),
    dynBend: new SecondOrderDynamics(2.6, 0.66, 0.0, 0),
    dynClothMidX: new SecondOrderDynamics(2.4, 0.58, 0.0, 0),
    dynClothTailX: new SecondOrderDynamics(1.85, 0.54, 0.0, 0),
    dynClothTailY: new SecondOrderDynamics(2.15, 0.6, 0.0, 0),
    dynArmReachL: new SecondOrderDynamics(2.0, 0.72, 0.0, 0),
    dynArmReachR: new SecondOrderDynamics(2.0, 0.72, 0.0, 0),
    dynArmLiftL: new SecondOrderDynamics(2.15, 0.72, 0.0, 0),
    dynArmLiftR: new SecondOrderDynamics(2.15, 0.72, 0.0, 0),
    dynArmHipL: new SecondOrderDynamics(2.1, 0.74, 0.0, 0),
    dynArmHipR: new SecondOrderDynamics(2.1, 0.74, 0.0, 0),

    pointerX: anchorX,
    pointerY: anchorY,
    pointerActive: false,
    pointerIsTouch: false,
    pointerTouchDown: false,
    lastPointerMoveTimeMs: 0,
    lastPointerZipSfxSec: -10,

    mode: 'home-idle',
    modeTimer: 2.8,
    idleBubbleCooldown: 2.5,
    returningBurstFired: false,
    wasFastDecoy: false,
    clickReactionCount: 0,

    targetX: anchorX,
    targetY: anchorY,
    targetZ: 0,

    bubbleTimer: 0,
    lastMsgIdx: -1,

    blinkPhase: -1,
    blinkCooldown: 2.2,
    pendingDoubleBlink: false,
    autoEmotion: 'happy',
    autoEmotionTimer: 6.2,

    styleVariationTimer: 5.5,
    idleEyeStyle: 'auto',
    idleAllowBlink: true,
    idleShowMouth: true,

    gazeStepIdx: 0,
    gazeHoldTimer: GAZE_SEQUENCE[0]?.hold ?? 1.8,
    targetGazeYaw: 0,
    targetGazePitch: 0,
    currentGazeYaw: 0,
    currentGazePitch: 0,

    clothPhase: 0,
    clothFlutterPhase: 0,
    clothEnergy: 0,
    smoothVelX: 0,
    smoothVelY: 0,
    smoothVelZ: 0,

    angryBlend: 0,
    darkBlend: 0,
    vanishPhase: 'none',
    vanishAmount: 0,
    vanishDirX: 1,
    vanishDirY: 0,

    prevHopPx: 0,
    voiceEyeBoost: 0,
    lastSoundBounceSec: -10,
    typingAgeSec: 99,
    lastTypedChar: '',
  };
}

export function triggerSpoofSequence(
  state: GhostKinematicState,
  vw: number,
  vh: number,
  effects: StepBehaviorEffects,
  stripBounds?: StripBoundsBox | null,
): void {
  effects.onClearBubble();
  if (stripBounds) {
    state.targetX = stripBounds.centerX + (Math.random() - 0.5) * 28;
    state.targetY = stripBounds.centerY - 4;
    state.targetZ = 0.24;
  } else {
    state.targetX = vw * (0.46 + (Math.random() - 0.5) * 0.22);
    state.targetY = vh * (0.44 + (Math.random() - 0.5) * 0.16);
    state.targetZ = 0.65;
  }
  state.mode = 'spoof-prep';
  state.modeTimer = 0.28;
  state.goalZ = stripBounds ? -0.06 : -0.18;
  state.dynSquash.impulse(-0.6);
  effects.onSpawnSmoke(state.posX, state.posY, 0, 1, 0.85, 'trail');
}

export function triggerVanishWarp(
  state: GhostKinematicState,
  vw: number,
  vh: number,
  effects: StepBehaviorEffects,
  stripBounds?: StripBoundsBox | null,
): void {
  const next = pickWanderTarget(vw, vh, stripBounds);
  const dxGoal = next.x - state.posX;
  const dyGoal = next.y - state.posY;
  const distGoal = Math.hypot(dxGoal, dyGoal) || 1;
  state.pendingX = next.x;
  state.pendingY = next.y;
  state.pendingZ = stripBounds ? 0 : (Math.random() - 0.5) * 0.48;
  state.vanishDirX = dxGoal / distGoal;
  state.vanishDirY = dyGoal / distGoal;
  state.vanishPhase = 'out';
  state.vanishAmount = 0.01;
  state.mode = 'wander-zip';
  state.modeTimer = 0.55;
  state.targetGazeYaw = clamp((dxGoal / Math.max(vw, 320)) * 2.2, -1.0, 1.0);
  state.targetGazePitch = clamp((dyGoal / Math.max(vh, 320)) * 0.7, -0.35, 0.35);
  state.dynSquash.impulse(0.75);
  effects.onPlayPhase?.(false);
  effects.onSpawnSmoke(state.posX, state.posY, dxGoal, dyGoal, 1.0, 'vanish-out');
}

export function startSmoothGlide(
  state: GhostKinematicState,
  nextX: number,
  nextY: number,
  nextZ: number,
  elapsed: number,
  vw: number,
  vh: number,
  effects: StepBehaviorEffects,
  durationSec = 1.65,
  nextMode: GhostBehaviorMode = 'wander-zip',
): void {
  const dxGoal = nextX - state.posX;
  const dyGoal = nextY - state.posY;
  const distGoal = Math.hypot(dxGoal, dyGoal);
  const useWarp = distGoal > 210 && Math.random() < 0.72;

  if (useWarp) {
    const safeDist = distGoal || 1;
    state.pendingX = nextX;
    state.pendingY = nextY;
    state.pendingZ = nextZ;
    state.vanishDirX = dxGoal / safeDist;
    state.vanishDirY = dyGoal / safeDist;
    state.vanishPhase = 'out';
    state.vanishAmount = 0.01;
    state.mode = nextMode;
    state.modeTimer = 0.55;
    state.targetGazeYaw = clamp((dxGoal / Math.max(vw, 320)) * 2.2, -1.0, 1.0);
    state.targetGazePitch = clamp((dyGoal / Math.max(vh, 320)) * 0.7, -0.35, 0.35);
    state.dynSquash.impulse(0.75);
    effects.onPlayPhase?.(false);
    effects.onSpawnSmoke(state.posX, state.posY, dxGoal, dyGoal, 1.0, 'vanish-out');
    return;
  }

  state.goalX = nextX;
  state.goalY = nextY;
  state.goalZ = nextZ;
  state.mode = nextMode;
  state.modeTimer = durationSec;
  state.targetGazeYaw = clamp((dxGoal / Math.max(vw, 320)) * 1.9, -0.92, 0.92);
  state.targetGazePitch = clamp((dyGoal / Math.max(vh, 320)) * 0.55, -0.28, 0.28);

  const velMag = Math.hypot(dxGoal, dyGoal);
  if (velMag > 8) {
    state.dynSquash.impulse(0.55);
    effects.onSpawnSmoke(state.posX, state.posY, dxGoal, dyGoal, 0.9, 'trail');
  }
  if (elapsed - state.lastSoundBounceSec > 0.7) {
    effects.onPlayBounce(1.0);
    state.lastSoundBounceSec = elapsed;
  }
}

export function advanceGazeStep(state: GhostKinematicState, dt: number): void {
  state.gazeHoldTimer -= dt;
  if (state.gazeHoldTimer > 0) return;

  state.gazeStepIdx = (state.gazeStepIdx + 1) % GAZE_SEQUENCE.length;
  const nextStep = GAZE_SEQUENCE[state.gazeStepIdx];
  if (!nextStep) return;
  state.targetGazeYaw = nextStep.yaw;
  state.targetGazePitch = nextStep.pitch;
  state.gazeHoldTimer = nextStep.hold;
}
