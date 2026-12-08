import {
  advanceEasedDash,
  advanceGazeStep,
  type GhostKinematicState,
  type StepBehaviorEffects,
} from './ghost-behavior-state';
import type { GhostStripBounds } from './motion-helpers';
import { clamp, lerp } from './palette';

export function stepWanderAndSpoof(
  state: GhostKinematicState,
  dt: number,
  elapsed: number,
  effects: StepBehaviorEffects,
  stripBounds?: GhostStripBounds | null,
): { isSpoofClose: boolean; isDashMotion: boolean } {
  let isSpoofClose = false;
  let isDashMotion = false;

  if (state.mode === 'glide') {
    state.modeTimer -= dt;
    const dx = state.targetX - state.posX;
    const dy = state.targetY - state.posY;
    const dz = state.targetZ - state.posZ;

    state.velX += (dx * 4.6 - state.velX * 3.6) * dt;
    state.velY += (dy * 4.6 - state.velY * 3.6) * dt;
    state.velZ += (dz * 3.8 - state.velZ * 3.4) * dt;

    state.posX += state.velX * dt;
    state.posY += state.velY * dt;
    state.posZ += state.velZ * dt;

    state.targetGazeYaw = clamp(state.velX / 160, -1, 1);
    state.targetGazePitch = clamp(state.velY / 180, -0.5, 0.5);

    if (state.modeTimer <= 0 || Math.hypot(dx, dy) < 22) {
      state.mode = 'remote-pause';
      state.modeTimer = stripBounds ? 1.1 + Math.random() * 1.0 : 2.4 + Math.random() * 1.0;
      if (state.bubbleTimer <= 0 && Math.random() < 0.85) {
        effects.onSpawnBubble('idle');
      }
    }
  } else if (state.mode === 'dash-prep') {
    state.modeTimer -= dt;
    const dx = state.targetX - state.posX;
    const dy = state.targetY - state.posY;
    const len = Math.hypot(dx, dy) || 1;
    state.posX -= (dx / len) * 65 * dt;
    state.posY -= (dy / len) * 65 * dt;
    state.targetGazeYaw = clamp(dx / 100, -1, 1);
    state.targetGazePitch = clamp(dy / 140, -0.5, 0.5);

    if (state.modeTimer <= 0) {
      state.dashFromX = state.posX;
      state.dashFromY = state.posY;
      state.dashFromZ = state.posZ;
      state.dashElapsed = 0;
      state.dashDuration = 0.145;
      state.mode = 'snap-dash';
      effects.onPlayZip();
      effects.onSpawnSmoke(
        state.posX,
        state.posY,
        state.targetX - state.posX,
        state.targetY - state.posY,
        Math.pow(2.05, clamp(state.posZ, -1, 1.15)),
        'dash',
      );
    }
  } else if (state.mode === 'snap-dash') {
    isDashMotion = true;
    const p = advanceEasedDash(
      state,
      dt,
      (v) => 1 - Math.pow(1 - v, 4) + Math.sin(v * Math.PI) * 0.04,
    );
    state.targetGazeYaw = clamp(state.velX / 220, -1, 1);
    state.targetGazePitch = clamp(state.velY / 240, -0.5, 0.5);

    if (p >= 1) {
      effects.onSpawnSmoke(
        state.posX,
        state.posY + 14,
        -state.velX,
        -state.velY,
        Math.pow(2.05, clamp(state.posZ, -1, 1.15)),
        'brake',
      );
      state.velX *= 0.24;
      state.velY *= 0.24;
      state.velZ *= 0.24;
      state.mode = 'remote-pause';
      state.modeTimer = stripBounds ? 1.1 + Math.random() * 1.0 : 2.4 + Math.random() * 1.0;
      if (state.bubbleTimer <= 0 && Math.random() < 0.85) {
        effects.onSpawnBubble('idle');
      }
    }
  } else if (state.mode === 'remote-pause') {
    state.modeTimer -= dt;
    const damp = Math.pow(0.05, dt);
    state.velX *= damp;
    state.velY *= damp;
    state.velZ *= damp;
    state.posX += state.velX * dt;
    state.posY += state.velY * dt;
    state.posZ += state.velZ * dt;

    advanceGazeStep(state, dt, true, effects.onPlayBounce);

    if (state.modeTimer <= 0) {
      state.returningBurstFired = false;
      state.mode = 'returning';
    }
  } else if (state.mode === 'spoof-prep') {
    state.modeTimer -= dt;
    state.posZ = lerp(state.posZ, -0.58, Math.min(1, dt * 11));
    state.posY += 18 * dt;
    state.targetGazeYaw = 0;
    state.targetGazePitch = -0.15;

    if (state.modeTimer <= 0) {
      state.dashFromX = state.posX;
      state.dashFromY = state.posY;
      state.dashFromZ = state.posZ;
      state.dashElapsed = 0;
      state.dashDuration = 0.16;
      state.mode = 'spoof-lunge';
      effects.onPlaySpoofLunge();
      effects.onSpawnSmoke(state.posX, state.posY, 0, -1, 0.85, 'spoof');
    }
  } else if (state.mode === 'spoof-lunge') {
    isDashMotion = true;
    isSpoofClose = true;
    const p = advanceEasedDash(
      state,
      dt,
      (v) => 1 - Math.pow(1 - v, 4) + Math.sin(v * Math.PI) * 0.06,
    );
    state.targetGazeYaw = 0;
    state.targetGazePitch = 0.06;

    if (p >= 1) {
      state.velX *= 0.15;
      state.velY *= 0.15;
      state.velZ = 1.4;
      state.mode = 'spoof-hold';
      state.modeTimer = 1.35;
      effects.onSpawnSmoke(state.posX, state.posY + 18, 0, 1, 1.45, 'spoof');
      effects.onSpawnBubble('spoof');
    }
  } else if (state.mode === 'spoof-hold') {
    isSpoofClose = true;
    state.modeTimer -= dt;
    state.velZ += ((state.targetZ - state.posZ) * 35 - state.velZ * 7) * dt;
    state.posZ += state.velZ * dt;
    state.targetGazeYaw = Math.sin(elapsed * 8) * 0.22;
    state.targetGazePitch = 0.04;

    if (state.modeTimer <= 0) {
      effects.onClearBubble();
      state.dashFromX = state.posX;
      state.dashFromY = state.posY;
      state.dashFromZ = state.posZ;
      state.targetX = state.anchorX;
      state.targetY = state.anchorY;
      state.targetZ = 0;
      state.dashElapsed = 0;
      state.dashDuration = 0.2;
      state.mode = 'spoof-retreat';
      effects.onPlayZip();
      effects.onSpawnSmoke(
        state.posX,
        state.posY,
        state.targetX - state.posX,
        state.targetY - state.posY,
        1.25,
        'dash',
      );
    }
  } else if (state.mode === 'spoof-retreat') {
    isDashMotion = true;
    const p = advanceEasedDash(state, dt, (v) => 1 - Math.pow(1 - v, 3));
    if (p >= 1) {
      state.velX *= 0.2;
      state.velY *= 0.2;
      state.velZ = 0;
      state.mode = 'home-idle';
      state.modeTimer = 1.8 + Math.random() * 1.4;
      state.idleBubbleCooldown = 2.2;
    }
  }

  return { isSpoofClose, isDashMotion };
}
