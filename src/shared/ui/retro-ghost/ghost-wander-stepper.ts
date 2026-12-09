import {
  advanceGazeStep,
  type GhostKinematicState,
  type StepBehaviorEffects,
} from './ghost-behavior-state';
import { pickWanderTarget, type GhostStripBounds } from './motion-helpers';
import { clamp } from './palette';

export function stepWanderAndSpoof(
  state: GhostKinematicState,
  dt: number,
  elapsed: number,
  vw: number,
  vh: number,
  effects: StepBehaviorEffects,
  stripBounds?: GhostStripBounds | null,
): { isSpoofClose: boolean; isDashMotion: boolean } {
  let isSpoofClose = false;
  let isDashMotion = false;

  if (state.mode === 'move-prep') {
    state.modeTimer -= dt;
    state.targetGazeYaw = clamp((state.pendingX - state.dynX.y) / 140, -1, 1);
    state.targetGazePitch = clamp((state.pendingY - state.dynY.y) / 160, -0.5, 0.5);

    if (state.modeTimer <= 0) {
      state.dynX.setParams(1.95, 0.64, 0.0);
      state.dynY.setParams(1.95, 0.64, 0.0);
      state.dynZ.setParams(1.85, 0.64, 0.0);
      state.goalX = state.pendingX;
      state.goalY = state.pendingY;
      state.goalZ = state.pendingZ;
      state.mode = 'glide';
      state.modeTimer = 1.65;

      state.dynSquash.impulse(0.8);
      effects.onPlayZip();
      effects.onSpawnSmoke(
        state.posX,
        state.posY,
        state.goalX - state.posX,
        state.goalY - state.posY,
        Math.pow(1.98, clamp(state.posZ, -1, 1.1)),
        'dash',
      );
    }
  } else if (state.mode === 'glide') {
    state.modeTimer -= dt;
    const speed = Math.hypot(state.dynX.yd, state.dynY.yd);
    if (speed > 260) {
      isDashMotion = true;
    }
    state.targetGazeYaw = clamp(state.dynX.yd / 180, -1, 1);
    state.targetGazePitch = clamp(state.dynY.yd / 200, -0.5, 0.5);

    const distLeft = Math.hypot(state.goalX - state.dynX.y, state.goalY - state.dynY.y);
    if (state.modeTimer <= 0 || (distLeft < 18 && speed < 55)) {
      state.dynSquash.impulse(-0.65);
      effects.onPlayBounce(0.9);
      effects.onSpawnSmoke(
        state.posX,
        state.posY + 14,
        -state.dynX.yd || 0,
        -state.dynY.yd || 1,
        Math.pow(1.98, clamp(state.posZ, -1, 1.1)),
        'brake',
      );
      state.mode = 'remote-pause';
      state.modeTimer = stripBounds ? 1.2 + Math.random() * 1.0 : 2.3 + Math.random() * 1.1;
      if (state.bubbleTimer <= 0 && Math.random() < 0.8) {
        effects.onSpawnBubble('idle');
      }
    }
  } else if (state.mode === 'remote-pause') {
    state.modeTimer -= dt;
    advanceGazeStep(state, dt, true, effects.onPlayBounce);

    if (state.modeTimer <= 0) {
      state.returningBurstFired = false;
      state.mode = 'returning';
    }
  } else if (state.mode === 'spoof-prep') {
    state.modeTimer -= dt;
    state.targetGazeYaw = 0;
    state.targetGazePitch = -0.12;

    if (state.modeTimer <= 0) {
      state.dynX.setParams(2.35, 0.6, 0.0);
      state.dynY.setParams(2.35, 0.6, 0.0);
      state.dynZ.setParams(2.55, 0.58, 0.0);
      state.goalX = state.pendingX;
      state.goalY = state.pendingY;
      state.goalZ = state.pendingZ;
      state.mode = 'spoof-lunge';
      state.modeTimer = 0.48;

      state.dynSquash.impulse(0.95);
      effects.onPlaySpoofLunge();
      effects.onSpawnSmoke(state.posX, state.posY, 0, -1, 0.9, 'spoof');
    }
  } else if (state.mode === 'spoof-lunge') {
    isDashMotion = true;
    isSpoofClose = true;
    state.modeTimer -= dt;
    state.targetGazeYaw = 0;
    state.targetGazePitch = 0.05;

    if (state.modeTimer <= 0) {
      state.dynSquash.impulse(-0.95);
      effects.onSpawnSmoke(state.posX, state.posY + 18, 0, 1, 1.4, 'spoof');
      effects.onSpawnBubble('spoof');
      state.mode = 'spoof-hold';
      state.modeTimer = 1.6;
    }
  } else if (state.mode === 'spoof-hold') {
    isSpoofClose = true;
    state.modeTimer -= dt;
    state.targetGazeYaw = Math.sin(elapsed * 5.2) * 0.2;
    state.targetGazePitch = 0.04;

    if (state.modeTimer <= 0) {
      effects.onClearBubble();
      const retreatPt = pickWanderTarget(vw, vh, stripBounds);
      state.dynX.setParams(1.85, 0.66, 0.0);
      state.dynY.setParams(1.85, 0.66, 0.0);
      state.dynZ.setParams(1.85, 0.66, 0.0);
      state.goalX = state.anchorX;
      state.goalY = state.anchorY;
      state.goalZ = clamp(retreatPt.z * 0.2, -0.3, 0.05);
      state.mode = 'returning';
      state.returningBurstFired = true;
      effects.onPlayZip();
      effects.onSpawnSmoke(
        state.posX,
        state.posY,
        state.goalX - state.posX,
        state.goalY - state.posY,
        1.2,
        'dash',
      );
    }
  }

  return { isSpoofClose, isDashMotion };
}
