export type LevelSample = {
  rms: number;
  bars: number[];
};

const BAR_COUNT = 24;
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
  const loudnessBoost = Math.min(1.4, Math.max(0.65, 0.7 + rms * 4.5));

  const bars: number[] = [];
  for (let b = 0; b < BAR_COUNT; b++) {
    const fStart = SPEECH_MIN_HZ * Math.pow(ratio, b / BAR_COUNT);
    const fEnd = SPEECH_MIN_HZ * Math.pow(ratio, (b + 1) / BAR_COUNT);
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
    // Subtract faint room floor (~12/255) and shape perceptually for voice dynamics
    const rawNorm = Math.max(0, (blended - 12) / 243);
    const shaped = Math.min(1, Math.max(BASE_BAR_HEIGHT, Math.pow(rawNorm, 0.72) * loudnessBoost));

    const prev = prevBars?.[b] ?? BASE_BAR_HEIGHT;
    const alpha = shaped >= prev ? 0.65 : 0.28;
    const smoothed = prev + (shaped - prev) * alpha;
    bars.push(Number(smoothed.toFixed(4)));
  }

  return bars;
}

export class LevelMeter {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private rafId: number | null = null;
  private lastEmitAt = 0;
  private prevBars: number[] = [];

  start(stream: MediaStream, onSample: (sample: LevelSample) => void): void {
    const AudioCtx =
      typeof window !== 'undefined'
        ? window.AudioContext ??
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        : undefined;
    if (!AudioCtx) return;

    try {
      this.ctx = new AudioCtx();
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 2048;
      this.analyser.smoothingTimeConstant = 0.65;
      this.analyser.minDecibels = -85;
      this.analyser.maxDecibels = -18;
      this.source = this.ctx.createMediaStreamSource(stream);
      this.source.connect(this.analyser);

      const timeData = new Float32Array(this.analyser.fftSize);
      const freqData = new Uint8Array(this.analyser.frequencyBinCount);
      const sampleRate = this.ctx.sampleRate || 48000;
      const fftSize = this.analyser.fftSize;

      const loop = (now: number) => {
        if (!this.analyser) return;
        this.rafId = requestAnimationFrame(loop);
        if (this.ctx?.state === 'suspended') {
          void this.ctx.resume();
        }
        if (now - this.lastEmitAt < FRAME_INTERVAL_MS) return;
        this.lastEmitAt = now;

        this.analyser.getFloatTimeDomainData(timeData);
        let sumSq = 0;
        for (let i = 0; i < timeData.length; i++) {
          const sample = timeData[i] ?? 0;
          sumSq += sample * sample;
        }
        const rms = Math.sqrt(sumSq / timeData.length);

        this.analyser.getByteFrequencyData(freqData);
        const bars = computeSpeechSpectrumBars(freqData, sampleRate, fftSize, rms, this.prevBars);
        this.prevBars = bars;

        onSample({ rms, bars });
      };

      this.rafId = requestAnimationFrame(loop);
    } catch {
      // Non-fatal: audio recording continues even if AudioContext fails to attach.
    }
  }

  async stop(): Promise<void> {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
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
    this.prevBars = [];
  }
}
