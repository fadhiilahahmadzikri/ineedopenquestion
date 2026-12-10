import type { AmbientSpectrumFrame } from './ambient-audio-source';
import type { FluidPointerState } from './fluid-wave-renderer';
import { FLUID_SOFT_SMOKE_CONFIG, type FluidCurveMode } from './fluid-webgl-shaders';

export interface FluidSimulationOptions {
  curveMode?: FluidCurveMode;
  smokeIntensity?: number;
  pointer?: FluidPointerState;
}

export interface FluidFrameUniforms {
  flowOffset: number;
  wispOffset: number;
  energy: number;
  smokeIntensity: number;
  curveModeBlend: number;
  currentVelocity: number;
  texData: Uint8Array;
}

/**
 * Encodes 15 simulated fluid lobes (`heights`, `thermalWake`, `upwardSurge`)
 * into a 64x1 RGBA byte texture using Hermite S-curve interpolation.
 */
export function encodeWaveTextureRgba(
  heights: Float32Array,
  thermalWake: Float32Array,
  upwardSurge: Float32Array,
  outBytes: Uint8Array,
): Uint8Array {
  const lobeCount = heights.length;
  const texWidth = Math.floor(outBytes.length / 4);
  const { MAX_HEIGHT, MAX_WAKE } = FLUID_SOFT_SMOKE_CONFIG.PHYSICS;

  for (let x = 0; x < texWidth; x++) {
    const u = texWidth > 1 ? x / (texWidth - 1) : 0;
    const lobePos = u * Math.max(0, lobeCount - 1);
    const i0 = Math.floor(lobePos);
    const i1 = Math.min(Math.max(0, lobeCount - 1), i0 + 1);
    const f = lobePos - i0;
    const s = f * f * (3 - 2 * f);

    const h0 = heights[i0] ?? 0;
    const h1 = heights[i1] ?? h0;
    const w0 = thermalWake[i0] ?? 0;
    const w1 = thermalWake[i1] ?? w0;
    const s0 = upwardSurge[i0] ?? 0;
    const s1 = upwardSurge[i1] ?? s0;

    const hVal = h0 + (h1 - h0) * s;
    const wVal = w0 + (w1 - w0) * s;
    const sVal = s0 + (s1 - s0) * s;

    const idx = x * 4;
    outBytes[idx] = Math.min(255, Math.max(0, Math.round((hVal / MAX_HEIGHT) * 255)));
    outBytes[idx + 1] = Math.min(255, Math.max(0, Math.round((wVal / MAX_WAKE) * 255)));
    outBytes[idx + 2] = Math.min(255, Math.max(0, Math.round(Math.min(1, sVal) * 255)));
    outBytes[idx + 3] = 255;
  }

  return outBytes;
}

/**
 * Critically-damped 15-lobe fluid spring field and strict monotonic upward velocity
 * integrator with boosted acceleration when voice/audio energy is detected.
 */
export class FluidWaveSimulation {
  private readonly lobeCount = FLUID_SOFT_SMOKE_CONFIG.LOBE_COUNT;
  private readonly heights = new Float32Array(FLUID_SOFT_SMOKE_CONFIG.LOBE_COUNT).fill(
    FLUID_SOFT_SMOKE_CONFIG.PHYSICS.INITIAL_HEIGHT,
  );
  private readonly velocities = new Float32Array(FLUID_SOFT_SMOKE_CONFIG.LOBE_COUNT).fill(0);
  private readonly thermalWake = new Float32Array(FLUID_SOFT_SMOKE_CONFIG.LOBE_COUNT).fill(
    FLUID_SOFT_SMOKE_CONFIG.PHYSICS.INITIAL_WAKE,
  );
  private readonly upwardSurge = new Float32Array(FLUID_SOFT_SMOKE_CONFIG.LOBE_COUNT).fill(0);
  private readonly texData = new Uint8Array(FLUID_SOFT_SMOKE_CONFIG.TEX_WIDTH * 4);

  private smoothEnergy: number = FLUID_SOFT_SMOKE_CONFIG.PHYSICS.INITIAL_HEIGHT;
  private smoothVoice = 0;
  private currentVelocity: number = FLUID_SOFT_SMOKE_CONFIG.VELOCITY.IDLE_BASE_SPEED;
  private flowOffset = 0;
  private wispOffset = 0;
  private curveModeBlend: number;

  constructor(initialCurveMode: FluidCurveMode = FLUID_SOFT_SMOKE_CONFIG.CURVE_MODE_DEFAULT) {
    this.curveModeBlend = initialCurveMode === 'bowl' ? 1 : 0;
  }

  step(
    dt: number,
    frame: AmbientSpectrumFrame,
    options: FluidSimulationOptions = {},
  ): FluidFrameUniforms {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    const P = FLUID_SOFT_SMOKE_CONFIG.PHYSICS;
    const V = FLUID_SOFT_SMOKE_CONFIG.VELOCITY;
    const pointer = options.pointer;
    const targetCurve = (options.curveMode ?? FLUID_SOFT_SMOKE_CONFIG.CURVE_MODE_DEFAULT) === 'bowl' ? 1 : 0;

    this.smoothEnergy += (frame.energy - this.smoothEnergy) * Math.min(1, safeDt * P.ENERGY_SMOOTH_RATE);
    this.curveModeBlend += (targetCurve - this.curveModeBlend) * Math.min(1, safeDt * P.CURVE_MORPH_RATE);

    let frameUpwardImpulse = 0;
    for (let i = 0; i < this.lobeCount; i++) {
      const normX = i / (this.lobeCount - 1);
      const bandValue = frame.bands[i] ?? frame.energy;
      let target = bandValue;

      if (pointer?.active) {
        const dist = Math.abs(normX - pointer.x);
        const ripple = Math.exp(-Math.pow(dist / P.POINTER_RADIUS, 2)) * P.POINTER_AMPLITUDE;
        target = Math.min(1.08, target + ripple);
      }

      const curHeight = this.heights[i] ?? P.INITIAL_HEIGHT;
      const force = (target - curHeight) * P.STIFFNESS;
      const left = i > 0 ? (this.heights[i - 1] ?? curHeight) : curHeight;
      const right = i < this.lobeCount - 1 ? (this.heights[i + 1] ?? curHeight) : curHeight;
      const neighborForce = ((left + right) * 0.5 - curHeight) * P.NEIGHBOR_COUPLING;

      const nextVel =
        ((this.velocities[i] ?? 0) + (force + neighborForce) * safeDt) * Math.exp(-P.DAMPING * safeDt);
      this.velocities[i] = nextVel;

      const nextHeight = Math.max(P.MIN_HEIGHT, Math.min(P.MAX_HEIGHT, curHeight + nextVel * safeDt));
      this.heights[i] = nextHeight;

      const posVel = Math.max(0, nextVel);
      frameUpwardImpulse += posVel;

      const surgeTarget = Math.min(1, posVel * P.SURGE_VEL_GAIN);
      const curSurge = this.upwardSurge[i] ?? 0;
      const surgeRate = surgeTarget > curSurge ? P.SURGE_ATTACK_RATE : P.SURGE_DECAY_RATE;
      this.upwardSurge[i] = curSurge + (surgeTarget - curSurge) * Math.min(1, safeDt * surgeRate);

      const wakeTarget = Math.max(nextHeight, bandValue * 1.06);
      const curWake = this.thermalWake[i] ?? P.INITIAL_WAKE;
      const wakeRate = wakeTarget > curWake ? P.WAKE_ATTACK_RATE : P.WAKE_DECAY_RATE;
      this.thermalWake[i] = curWake + (wakeTarget - curWake) * Math.min(1, safeDt * wakeRate);
    }

    const avgUpwardImpulse = frameUpwardImpulse / this.lobeCount;
    const voiceLevel = frame.active ? Math.max(0, frame.rawEnergy) : 0;
    this.smoothVoice += (voiceLevel - this.smoothVoice) * Math.min(1, safeDt * P.VOICE_SMOOTH_RATE);

    const hasActiveVoice = frame.active && (voiceLevel > 0.04 || this.smoothVoice > 0.03);
    const baseSpeed = hasActiveVoice ? V.ACTIVE_BASE_SPEED : V.IDLE_BASE_SPEED;
    const targetVelocity =
      baseSpeed +
      this.smoothEnergy * (hasActiveVoice ? V.VOICE_ENERGY_GAIN : V.IDLE_ENERGY_GAIN) +
      this.smoothVoice * V.VOICE_SURGE_GAIN +
      avgUpwardImpulse * (hasActiveVoice ? V.VOICE_IMPULSE_GAIN : V.IDLE_IMPULSE_GAIN);

    const velRate = targetVelocity > this.currentVelocity ? V.ATTACK_RATE : V.RELEASE_RATE;
    this.currentVelocity += (targetVelocity - this.currentVelocity) * Math.min(1, safeDt * velRate);

    this.flowOffset += this.currentVelocity * safeDt;
    this.wispOffset += (this.currentVelocity * V.WISP_RATE_MULTIPLIER + V.WISP_BASE_OFFSET) * safeDt;

    encodeWaveTextureRgba(this.heights, this.thermalWake, this.upwardSurge, this.texData);

    const baseSmoke = options.smokeIntensity ?? FLUID_SOFT_SMOKE_CONFIG.SMOKE_INTENSITY_DEFAULT;
    const effectiveSmoke = Math.min(
      V.MAX_SMOKE_INTENSITY,
      baseSmoke + this.smoothVoice * V.ACTIVE_SMOKE_SURGE_GAIN,
    );

    return {
      flowOffset: this.flowOffset,
      wispOffset: this.wispOffset,
      energy: this.smoothEnergy,
      smokeIntensity: effectiveSmoke,
      curveModeBlend: this.curveModeBlend,
      currentVelocity: this.currentVelocity,
      texData: this.texData,
    };
  }
}
