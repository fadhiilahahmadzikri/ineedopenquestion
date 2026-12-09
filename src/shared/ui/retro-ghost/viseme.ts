import type { ExternalGhostBubble } from './constants';
import { clamp, lerp } from './palette';

export type GhostEmotion = 'happy' | 'wink' | 'surprised' | 'sad' | 'sleepy';
export type GhostEmotionMode = 'auto' | GhostEmotion;
export type GhostEyeStyle = 'expressive' | 'legacy';

export type VisemeKey =
  | 'REST'
  | 'SMILE'
  | 'SAD'
  | 'SLEEPY'
  | 'SURPRISED'
  | 'A'
  | 'I'
  | 'U'
  | 'E'
  | 'O'
  | 'CONS';

export interface MouthShapeSpec {
  w: number;
  h: number;
  open: number;
  curve: number;
  round: number;
  tongue: number;
}

export interface MutableMouthShape {
  w: number;
  h: number;
  open: number;
  curve: number;
  round: number;
  tongue: number;
}

/**
 * Interview-safe autonomous emotion pool (explicitly excludes angry mood).
 */
export const INTERVIEW_EMOTION_POOL: readonly GhostEmotion[] = [
  'happy',
  'wink',
  'surprised',
  'sad',
  'sleepy',
] as const;

export const VISEME_SHAPES: Record<VisemeKey, MouthShapeSpec> = {
  REST: { w: 2.2, h: 0.75, open: 0.0, curve: 0.25, round: 0.4, tongue: 0.0 },
  SMILE: { w: 3.4, h: 1.5, open: 0.35, curve: 0.65, round: 0.3, tongue: 0.35 },
  SAD: { w: 3.3, h: 1.1, open: 0.08, curve: -0.95, round: 0.2, tongue: 0.0 },
  SLEEPY: { w: 2.3, h: 2.9, open: 0.72, curve: -0.1, round: 0.92, tongue: 0.45 },
  SURPRISED: { w: 2.9, h: 4.3, open: 0.92, curve: 0.0, round: 0.95, tongue: 0.55 },
  A: { w: 4.7, h: 4.8, open: 1.0, curve: 0.32, round: 0.68, tongue: 0.85 },
  I: { w: 5.5, h: 2.0, open: 0.68, curve: 0.52, round: 0.22, tongue: 0.45 },
  U: { w: 2.3, h: 2.5, open: 0.85, curve: 0.0, round: 1.0, tongue: 0.38 },
  E: { w: 4.9, h: 3.1, open: 0.82, curve: 0.38, round: 0.42, tongue: 0.65 },
  O: { w: 3.4, h: 4.6, open: 0.96, curve: -0.05, round: 0.96, tongue: 0.68 },
  CONS: { w: 3.0, h: 1.5, open: 0.42, curve: 0.15, round: 0.45, tongue: 0.22 },
} as const;

export function charToVisemeKey(ch?: string | null): VisemeKey {
  if (!ch) return 'REST';
  const c = ch.toLowerCase();
  if (c === 'a') return 'A';
  if (c === 'i' || c === 'y') return 'I';
  if (c === 'u' || c === 'w') return 'U';
  if (c === 'e') return 'E';
  if (c === 'o') return 'O';
  if ('bpmfv'.includes(c)) return 'REST';
  if (/[a-z0-9]/.test(c)) return 'CONS';
  if (c === '!' || c === '?') return 'O';
  return 'REST';
}

export function sampleExternalSubtitleViseme(
  bubble: ExternalGhostBubble,
): { viseme: VisemeKey; energy: number } | null {
  if (!bubble.words || bubble.words.length === 0 || bubble.currentTimeSec === undefined) {
    return null;
  }
  const t = bubble.currentTimeSec;
  const activeWord = bubble.words.find((w) => t >= w.startSec && t <= w.endSec + 0.12);
  if (!activeWord || !activeWord.text) return null;
  const duration = Math.max(0.08, activeWord.endSec - activeWord.startSec);
  const wordProgress = clamp((t - activeWord.startSec) / duration, 0, 0.999);
  const charIdx = Math.floor(wordProgress * activeWord.text.length);
  const ch = activeWord.text[charIdx] ?? activeWord.text[0];
  return {
    viseme: charToVisemeKey(ch),
    energy: 'aiueoAIUEO'.includes(ch ?? '') ? 0.78 : 0.45,
  };
}

export function stepMouthMorphState(
  mouthState: MutableMouthShape,
  params: {
    dt: number;
    elapsed: number;
    emotion: GhostEmotion;
    audioFormant: { viseme: VisemeKey; energy: number } | null;
    subtitleFormant: { viseme: VisemeKey; energy: number } | null;
    voiceLevel: number;
    typingViseme: VisemeKey;
    typingEnergy: number;
    isTyping: boolean;
    isSpeakingAudio: boolean;
  },
): void {
  let desiredVisemeKey: VisemeKey = 'REST';
  let talkEnergy = 0;

  if (params.audioFormant && params.audioFormant.energy > 0.05) {
    desiredVisemeKey = params.audioFormant.viseme;
    talkEnergy = params.audioFormant.energy;
  } else if (params.subtitleFormant && params.subtitleFormant.energy > 0.05) {
    desiredVisemeKey = params.subtitleFormant.viseme;
    talkEnergy = params.subtitleFormant.energy;
  } else if (params.voiceLevel > 0.08) {
    desiredVisemeKey = params.voiceLevel > 0.36 ? 'A' : 'O';
    talkEnergy = params.voiceLevel;
  } else if (params.isTyping) {
    desiredVisemeKey = params.typingViseme;
    talkEnergy = params.typingEnergy;
  } else if (params.emotion === 'happy' || params.emotion === 'wink') {
    desiredVisemeKey = 'SMILE';
  } else if (params.emotion === 'sad') {
    desiredVisemeKey = 'SAD';
  } else if (params.emotion === 'sleepy') {
    desiredVisemeKey = Math.sin(params.elapsed * 0.95) > 0.72 ? 'SLEEPY' : 'REST';
  } else if (params.emotion === 'surprised') {
    desiredVisemeKey = 'SURPRISED';
  }

  const targetShape = VISEME_SHAPES[desiredVisemeKey] ?? VISEME_SHAPES.REST;
  const mouthLerp = Math.min(1, params.dt * 24);
  const voiceAmpScale = params.isSpeakingAudio ? clamp(0.68 + talkEnergy * 0.62, 0.68, 1.3) : 1.0;

  mouthState.w = lerp(mouthState.w, targetShape.w * lerp(1, voiceAmpScale, 0.35), mouthLerp);
  mouthState.h = lerp(mouthState.h, targetShape.h * voiceAmpScale, mouthLerp);
  mouthState.open = lerp(mouthState.open, targetShape.open * voiceAmpScale, mouthLerp);
  mouthState.curve = lerp(mouthState.curve, targetShape.curve, mouthLerp);
  mouthState.round = lerp(mouthState.round, targetShape.round, mouthLerp);
  mouthState.tongue = lerp(mouthState.tongue, targetShape.tongue, mouthLerp);
}
