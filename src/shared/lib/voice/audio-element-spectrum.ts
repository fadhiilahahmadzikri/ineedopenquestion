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
let sharedMediaCtx: AudioContext | null = null;
let gestureUnlockBound = false;

function getSharedMediaAudioContext(): AudioContext | null {
  if (sharedMediaCtx && sharedMediaCtx.state === 'closed') {
    sharedMediaCtx = null;
  }
  if (!sharedMediaCtx) {
    const AudioCtx = getAudioContextConstructor();
    if (!AudioCtx) return null;
    try {
      sharedMediaCtx = new AudioCtx();
    } catch {
      return null;
    }
  }

  if (typeof window !== 'undefined' && !gestureUnlockBound) {
    gestureUnlockBound = true;
    const handleUnlock = () => {
      if (sharedMediaCtx && sharedMediaCtx.state === 'suspended') {
        void sharedMediaCtx.resume().catch(() => {});
      }
    };
    window.addEventListener('pointerdown', handleUnlock, { passive: true });
    window.addEventListener('keydown', handleUnlock, { passive: true });
    window.addEventListener('touchstart', handleUnlock, { passive: true });
  }

  return sharedMediaCtx;
}

/**
 * Resumes the shared tab-level media `AudioContext` (should be called inside user gestures).
 */
export async function resumeSharedMediaAudioContext(): Promise<AudioContextState | null> {
  const ctx = getSharedMediaAudioContext();
  if (!ctx) return null;
  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      return ctx.state;
    }
  }
  return ctx.state;
}

function isMediaCorsSafe(audioEl: HTMLAudioElement): boolean {
  if (audioEl.crossOrigin === 'anonymous') return true;
  const rawSrc = (audioEl.currentSrc || audioEl.src || '').trim();
  if (!rawSrc) return false;
  if (rawSrc.startsWith('blob:') || rawSrc.startsWith('data:') || rawSrc.startsWith('/')) {
    return true;
  }
  if (typeof window === 'undefined') return false;
  try {
    return new URL(rawSrc, window.location.href).origin === window.location.origin;
  } catch {
    return false;
  }
}

/**
 * Attaches or retrieves a cached Web Audio `AnalyserNode` for `<audio>` using a single shared
 * tab `AudioContext`. Refuses to bind `createMediaElementSource` when suspended or untainted
 * cross-origin so audio output is never silently muted by Web Audio routing.
 */
export function attachAudioElementAnalyser(audioEl: HTMLAudioElement): AttachedAudioGraph | null {
  const existing = mediaGraphCache.get(audioEl);
  if (existing) {
    if (existing.ctx.state === 'suspended') {
      void existing.ctx.resume().catch(() => {});
      return null;
    }
    return existing.ctx.state === 'running' ? existing : null;
  }

  if (!isMediaCorsSafe(audioEl)) return null;

  const ctx = getSharedMediaAudioContext();
  if (!ctx) return null;

  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
    return null;
  }
  if (ctx.state !== 'running') return null;

  try {
    const analyser = ctx.createAnalyser();
    const source = ctx.createMediaElementSource(audioEl);
    source.connect(analyser);
    analyser.connect(ctx.destination);
    const graph: AttachedAudioGraph = { ctx, analyser, source };
    mediaGraphCache.set(audioEl, graph);
    return graph;
  } catch {
    return null;
  }
}

export function resetSharedMediaAudioContext(): void {
  sharedMediaCtx = null;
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
