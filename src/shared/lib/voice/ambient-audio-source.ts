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

export type VocalVisemeKey = 'REST' | 'A' | 'I' | 'U' | 'E' | 'O';

export interface VocalFormantSample {
  viseme: VocalVisemeKey;
  energy: number;
}

/**
 * Maps live FFT frequency bins to 3 core human vocal formant bands -> A, I, U, E, O visemes.
 */
export function detectVocalFormantFromBins(
  freqData: Uint8Array,
  sampleRate: number,
  binCount: number,
): VocalFormantSample {
  if (binCount <= 0 || freqData.length === 0) {
    return { viseme: 'REST', energy: 0 };
  }
  const hzPerBin = Math.max(1, sampleRate / (binCount * 2));
  const avgBand = (minHz: number, maxHz: number): number => {
    const i0 = Math.max(0, Math.floor(minHz / hzPerBin));
    const i1 = Math.min(binCount - 1, freqData.length - 1, Math.ceil(maxHz / hzPerBin));
    if (i1 <= i0) return 0;
    let sum = 0;
    for (let i = i0; i <= i1; i++) {
      sum += freqData[i] ?? 0;
    }
    return sum / ((i1 - i0 + 1) * 255);
  };

  const lowBand = avgBand(180, 620);
  const midBand = avgBand(620, 1550);
  const highBand = avgBand(1550, 3400);
  const totalEnergy = Math.min(1, Math.max(0, lowBand * 0.42 + midBand * 0.45 + highBand * 0.35));

  if (totalEnergy < 0.065) {
    return { viseme: 'REST', energy: 0 };
  }

  const normSum = lowBand + midBand + highBand + 0.0001;
  const rLow = lowBand / normSum;
  const rMid = midBand / normSum;
  const rHigh = highBand / normSum;

  let viseme: VocalVisemeKey = 'O';
  if (rHigh > 0.35 && highBand > midBand * 0.72) {
    viseme = rMid > 0.3 ? 'E' : 'I';
  } else if (rLow > 0.49 && midBand < lowBand * 0.78) {
    viseme = totalEnergy > 0.28 ? 'O' : 'U';
  } else if (rMid >= rLow * 0.85 && totalEnergy > 0.24) {
    viseme = 'A';
  } else if (rHigh > 0.25) {
    viseme = 'E';
  }

  return {
    viseme,
    energy: Math.min(1, Math.max(0, totalEnergy * 2.1)),
  };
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

  sampleVocalFormants(): VocalFormantSample | null {
    if (!this.ctx || !this.analyser || !this.freqData || this.ctx.state === 'suspended') {
      return null;
    }
    this.analyser.getByteFrequencyData(this.freqData);
    return detectVocalFormantFromBins(
      this.freqData,
      this.ctx.sampleRate || 44100,
      this.analyser.frequencyBinCount,
    );
  }
}

export const ambientAudioSource = new AmbientAudioSource();
