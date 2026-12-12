import type { MascotStudioConfig } from '@/shared/config';
import {
  FLUID_AMBIENT_LOBES,
  ambientAudioSource,
  detectVocalFormantFromBins,
} from '@/shared/lib/voice';
import {
  BLUR_PIXEL_RATIO,
  FX_PIXEL_RATIO,
  type BubbleVariant,
  type ExternalGhostBubble,
  type RetroBubbleMeta,
} from './constants';
import type { GhostKinematicState } from './ghost-behavior-state';
import { resolveBubbleTailSide, type GhostFrameSpace } from './motion-helpers';
import {
  sampleExternalSubtitleViseme,
  type GhostEmotion,
  type MouthVisemeKey,
  type TimedVisemeSample,
} from './viseme';

export function resizeGhostOverlayCanvases(params: {
  space: GhostFrameSpace;
  fxCanvas: HTMLCanvasElement | null;
  blurCanvas: HTMLCanvasElement | null;
  eyeGlowCanvas: HTMLCanvasElement | null;
  eyeGlowCtx: CanvasRenderingContext2D | null;
}): void {
  const { space, fxCanvas, blurCanvas, eyeGlowCanvas, eyeGlowCtx } = params;
  if (fxCanvas) {
    fxCanvas.width = Math.max(1, Math.floor(space.vw / FX_PIXEL_RATIO));
    fxCanvas.height = Math.max(1, Math.floor(space.vh / FX_PIXEL_RATIO));
  }
  if (blurCanvas) {
    blurCanvas.width = Math.max(1, Math.floor(space.vw / BLUR_PIXEL_RATIO));
    blurCanvas.height = Math.max(1, Math.floor(space.vh / BLUR_PIXEL_RATIO));
  }
  if (eyeGlowCanvas) {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    eyeGlowCanvas.width = Math.max(1, Math.floor(space.vw * dpr));
    eyeGlowCanvas.height = Math.max(1, Math.floor(space.vh * dpr));
    if (eyeGlowCtx) {
      eyeGlowCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }
}

export function buildRuntimeBubbleMeta(params: {
  id: number;
  text: string;
  variant: BubbleVariant;
  emotion: GhostEmotion;
  studioConfig: MascotStudioConfig;
  posX: number;
  vw: number;
}): RetroBubbleMeta {
  const { id, text, variant, emotion, studioConfig, posX, vw } = params;
  return {
    id,
    text,
    variant,
    emotion,
    auraColor:
      emotion === 'angry' && studioConfig.angryAuraColor !== 'auto'
        ? studioConfig.angryAuraColor
        : studioConfig.auraColor,
    angryBubbleColor: studioConfig.angryBubbleColor,
    angryBubbleTextColor: studioConfig.angryBubbleTextColor,
    darkVoidColor: studioConfig.darkVoidColor,
    tailSide: resolveBubbleTailSide(posX, vw),
  };
}

export function pickNextBubbleMessage(
  pool: readonly string[],
  state: GhostKinematicState,
): string | null {
  if (pool.length === 0) return null;
  let idx = Math.floor(Math.random() * pool.length);
  if (pool.length > 1 && idx === state.lastMsgIdx) {
    idx = (idx + 1) % pool.length;
  }
  state.lastMsgIdx = idx;
  return pool[idx] ?? null;
}

export function sampleAudioAndSubtitles(params: {
  voiceReactive: boolean;
  elapsed: number;
  externalBubble?: ExternalGhostBubble | null;
  customAnalyser?: AnalyserNode | null;
  analyserBins: Uint8Array | null;
}): {
  analyserBins: Uint8Array | null;
  ambientEnergy: number;
  formantViseme: MouthVisemeKey | null;
  extAnalyserEnergy: number;
  subtitleSample: TimedVisemeSample | null;
} {
  const { voiceReactive, elapsed, externalBubble, customAnalyser } = params;
  let bins = params.analyserBins;

  const ambientEnergy =
    voiceReactive && ambientAudioSource.isActive()
      ? ambientAudioSource.sample(FLUID_AMBIENT_LOBES, elapsed).rawEnergy
      : 0;
  const audioFormant = voiceReactive ? ambientAudioSource.sampleVocalFormants() : null;

  let extAnalyserViseme: MouthVisemeKey | null = null;
  let extAnalyserEnergy = 0;
  if (customAnalyser) {
    if (!bins || bins.length !== customAnalyser.frequencyBinCount) {
      bins = new Uint8Array(customAnalyser.frequencyBinCount);
    }
    customAnalyser.getByteFrequencyData(bins as Uint8Array<ArrayBuffer>);
    const sample = detectVocalFormantFromBins(
      bins,
      customAnalyser.context?.sampleRate ?? 44_100,
      customAnalyser.frequencyBinCount,
    );
    extAnalyserEnergy = sample.energy;
    extAnalyserViseme = sample.viseme === 'REST' ? 'CLOSED' : sample.viseme;
  }

  const subtitleSample = externalBubble
    ? sampleExternalSubtitleViseme(
        externalBubble.words,
        externalBubble.currentTimeSec,
        externalBubble.cueStartSec,
        externalBubble.cueEndSec,
        externalBubble.text,
      )
    : null;

  const formantViseme: MouthVisemeKey | null =
    audioFormant && audioFormant.energy > 0.05
      ? audioFormant.viseme === 'REST'
        ? 'CLOSED'
        : audioFormant.viseme
      : extAnalyserViseme && extAnalyserEnergy > 0.05
        ? extAnalyserViseme
        : null;

  return {
    analyserBins: bins,
    ambientEnergy,
    formantViseme,
    extAnalyserEnergy,
    subtitleSample,
  };
}
