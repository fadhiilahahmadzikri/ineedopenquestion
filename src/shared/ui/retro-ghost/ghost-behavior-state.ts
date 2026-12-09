import { GAZE_SEQUENCE, type BubbleVariant } from './constants';
import { clamp, lerp } from './palette';
import { SecondOrderDynamics } from './physics';
import type { SmokeBurstMode } from './smoke-fx';
import { INTERVIEW_EMOTION_POOL, type GhostEmotion, type GhostEyeStyle } from './viseme';

export type GhostBehaviorMode =
  | 'home-idle'
  | 'decoy-chase'
  | 'returning'
  | 'move-prep'
  | 'glide'
  | 'remote-pause'
  | 'spoof-prep'
  | 'spoof-lunge'
  | 'spoof-hold';

export interface StripBoundsBox {
  left: number;
  right: number;
  centerY: number;
  minY: number;
  maxY: number;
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

  gazeIndex: number;
  gazeTimer: number;
  targetGazeYaw: number;
  targetGazePitch: number;
  currentGazeYaw: number;
  currentGazePitch: number;

  rightBounceProgress: number;
  bounceDirection: -1 | 1;
  prevHopPx: number;
  blinkCooldown: number;
  blinkPhase: number;
  pendingDoubleBlink: boolean;

  smoothVelX: number;
  smoothVelY: number;
  smoothVelZ: number;
  clothPhase: number;
  clothFlutterPhase: number;
  clothEnergy: number;
  voiceEyeBoost: number;

  autoEmotion: GhostEmotion;
  autoEmotionTimer: number;
  idleEyeStyle: GhostEyeStyle;
  idleAllowBlink: boolean;
  idleShowMouth: boolean;
  styleVariationTimer: number;
}

export interface StepBehaviorEffects {
  onSpawnBubble: (variant: BubbleVariant) => void;
  onClearBubble: () => void;
  onPlayZip: () => void;
  onPlayBounce: (intensity?: number) => void;
  onPlaySpoofLunge: () => void;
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
  blinkScaleY: number;
  eyeWideFactor: number;
  effectiveEmotion: GhostEmotion;
  eyeStyle: GhostEyeStyle;
  showRestMouth: boolean;
}

export function pickSafeInterviewEmotion(current: GhostEmotion): GhostEmotion {
  const candidates = INTERVIEW_EMOTION_POOL.filter((e) => e !== current);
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

    dynX: new SecondOrderDynamics(1.85, 0.66, 0.0, anchorX),
    dynY: new SecondOrderDynamics(1.85, 0.66, 0.0, anchorY),
    dynZ: new SecondOrderDynamics(1.9, 0.64, 0.0, 0.0),
    dynSquash: new SecondOrderDynamics(3.1, 0.64, 0.0, 0.0),
    dynBend: new SecondOrderDynamics(2.4, 0.7, 0.0, 0.0),
    dynClothMidX: new SecondOrderDynamics(2.05, 0.6, 0.0, 0.0),
    dynClothTailX: new SecondOrderDynamics(1.42, 0.56, 0.0, 0.0),
    dynClothTailY: new SecondOrderDynamics(1.75, 0.62, 0.0, 0.0),

    pointerX: anchorX,
    pointerY: anchorY,
    pointerActive: false,
    pointerIsTouch: false,
    pointerTouchDown: false,
    lastPointerMoveTimeMs: 0,
    lastPointerZipSfxSec: -10,
    mode: 'home-idle',
    modeTimer: 2.0,
    idleBubbleCooldown: 0.7,
    returningBurstFired: false,
    wasFastDecoy: false,
    clickReactionCount: 0,
    targetX: anchorX,
    targetY: anchorY,
    targetZ: 0,
    bubbleTimer: 0,
    lastMsgIdx: -1,
    gazeIndex: 0,
    gazeTimer: 1.2,
    targetGazeYaw: 0,
    targetGazePitch: 0,
    currentGazeYaw: 0,
    currentGazePitch: 0,
    rightBounceProgress: 1.0,
    bounceDirection: 1,
    prevHopPx: 0,
    blinkCooldown: 2.2,
    blinkPhase: -1,
    pendingDoubleBlink: false,

    smoothVelX: 0,
    smoothVelY: 0,
    smoothVelZ: 0,
    clothPhase: 0,
    clothFlutterPhase: 0,
    clothEnergy: 0,
    voiceEyeBoost: 0,

    autoEmotion: 'happy',
    autoEmotionTimer: 6.2,
    idleEyeStyle: 'expressive',
    idleAllowBlink: true,
    idleShowMouth: true,
    styleVariationTimer: 4.5,
  };
}

/**
 * Initiates a cartoon anticipation pullback followed by a smooth forward depth lunge.
 */
export function triggerSpoofSequence(
  state: GhostKinematicState,
  vw: number,
  vh: number,
  onClearBubble: () => void,
): void {
  onClearBubble();
  state.pendingX = vw * 0.5 + (Math.random() - 0.5) * Math.min(150, vw * 0.15);
  state.pendingY = vh * 0.44 + (Math.random() - 0.5) * 32;
  state.pendingZ = 0.84;
  state.targetX = state.pendingX;
  state.targetY = state.pendingY;
  state.targetZ = state.pendingZ;

  state.dynX.setParams(2.0, 0.72, 0.0);
  state.dynY.setParams(2.0, 0.72, 0.0);
  state.dynZ.setParams(2.2, 0.72, 0.0);

  state.goalX = state.dynX.y;
  state.goalY = clamp(state.dynY.y + 14, 90, Math.max(96, vh - 195));
  state.goalZ = clamp(state.dynZ.y - 0.34, -0.78, 0.2);
  state.mode = 'spoof-prep';
  state.modeTimer = 0.2;
  state.rightBounceProgress = 0.0;
  state.bounceDirection = state.bounceDirection === 1 ? -1 : 1;
  state.dynSquash.impulse(-0.8);
}

/**
 * Initiates smooth cartoon anticipation ("mundur dulu") followed by spring glide + 1 soft bounce.
 */
export function startSmoothGlide(
  state: GhostKinematicState,
  nextX: number,
  nextY: number,
  nextZ: number,
  vw: number,
  vh: number,
  fast = false,
  stripBounds?: StripBoundsBox | null,
): void {
  const dx = nextX - state.dynX.y;
  const dy = nextY - state.dynY.y;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = dx / dist;
  const ny = dy / dist;

  state.pendingX = nextX;
  state.pendingY = nextY;
  state.pendingZ = nextZ;
  state.targetX = nextX;
  state.targetY = nextY;
  state.targetZ = nextZ;

  const pullDist = stripBounds ? (fast ? 16 : 12) : fast ? 28 : 20;
  state.dynX.setParams(2.1, 0.72, 0.0);
  state.dynY.setParams(2.1, 0.72, 0.0);
  state.dynZ.setParams(2.0, 0.72, 0.0);

  const rawPullX = state.dynX.y - nx * pullDist;
  const rawPullY = state.dynY.y - ny * pullDist;
  state.goalX = stripBounds
    ? clamp(rawPullX, stripBounds.left, stripBounds.right)
    : clamp(rawPullX, 72, Math.max(72, vw - 72));
  state.goalY = stripBounds
    ? clamp(lerp(stripBounds.centerY, rawPullY, 0.25), stripBounds.minY, stripBounds.maxY)
    : clamp(rawPullY, 84, Math.max(84, vh - 175));
  state.goalZ = state.dynZ.y;
  state.mode = 'move-prep';
  state.modeTimer = fast ? 0.17 : 0.21;
  state.dynSquash.impulse(-0.65);
}

export function advanceGazeStep(
  state: GhostKinematicState,
  dt: number,
  playBounceAudio: boolean,
  onPlayBounce: (intensity?: number) => void,
): void {
  state.gazeTimer -= dt;
  if (state.gazeTimer > 0) return;

  state.gazeIndex = (state.gazeIndex + 1) % GAZE_SEQUENCE.length;
  const step = GAZE_SEQUENCE[state.gazeIndex]!;
  state.targetGazeYaw = step.yaw;
  state.targetGazePitch = step.pitch;
  state.gazeTimer = step.hold + (Math.random() - 0.5) * 0.45;

  if (Math.abs(step.yaw) > 0.4) {
    state.bounceDirection = step.yaw < 0 ? -1 : 1;
    state.rightBounceProgress = 0.0;
    state.dynSquash.impulse(0.62);
    if (playBounceAudio) {
      onPlayBounce(0.85);
    }
  }
}
