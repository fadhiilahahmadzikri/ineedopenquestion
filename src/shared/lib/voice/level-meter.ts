export type LevelSample = {
  rms: number;
  bars: number[];
};

export const SPECTRUM_BAR_COUNT = 28;
const FRAME_INTERVAL_MS = 33; // ~30 fps sample cadence
const SPEECH_MIN_HZ = 85;
const SPEECH_MAX_HZ = 4000;
const BASE_BAR_HEIGHT = 0.06;

export function computeSpeechSpectrumBars(
  freqData: Uint8Array,
  sampleRate: number,
  fftSize: number,
  rms: number,
  prevBars?: number[],
): number[] {
  const binHz = Math.max(1, sampleRate / Math.max(1, fftSize));
  const maxBin = Math.max(1, freqData.length - 1);
  const ratio = SPEECH_MAX_HZ / SPEECH_MIN_HZ;
  const loudnessBoost = Math.min(1.45, Math.max(0.7, 0.72 + rms * 4.5));
  const half = SPECTRUM_BAR_COUNT / 2;

  // Compute 14 voice bands then mirror outwards from center for clear intonation silhouette.
  const halfBands: number[] = [];
  for (let i = 0; i < half; i++) {
    const fStart = SPEECH_MIN_HZ * Math.pow(ratio, i / half);
    const fEnd = SPEECH_MIN_HZ * Math.pow(ratio, (i + 1) / half);
    const binStart = Math.max(1, Math.min(maxBin, Math.floor(fStart / binHz)));
    const binEnd = Math.max(binStart, Math.min(maxBin, Math.ceil(fEnd / binHz)));

    let peak = 0;
    let sum = 0;
    const span = binEnd - binStart + 1;
    for (let k = binStart; k <= binEnd; k++) {
      const val = freqData[k] ?? 0;
      sum += val;
      if (val > peak) peak = val;
    }

    const blended = (sum / span) * 0.45 + peak * 0.55;
    const rawNorm = Math.max(0, (blended - 10) / 245);
    halfBands.push(Math.min(1, Math.max(BASE_BAR_HEIGHT, Math.pow(rawNorm, 0.72) * loudnessBoost)));
  }

  const bars: number[] = [];
  for (let b = 0; b < SPECTRUM_BAR_COUNT; b++) {
    const distFromCenter = b < half ? half - 1 - b : b - half;
    const target = halfBands[distFromCenter] ?? BASE_BAR_HEIGHT;
    const prev = prevBars?.[b] ?? BASE_BAR_HEIGHT;
    const alpha = target >= prev ? 0.65 : 0.28;
    const smoothed = prev + (target - prev) * alpha;
    bars.push(Number(smoothed.toFixed(4)));
  }

  return bars;
}

export function createSpeechAnalyserLoop(
  ctx: AudioContext,
  analyser: AnalyserNode,
  onSample: (sample: LevelSample) => void,
): () => void {
  analyser.fftSize = 2048;
  analyser.smoothingTimeConstant = 0.65;
  analyser.minDecibels = -85;
  analyser.maxDecibels = -18;

  const timeData = new Float32Array(analyser.fftSize);
  const freqData = new Uint8Array(analyser.frequencyBinCount);
  const sampleRate = ctx.sampleRate || 48000;
  const fftSize = analyser.fftSize;

  let rafId: number | null = null;
  let lastEmitAt = 0;
  let prevBars: number[] = [];
  let active = true;

  const loop = (now: number) => {
    if (!active) return;
    rafId = requestAnimationFrame(loop);
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    if (now - lastEmitAt < FRAME_INTERVAL_MS) return;
    lastEmitAt = now;

    analyser.getFloatTimeDomainData(timeData);
    let sumSq = 0;
    for (let i = 0; i < timeData.length; i++) {
      const sample = timeData[i] ?? 0;
      sumSq += sample * sample;
    }
    const rms = Math.sqrt(sumSq / timeData.length);

    analyser.getByteFrequencyData(freqData);
    const bars = computeSpeechSpectrumBars(freqData, sampleRate, fftSize, rms, prevBars);
    prevBars = bars;

    onSample({ rms, bars });
  };

  rafId = requestAnimationFrame(loop);

  return () => {
    active = false;
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  };
}

export function getAudioContextConstructor(): typeof AudioContext | undefined {
  if (typeof window === 'undefined') return undefined;
  return (
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  );
}

export class LevelMeter {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private stopLoop: (() => void) | null = null;

  start(stream: MediaStream, onSample: (sample: LevelSample) => void): void {
    const AudioCtx = getAudioContextConstructor();
    if (!AudioCtx) return;

    try {
      this.ctx = new AudioCtx();
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      this.analyser = this.ctx.createAnalyser();
      this.source = this.ctx.createMediaStreamSource(stream);
      this.source.connect(this.analyser);
      this.stopLoop = createSpeechAnalyserLoop(this.ctx, this.analyser, onSample);
    } catch {
      // Non-fatal: audio recording continues even if AudioContext fails to attach.
    }
  }

  async stop(): Promise<void> {
    this.stopLoop?.();
    this.stopLoop = null;
    try {
      this.source?.disconnect();
    } catch {}
    try {
      this.analyser?.disconnect();
    } catch {}
    if (this.ctx && this.ctx.state !== 'closed') {
      try {
        await this.ctx.close();
      } catch {}
    }
    this.source = null;
    this.analyser = null;
    this.ctx = null;
  }
}
