import { LIVE_STT_CONFIG, SPECTRUM_ANALYSER_CONFIG } from '@/shared/config';

export type LevelSample = {
  rms: number;
  bars: number[];
};

export type AudioFrameCallback = (samples: Float32Array, sampleRate: number, rms: number) => void;

export const SPECTRUM_BAR_COUNT = SPECTRUM_ANALYSER_CONFIG.BAR_COUNT;

export function computeSpectrumEnergy(bars: readonly number[]): number {
  if (bars.length === 0) return 0;
  const floor = SPECTRUM_ANALYSER_CONFIG.BASE_BAR_HEIGHT;
  const span = Math.max(0.01, 1 - floor);
  let sum = 0;
  let peak = 0;
  for (const val of bars) {
    const norm = Math.min(1, Math.max(0, (val - floor) / span));
    sum += norm;
    if (norm > peak) peak = norm;
  }
  const mean = sum / bars.length;
  return Math.min(1, peak * 0.55 + mean * 0.45);
}

export function computeSpeechSpectrumBars(
  freqData: Uint8Array,
  sampleRate: number,
  fftSize: number,
  rms: number,
  prevBars?: number[],
): number[] {
  const {
    SPEECH_MIN_HZ,
    SPEECH_MAX_HZ,
    BASE_BAR_HEIGHT,
    NOISE_FLOOR_BYTE,
    PEAK_WEIGHT,
    MEAN_WEIGHT,
    RESPONSE_GAMMA,
    RMS_FULL_SCALE,
    RMS_GAMMA,
    MIN_BOOST,
    MAX_BOOST,
    ATTACK_ALPHA,
    RELEASE_ALPHA,
  } = SPECTRUM_ANALYSER_CONFIG;

  const binHz = Math.max(1, sampleRate / Math.max(1, fftSize));
  const maxBin = Math.max(1, freqData.length - 1);
  const ratio = SPEECH_MAX_HZ / SPEECH_MIN_HZ;
  const rmsNorm = Math.min(1, Math.max(0, rms / RMS_FULL_SCALE));
  const loudnessBoost = Math.min(
    MAX_BOOST,
    MIN_BOOST + Math.pow(rmsNorm, RMS_GAMMA) * (MAX_BOOST - MIN_BOOST),
  );
  const half = SPECTRUM_BAR_COUNT / 2;
  const effectiveByteSpan = Math.max(1, 255 - NOISE_FLOOR_BYTE);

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

    const blended = (sum / span) * MEAN_WEIGHT + peak * PEAK_WEIGHT;
    const rawNorm = Math.max(0, (blended - NOISE_FLOOR_BYTE) / effectiveByteSpan);
    halfBands.push(
      Math.min(1, Math.max(BASE_BAR_HEIGHT, Math.pow(rawNorm, RESPONSE_GAMMA) * loudnessBoost)),
    );
  }

  const bars: number[] = [];
  for (let b = 0; b < SPECTRUM_BAR_COUNT; b++) {
    const distFromCenter = b < half ? half - 1 - b : b - half;
    const target = halfBands[distFromCenter] ?? BASE_BAR_HEIGHT;
    const prev = prevBars?.[b] ?? BASE_BAR_HEIGHT;
    const alpha = target >= prev ? ATTACK_ALPHA : RELEASE_ALPHA;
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
  analyser.fftSize = SPECTRUM_ANALYSER_CONFIG.FFT_SIZE;
  analyser.smoothingTimeConstant = SPECTRUM_ANALYSER_CONFIG.FFT_SMOOTHING;
  analyser.minDecibels = SPECTRUM_ANALYSER_CONFIG.MIN_DECIBELS;
  analyser.maxDecibels = SPECTRUM_ANALYSER_CONFIG.MAX_DECIBELS;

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
    if (now - lastEmitAt < SPECTRUM_ANALYSER_CONFIG.FRAME_INTERVAL_MS) return;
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
  private processor: ScriptProcessorNode | null = null;
  private silentGain: GainNode | null = null;
  private stopLoop: (() => void) | null = null;

  start(
    stream: MediaStream,
    onSample: (sample: LevelSample) => void,
    onAudioFrame?: AudioFrameCallback,
  ): void {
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

      if (onAudioFrame && typeof this.ctx.createScriptProcessor === 'function') {
        const sampleRate = this.ctx.sampleRate || 48000;
        this.processor = this.ctx.createScriptProcessor(
          LIVE_STT_CONFIG.SCRIPT_BUFFER_SIZE,
          1,
          1,
        );
        this.silentGain = this.ctx.createGain();
        this.silentGain.gain.value = 0;

        this.processor.onaudioprocess = (ev) => {
          const input = ev.inputBuffer.getChannelData(0);
          let sumSq = 0;
          for (let i = 0; i < input.length; i++) {
            const sample = input[i] ?? 0;
            sumSq += sample * sample;
          }
          const rms = input.length > 0 ? Math.sqrt(sumSq / input.length) : 0;
          onAudioFrame(input, sampleRate, rms);
        };

        this.source.connect(this.processor);
        this.processor.connect(this.silentGain);
        this.silentGain.connect(this.ctx.destination);
      }
    } catch {
      // Non-fatal: audio recording continues even if AudioContext fails to attach.
    }
  }

  async stop(): Promise<void> {
    this.stopLoop?.();
    this.stopLoop = null;
    if (this.processor) {
      this.processor.onaudioprocess = null;
      try {
        this.processor.disconnect();
      } catch {}
    }
    try {
      this.silentGain?.disconnect();
    } catch {}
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
    this.processor = null;
    this.silentGain = null;
    this.source = null;
    this.analyser = null;
    this.ctx = null;
  }
}
