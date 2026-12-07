import {
  createSpeechAnalyserLoop,
  getAudioContextConstructor,
  type LevelSample,
} from './level-meter';

export interface AttachedAudioGraph {
  ctx: AudioContext;
  analyser: AnalyserNode;
  source: MediaElementAudioSourceNode;
}

const mediaGraphCache = new WeakMap<HTMLAudioElement, AttachedAudioGraph>();

/** Attaches or retrieves a cached Web Audio AnalyserNode for any `<audio>` element. */
export function attachAudioElementAnalyser(audioEl: HTMLAudioElement): AttachedAudioGraph | null {
  const AudioCtx = getAudioContextConstructor();
  if (!AudioCtx) return null;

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
      void graph.ctx.resume().catch(() => {});
    }

    return graph;
  } catch {
    return null;
  }
}

/** Attaches an agnostic FFT spectrum analyser to any `<audio>` element without duplicating media nodes. */
export class AudioElementSpectrum {
  private stopLoop: (() => void) | null = null;

  start(audioEl: HTMLAudioElement, onSample: (sample: LevelSample) => void): void {
    this.stop();
    const graph = attachAudioElementAnalyser(audioEl);
    if (!graph) return;
    this.stopLoop = createSpeechAnalyserLoop(graph.ctx, graph.analyser, onSample);
  }

  stop(): void {
    this.stopLoop?.();
    this.stopLoop = null;
  }
}
