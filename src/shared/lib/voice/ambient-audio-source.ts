export const FLUID_AMBIENT_LOBES = 11;
const DEFAULT_SENSITIVITY = 1.6;

// Exact idle silhouette from designtaste.tsx
const IDLE_SILHOUETTE = [
  0.22, 0.08, 0.34, 0.12, 0.06, 0.31, 0.16, 0.52, 0.28, 0.26, 0.18,
] as const;

export interface AmbientSpectrumFrame {
  bands: Float32Array;
  energy: number;
  rawEnergy: number;
  active: boolean;
}

export function sampleIdleFluidBands(
  numBands: number,
  t: number,
  outBands: Float32Array,
): number {
  const silhouetteLen = IDLE_SILHOUETTE.length;
  let totalEnergy = 0;

  for (let i = 0; i < numBands; i++) {
    // Smoothly glide along the reference silhouette + opposing swells so ambient waves visibly drift even without audio
    const phase = ((i / Math.max(1, numBands - 1)) * silhouetteLen + t * 0.52) % silhouetteLen;
    const idx0 = Math.floor(phase);
    const idx1 = (idx0 + 1) % silhouetteLen;
    const frac = phase - idx0;
    const s0 = IDLE_SILHOUETTE[idx0] ?? 0.18;
    const s1 = IDLE_SILHOUETTE[idx1] ?? 0.18;
    const glidingBase = s0 + (s1 - s0) * frac;

    const swell =
      Math.sin(t * 1.7 - i * 0.58) * 0.125 +
      Math.cos(t * 1.08 + i * 0.44) * 0.085 +
      Math.sin(t * 2.35 + i * 1.12) * 0.035;

    const val = Math.max(0.06, Math.min(0.84, glidingBase + swell));
    outBands[i] = val;
    totalEnergy += val;
  }

  return numBands > 0 ? totalEnergy / numBands : 0;
}

export function sampleAnalyserVoiceBands(
  freqData: Uint8Array,
  numBands: number,
  sensitivity: number,
  outBands: Float32Array,
): number {
  // Maps core vocal range (bins 2..30 on fftSize=256, ~375 Hz..5.6 kHz) across the lobes
  const startBin = 2;
  const endBin = Math.min(Math.max(startBin + numBands, 30), freqData.length);
  const span = Math.max(1, endBin - startBin);

  let totalEnergy = 0;
  for (let i = 0; i < numBands; i++) {
    const r0 = Math.pow(i / numBands, 1.15);
    const r1 = Math.pow((i + 1) / numBands, 1.15);
    const b0 = Math.floor(startBin + r0 * span);
    const b1 = Math.max(b0 + 1, Math.floor(startBin + r1 * span));

    let sum = 0;
    let count = 0;
    for (let b = b0; b < b1 && b < freqData.length; b++) {
      sum += freqData[b] ?? 0;
      count += 1;
    }

    const normalized = count > 0 ? sum / count / 255 : 0;
    const shaped = Math.min(1, Math.pow(normalized * sensitivity, 0.85));
    outBands[i] = shaped;
    totalEnergy += shaped;
  }

  return numBands > 0 ? totalEnergy / numBands : 0;
}

/** Direct zero-re-render Web Audio AnalyserNode reference channel for FluidAmbientWave. */
export class AmbientAudioSource {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private freqData: Uint8Array<ArrayBuffer> | null = null;
  private bands = new Float32Array(FLUID_AMBIENT_LOBES).fill(0.18);
  private idleBands = new Float32Array(FLUID_AMBIENT_LOBES).fill(0.18);

  setActive(ctx: AudioContext, analyser: AnalyserNode): void {
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.82;
    // Set maxDecibels before minDecibels so Web Audio range invariants always hold
    analyser.maxDecibels = -22;
    analyser.minDecibels = -85;
    this.ctx = ctx;
    this.analyser = analyser;
    this.freqData = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
  }

  clear(analyser?: AnalyserNode | null): void {
    if (analyser && this.analyser && this.analyser !== analyser) {
      return;
    }
    this.ctx = null;
    this.analyser = null;
    this.freqData = null;
  }

  isActive(): boolean {
    return Boolean(this.ctx && this.analyser);
  }

  resumeIfSuspended(): void {
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
  }

  sample(
    numBands: number,
    t: number,
    sensitivity: number = DEFAULT_SENSITIVITY,
  ): AmbientSpectrumFrame {
    if (this.bands.length !== numBands) {
      this.bands = new Float32Array(numBands);
      this.idleBands = new Float32Array(numBands);
    }

    if (this.ctx && this.analyser && this.freqData) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
        const energy = sampleIdleFluidBands(numBands, t, this.bands);
        return { bands: this.bands, energy, rawEnergy: 0, active: false };
      }
      this.analyser.getByteFrequencyData(this.freqData);
      const liveEnergy = sampleAnalyserVoiceBands(this.freqData, numBands, sensitivity, this.bands);

      // Keep rolling ocean swells softly alive during silent pauses inside active prompt audio
      if (liveEnergy < 0.12) {
        const idleEnergy = sampleIdleFluidBands(numBands, t, this.idleBands);
        const silenceBlend = 1 - liveEnergy / 0.12;
        for (let i = 0; i < numBands; i++) {
          const liveVal = this.bands[i] ?? 0;
          const idleVal = (this.idleBands[i] ?? 0.16) * 0.72 * silenceBlend;
          this.bands[i] = Math.max(liveVal, idleVal);
        }
        return {
          bands: this.bands,
          energy: Math.max(liveEnergy, idleEnergy * 0.72 * silenceBlend),
          rawEnergy: liveEnergy,
          active: true,
        };
      }

      return { bands: this.bands, energy: liveEnergy, rawEnergy: liveEnergy, active: true };
    }

    const energy = sampleIdleFluidBands(numBands, t, this.bands);
    return { bands: this.bands, energy, rawEnergy: 0, active: false };
  }
}

export const ambientAudioSource = new AmbientAudioSource();
