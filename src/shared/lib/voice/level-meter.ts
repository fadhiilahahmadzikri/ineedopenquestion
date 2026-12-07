export type LevelSample = {
  rms: number;
  bars: number[];
};

const BAR_COUNT = 24;
const FRAME_INTERVAL_MS = 33; // ~30 fps cap

export class LevelMeter {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private rafId: number | null = null;
  private lastEmitAt = 0;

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
      this.analyser.fftSize = 1024;
      this.source = this.ctx.createMediaStreamSource(stream);
      this.source.connect(this.analyser);

      const timeData = new Float32Array(this.analyser.fftSize);
      const freqData = new Uint8Array(this.analyser.frequencyBinCount);

      const loop = (now: number) => {
        if (!this.analyser) return;
        this.rafId = requestAnimationFrame(loop);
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
        const step = Math.max(1, Math.floor(freqData.length / BAR_COUNT));
        const bars: number[] = [];
        for (let b = 0; b < BAR_COUNT; b++) {
          const val = freqData[b * step] ?? 0;
          bars.push(Math.min(1, Math.max(0.08, (val / 255) * 1.4)));
        }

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
  }
}
