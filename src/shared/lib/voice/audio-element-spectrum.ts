import {
  createSpeechAnalyserLoop,
  getAudioContextConstructor,
  type LevelSample,
} from './level-meter';

interface AttachedAudioGraph {
  ctx: AudioContext;
  analyser: AnalyserNode;
  source: MediaElementAudioSourceNode;
}

const mediaGraphCache = new WeakMap<HTMLAudioElement, AttachedAudioGraph>();

/** Attaches an agnostic FFT spectrum analyser to any `<audio>` element without duplicating media nodes. */
export class AudioElementSpectrum {
  private stopLoop: (() => void) | null = null;

  start(audioEl: HTMLAudioElement, onSample: (sample: LevelSample) => void): void {
    this.stop();
    const AudioCtx = getAudioContextConstructor();
    if (!AudioCtx) return;

    try {
      let graph = mediaGraphCache.get(audioEl);
      if (!graph) {
        const ctx = new AudioCtx();
        const analyser = ctx.createAnalyser();
        const source = ctx.createMediaElementSource(audioEl);
        source.connect(analyser);
        analyser.connect(ctx.destination);
        graph = { ctx, analyser, source };
        mediaGraphCache.set(audioEl, graph);
      }

      if (graph.ctx.state === 'suspended') {
        void graph.ctx.resume();
      }

      this.stopLoop = createSpeechAnalyserLoop(graph.ctx, graph.analyser, onSample);
    } catch {
      // Non-fatal: audio element still plays even if Web Audio graph is blocked.
    }
  }

  stop(): void {
    this.stopLoop?.();
    this.stopLoop = null;
  }
}
