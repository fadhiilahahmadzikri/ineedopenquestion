import { getAudioContextConstructor } from './level-meter';

export type StudioCueKind = 'start' | 'pause' | 'resume' | 'stop' | 'saved' | 'error';

interface ToneStep {
  readonly freqHz: number;
  readonly startOffsetSec: number;
  readonly durationSec: number;
  readonly gain: number;
  readonly wave: OscillatorType;
}

const CUE_SEQUENCES: Record<StudioCueKind, readonly ToneStep[]> = {
  start: [
    { freqHz: 523.25, startOffsetSec: 0, durationSec: 0.06, gain: 0.08, wave: 'sine' },
    { freqHz: 659.25, startOffsetSec: 0.065, durationSec: 0.08, gain: 0.09, wave: 'sine' },
  ],
  pause: [{ freqHz: 440, startOffsetSec: 0, durationSec: 0.07, gain: 0.06, wave: 'sine' }],
  resume: [{ freqHz: 587.33, startOffsetSec: 0, durationSec: 0.07, gain: 0.07, wave: 'sine' }],
  stop: [
    { freqHz: 587.33, startOffsetSec: 0, durationSec: 0.055, gain: 0.07, wave: 'sine' },
    { freqHz: 440, startOffsetSec: 0.06, durationSec: 0.08, gain: 0.06, wave: 'sine' },
  ],
  saved: [
    { freqHz: 587.33, startOffsetSec: 0, durationSec: 0.06, gain: 0.07, wave: 'triangle' },
    { freqHz: 783.99, startOffsetSec: 0.065, durationSec: 0.1, gain: 0.08, wave: 'triangle' },
  ],
  error: [{ freqHz: 260, startOffsetSec: 0, durationSec: 0.14, gain: 0.07, wave: 'triangle' }],
};

/** Lightweight Web Audio synthesizer for subtle studio feedback cues with zero audio asset files. */
export class WebAudioCueSynth {
  private ctx: AudioContext | null = null;

  play(kind: StudioCueKind): void {
    const Ctor = getAudioContextConstructor();
    if (!Ctor) return;
    try {
      if (!this.ctx || this.ctx.state === 'closed') {
        this.ctx = new Ctor();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      const now = this.ctx.currentTime + 0.01;
      for (const step of CUE_SEQUENCES[kind]) {
        const osc = this.ctx.createOscillator();
        const amp = this.ctx.createGain();
        osc.type = step.wave;
        osc.frequency.setValueAtTime(step.freqHz, now + step.startOffsetSec);
        amp.gain.setValueAtTime(0.0001, now + step.startOffsetSec);
        amp.gain.exponentialRampToValueAtTime(step.gain, now + step.startOffsetSec + 0.012);
        amp.gain.exponentialRampToValueAtTime(
          0.0001,
          now + step.startOffsetSec + step.durationSec,
        );
        osc.connect(amp);
        amp.connect(this.ctx.destination);
        osc.start(now + step.startOffsetSec);
        osc.stop(now + step.startOffsetSec + step.durationSec + 0.015);
      }
    } catch {
      // Cue audio is strictly non-blocking when browser autoplay/context rules forbid it.
    }
  }

  dispose(): void {
    if (this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close().catch(() => {});
    }
    this.ctx = null;
  }
}
