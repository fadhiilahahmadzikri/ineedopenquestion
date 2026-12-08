import { GAZE_SEQUENCE, type BubbleVariant } from './constants';
import { lerp } from './palette';
import type { SmokeBurstMode } from './smoke-fx';

export type GhostBehaviorMode =
  | 'home-idle'
  | 'decoy-chase'
  | 'returning'
  | 'glide'
  | 'dash-prep'
  | 'snap-dash'
  | 'remote-pause'
  | 'spoof-prep'
  | 'spoof-lunge'
  | 'spoof-hold'
  | 'spoof-retreat';

export interface GhostKinematicState {
  anchorX: number;
  anchorY: number;
  posX: number;
  posY: number;
  posZ: number;
  velX: number;
  velY: number;
  velZ: number;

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
  dashFromX: number;
  dashFromY: number;
  dashFromZ: number;
  dashElapsed: number;
  dashDuration: number;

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
}

export interface StepBehaviorEffects {
  onSpawnBubble: (variant: BubbleVariant) => void;
  onClearBubble: () => void;
  onPlayZip: () => void;
  onPlayBounce: () => void;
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
  blinkScaleY: number;
  eyeWideFactor: number;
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
    pointerX: anchorX,
    pointerY: anchorY,
    pointerActive: false,
    pointerIsTouch: false,
    pointerTouchDown: false,
    lastPointerMoveTimeMs: 0,
    lastPointerZipSfxSec: -10,
    mode: 'home-idle',
    modeTimer: 2.0,
    idleBubbleCooldown: 0.65,
    returningBurstFired: false,
    wasFastDecoy: false,
    clickReactionCount: 0,
    targetX: anchorX,
    targetY: anchorY,
    targetZ: 0,
    dashFromX: anchorX,
    dashFromY: anchorY,
    dashFromZ: 0,
    dashElapsed: 0,
    dashDuration: 0.15,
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
  };
}

export function triggerSpoofSequence(
  state: GhostKinematicState,
  vw: number,
  vh: number,
  onClearBubble: () => void,
): void {
  onClearBubble();
  state.mode = 'spoof-prep';
  state.modeTimer = 0.24;
  state.targetX = vw * 0.5 + (Math.random() - 0.5) * Math.min(160, vw * 0.16);
  state.targetY = vh * 0.46 + (Math.random() - 0.5) * 40;
  state.targetZ = 0.96;
  state.rightBounceProgress = 0.0;
  state.bounceDirection = state.bounceDirection === 1 ? -1 : 1;
}

export function advanceGazeStep(
  state: GhostKinematicState,
  dt: number,
  playBounceAudio: boolean,
  onPlayBounce: () => void,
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
    if (playBounceAudio) {
      onPlayBounce();
    }
  }
}

export function advanceEasedDash(
  state: GhostKinematicState,
  dt: number,
  easeFn: (p: number) => number,
): number {
  state.dashElapsed += dt;
  const p = Math.min(1, state.dashElapsed / state.dashDuration);
  const ease = easeFn(p);

  const prevX = state.posX;
  const prevY = state.posY;
  const prevZ = state.posZ;

  state.posX = lerp(state.dashFromX, state.targetX, ease);
  state.posY = lerp(state.dashFromY, state.targetY, ease);
  state.posZ = lerp(state.dashFromZ, state.targetZ, ease);

  const invDt = 1 / Math.max(dt, 0.001);
  state.velX = (state.posX - prevX) * invDt;
  state.velY = (state.posY - prevY) * invDt;
  state.velZ = (state.posZ - prevZ) * invDt;
  return p;
}
