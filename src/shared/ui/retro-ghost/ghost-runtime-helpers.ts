import {
  MASCOT_HAND_POSES,
  type MascotHandPose,
  type MascotStudioConfig,
} from '@/shared/config';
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
  type RetroGhostCommand,
} from './constants';
import { spawnEtherealWake, type EtherealFxState } from './ethereal-fx-renderer';
import {
  triggerVanishWarp,
  type GhostKinematicState,
  type StepBehaviorEffects,
  type StripBoundsBox,
} from './ghost-behavior-stepper';
import type { SmoothFaceSnapshot } from './ghost-eye-overlay-renderer';
import { EYE_FX_CANVAS_PX } from './ghost-eye-overlay-renderer';
import { resolveBubbleTailSide, type GhostFrameSpace } from './motion-helpers';
import { clamp, lerp } from './palette';
import type { RetroSoundEngine } from './sound-engine';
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
  frontBatsCanvas?: HTMLCanvasElement | null;
  frontBatsCtx?: CanvasRenderingContext2D | null;
}): void {
  const { space, fxCanvas, blurCanvas, eyeGlowCanvas, frontBatsCanvas, frontBatsCtx } = params;
  if (fxCanvas) {
    fxCanvas.width = Math.max(1, Math.floor(space.vw / FX_PIXEL_RATIO));
    fxCanvas.height = Math.max(1, Math.floor(space.vh / FX_PIXEL_RATIO));
  }
  if (blurCanvas) {
    blurCanvas.width = Math.max(1, Math.floor(space.vw / BLUR_PIXEL_RATIO));
    blurCanvas.height = Math.max(1, Math.floor(space.vh / BLUR_PIXEL_RATIO));
  }
  if (eyeGlowCanvas) {
    if (eyeGlowCanvas.width !== EYE_FX_CANVAS_PX || eyeGlowCanvas.height !== EYE_FX_CANVAS_PX) {
      eyeGlowCanvas.width = EYE_FX_CANVAS_PX;
      eyeGlowCanvas.height = EYE_FX_CANVAS_PX;
    }
  }
  if (frontBatsCanvas) {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    frontBatsCanvas.width = Math.max(1, Math.floor(space.vw * dpr));
    frontBatsCanvas.height = Math.max(1, Math.floor(space.vh * dpr));
    if (frontBatsCtx) {
      frontBatsCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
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

export function createDefaultSmoothFaceSnapshot(): SmoothFaceSnapshot {
  return {
    faceCenterX: 64,
    faceCenterY: 42.4,
    gazeYaw: 0,
    gazePitch: 0,
    blinkScaleY: 1,
    faceOpacity: 1,
    emotion: 'happy',
  };
}

export function stepRuntimeVoiceInput(params: {
  voiceReactive: boolean;
  voiceLevel: number;
  smoothedVoice: number;
  isTyping: boolean;
  dt: number;
  elapsed: number;
  externalBubble?: ExternalGhostBubble | null;
  customAnalyser?: AnalyserNode | null;
  analyserBins: Uint8Array | null;
}): {
  analyserBins: Uint8Array | null;
  smoothedVoice: number;
  formantViseme: MouthVisemeKey | null;
  subtitleSample: TimedVisemeSample | null;
  isTalkingOrTyping: boolean;
} {
  const audioSample = sampleAudioAndSubtitles({
    voiceReactive: params.voiceReactive,
    elapsed: params.elapsed,
    externalBubble: params.externalBubble,
    customAnalyser: params.customAnalyser,
    analyserBins: params.analyserBins,
  });

  const targetVoice = clamp(
    Math.max(
      params.voiceLevel,
      audioSample.ambientEnergy,
      audioSample.extAnalyserEnergy,
      audioSample.subtitleSample?.energy ?? 0,
    ),
    0,
    1,
  );
  const smoothedVoice = lerp(
    params.smoothedVoice,
    targetVoice,
    Math.min(1, params.dt * (targetVoice > params.smoothedVoice ? 6.5 : 3.2)),
  );
  const isSpeakingAudio =
    audioSample.formantViseme !== null ||
    Boolean(audioSample.subtitleSample?.isActive) ||
    params.voiceLevel > 0.08;

  return {
    analyserBins: audioSample.analyserBins,
    smoothedVoice,
    formantViseme: audioSample.formantViseme,
    subtitleSample: audioSample.subtitleSample,
    isTalkingOrTyping: isSpeakingAudio || params.isTyping,
  };
}

export function createGhostRuntimeEffects(params: {
  soundEngine: RetroSoundEngine;
  fxState: EtherealFxState;
  getSoundEnabled: () => boolean;
  getMistDensity: () => number;
  onSpawnBubble: (variant?: BubbleVariant, explicitText?: string) => void;
  onClearBubble: () => void;
}): StepBehaviorEffects {
  return {
    onSpawnBubble: (variant) => params.onSpawnBubble(variant),
    onClearBubble: params.onClearBubble,
    onPlayZip: () => params.soundEngine.playZipDash(params.getSoundEnabled()),
    onPlayBounce: (intensity = 1) =>
      params.soundEngine.playJellyBounce(params.getSoundEnabled(), intensity),
    onPlayPhase: (isReappear) =>
      params.soundEngine.playGhostPhase(params.getSoundEnabled(), isReappear),
    onSpawnSmoke: (originX, originY, dirX, dirY, depthScale, mode) =>
      spawnEtherealWake({
        fxState: params.fxState,
        originX,
        originY,
        dirX,
        dirY,
        depthScale,
        mode,
        mistDensity: params.getMistDensity(),
      }),
  };
}

export function createGhostCommandHandler(params: {
  state: GhostKinematicState;
  soundEngine: RetroSoundEngine;
  effects: StepBehaviorEffects;
  getSoundEnabled: () => boolean;
  getPose: () => MascotHandPose;
  getSpaceSize: () => { vw: number; vh: number };
  getStripBounds: () => StripBoundsBox | null;
  spawnBubble: (variant: BubbleVariant, explicitText?: string) => void;
  onConfigPatch?: (patch: Partial<MascotStudioConfig>) => void;
}): (cmd: RetroGhostCommand) => void {
  return (cmd) => {
    params.soundEngine.markUserGesture();
    if (cmd.type === 'say') {
      params.spawnBubble('custom', cmd.text);
      params.state.dynSquash.impulse(-0.55);
    } else if (cmd.type === 'pose') {
      const concretePoses = MASCOT_HAND_POSES.filter((p) => p !== 'auto');
      const idx = concretePoses.indexOf(params.getPose() as (typeof concretePoses)[number]);
      const nextPose: MascotHandPose =
        cmd.pose ?? concretePoses[(Math.max(0, idx) + 1) % concretePoses.length]!;
      params.onConfigPatch?.({ pose: nextPose });
      params.state.dynSquash.impulse(0.65);
      params.soundEngine.playJellyBounce(params.getSoundEnabled(), 1.1);
    } else if (cmd.type === 'warp') {
      const { vw, vh } = params.getSpaceSize();
      triggerVanishWarp(params.state, vw, vh, params.effects, params.getStripBounds());
    }
  };
}
