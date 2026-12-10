export const FLUID_AMBIENT_LOBES = 11;
const DEFAULT_SENSITIVITY = 2.35;

// Balanced symmetric baseline so idle fluid motion lifts through the center without left-edge skew
const IDLE_SILHOUETTE = [
  0.16, 0.22, 0.28, 0.34, 0.42, 0.46, 0.40, 0.33, 0.26, 0.21, 0.17,
] as const;

function softSaturate(value: number, limit = 0.98): number {
  if (value <= 0) return 0;
  return limit * Math.tanh(value / limit);
}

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
    const normX = numBands > 1 ? i / (numBands - 1) : 0.5;
    const centerBell = Math.sin(normX * Math.PI);
    const phase = (normX * silhouetteLen + t * 0.72) % silhouetteLen;
    const idx0 = Math.floor(phase);
    const idx1 = (idx0 + 1) % silhouetteLen;
    const frac = phase - idx0;
    const s0 = IDLE_SILHOUETTE[idx0] ?? 0.24;
    const s1 = IDLE_SILHOUETTE[idx1] ?? 0.24;
    const glidingBase = s0 + (s1 - s0) * frac;

    const swell =
      Math.sin(t * 1.95 - i * 0.64) * 0.14 +
      Math.cos(t * 1.28 + i * 0.52) * 0.1 +
      Math.sin(t * 2.85 + i * 1.37) * 0.055;

    const val = Math.max(0.08, Math.min(0.84, glidingBase * (0.85 + centerBell * 0.32) + swell));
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
  // Computes core vocal bed across speech bins (~375 Hz..5.6 kHz) and distributes energy symmetrically with center elevation
  const startBin = 2;
  const endBin = Math.min(Math.max(startBin + numBands, 30), freqData.length);
  const span = Math.max(1, endBin - startBin);

  let formantSum = 0;
  const formantEnd = Math.min(endBin, startBin + 12);
  for (let b = startBin; b < formantEnd; b++) {
    formantSum += freqData[b] ?? 0;
  }
  const formantAvg = formantEnd > startBin ? formantSum / ((formantEnd - startBin) * 255) : 0;

  let totalEnergy = 0;
  for (let i = 0; i < numBands; i++) {
    const normX = numBands > 1 ? i / (numBands - 1) : 0.5;
    // Symmetrical center-folded mapping so fundamental vowel formants lift center lobes instead of hugging the left edge
    const foldedDist = Math.abs(normX * 2 - 1);
    const centerBell = Math.sin(normX * Math.PI);
    const foldedNext = Math.min(1, foldedDist + 1 / Math.max(2, numBands * 0.5));

    const b0 = Math.floor(startBin + Math.pow(foldedDist, 1.08) * span);
    const b1 = Math.max(b0 + 1, Math.floor(startBin + Math.pow(foldedNext, 1.08) * span));

    let sum = 0;
    let count = 0;
    for (let b = b0; b < b1 && b < freqData.length; b++) {
      sum += freqData[b] ?? 0;
      count += 1;
    }

    const localAvg = count > 0 ? sum / count / 255 : 0;
    const blended = localAvg * 0.66 + formantAvg * (0.28 + centerBell * 0.24);
    const weighted = blended * sensitivity * (0.9 + centerBell * 0.34);
    const shaped = softSaturate(Math.pow(Math.max(0, weighted), 0.78), 0.99);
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

      // Inject organic traveling wave turbulence so voiced speech undulates across the entire mesh
      let modulatedTotal = 0;
      for (let i = 0; i < numBands; i++) {
        const base = this.bands[i] ?? 0;
        const normX = numBands > 1 ? i / (numBands - 1) : 0.5;
        const centerWave = 0.88 + Math.sin(normX * Math.PI) * 0.24;
        const turbulence =
          Math.sin(t * 3.1 + i * 0.73) * (0.08 + liveEnergy * 0.14) +
          Math.cos(t * 2.15 - i * 1.19) * (0.06 + liveEnergy * 0.11);
        const modulated = softSaturate(Math.max(0.04, base * centerWave + turbulence), 0.99);
        this.bands[i] = modulated;
        modulatedTotal += modulated;
      }
      const modulatedEnergy = numBands > 0 ? modulatedTotal / numBands : liveEnergy;

      // Keep rolling ocean swells softly alive during silent pauses inside active prompt audio
      if (liveEnergy < 0.12) {
        const idleEnergy = sampleIdleFluidBands(numBands, t, this.idleBands);
        const silenceBlend = 1 - liveEnergy / 0.12;
        for (let i = 0; i < numBands; i++) {
          const liveVal = this.bands[i] ?? 0;
          const idleVal = (this.idleBands[i] ?? 0.2) * 0.78 * silenceBlend;
          this.bands[i] = Math.max(liveVal, idleVal);
        }
        return {
          bands: this.bands,
          energy: Math.max(modulatedEnergy, idleEnergy * 0.78 * silenceBlend),
          rawEnergy: liveEnergy,
          active: true,
        };
      }

      return {
        bands: this.bands,
        energy: modulatedEnergy,
        rawEnergy: liveEnergy,
        active: true,
      };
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
