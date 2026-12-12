import {
  MASCOT_EMOTIONS,
  type MascotEmotion,
  type MascotEmotionMode,
  type MascotEyeStyle,
  type MascotVowel,
} from '@/shared/config';
import type { TimedSrtWord } from '@/shared/lib/stt';

export type GhostEmotion = MascotEmotion;
export type GhostEmotionMode = MascotEmotionMode;
export type GhostEyeStyle = MascotEyeStyle;

export type MouthVisemeKey =
  | 'CLOSED'
  | 'SMILE_CLOSED'
  | 'HALF_OPEN'
  | 'A'
  | 'I'
  | 'U'
  | 'E'
  | 'O'
  | 'ANGRY_CLOSED'
  | 'SLEEPY_CLOSED'
  | 'DARK_IDLE';

export type VisemeKey = MouthVisemeKey;

export const EXTREME_INTERVIEW_EMOTION_POOL: readonly GhostEmotion[] = MASCOT_EMOTIONS;
export const INTERVIEW_EMOTION_POOL: readonly GhostEmotion[] = ['happy', 'wink', 'sleepy'];

export function charToMouthViseme(ch: string | undefined | null): MouthVisemeKey {
  if (!ch) return 'CLOSED';
  const upper = ch.toUpperCase();
  if (upper === 'A') return 'A';
  if (upper === 'I' || upper === 'Y') return 'I';
  if (upper === 'U' || upper === 'W') return 'U';
  if (upper === 'E') return 'E';
  if (upper === 'O') return 'O';
  if ('LNRSTZDHJCKGQ'.includes(upper)) return 'HALF_OPEN';
  return 'CLOSED';
}

export function pickFormantViseme(low: number, mid: number, high: number): MouthVisemeKey {
  if (low + mid + high < 0.08) return 'HALF_OPEN';
  if (low > mid * 1.15 && low > high * 1.2) return low > 0.45 ? 'O' : 'U';
  if (mid > high * 1.1) return mid > 0.48 ? 'A' : 'E';
  if (high > mid * 1.05) return 'I';
  return 'A';
}

export function analyzeAudioFreqData(
  freqData: Uint8Array,
  sampleRate = 44_100,
): { level: number; viseme: MouthVisemeKey } {
  const binCount = freqData.length;
  if (binCount === 0) return { level: 0, viseme: 'CLOSED' };

  const nyquist = sampleRate * 0.5;
  const hzPerBin = nyquist / binCount;

  const bandEnergy = (lowHz: number, highHz: number): number => {
    const startBin = Math.max(0, Math.floor(lowHz / hzPerBin));
    const endBin = Math.min(binCount - 1, Math.ceil(highHz / hzPerBin));
    if (endBin < startBin) return 0;
    let sum = 0;
    for (let i = startBin; i <= endBin; i++) {
      sum += freqData[i] ?? 0;
    }
    return sum / ((endBin - startBin + 1) * 255);
  };

  const f1Low = bandEnergy(220, 620);
  const f1Mid = bandEnergy(620, 1250);
  const f2Front = bandEnergy(1250, 2900);
  const sibilant = bandEnergy(3200, 6000);
  const level = Math.min(1, Math.max(f1Low, f1Mid, f2Front) * 2.1 + sibilant * 0.45);

  if (level <= 0.045) return { level: 0, viseme: 'CLOSED' };
  if (sibilant > 0.2 && f1Mid < 0.14) return { level, viseme: 'HALF_OPEN' };
  return { level, viseme: pickFormantViseme(f1Low, f1Mid, f2Front) };
}

export interface TimedVisemeSample {
  isActive: boolean;
  viseme: MouthVisemeKey;
  energy: number;
}

export function sampleExternalSubtitleViseme(
  words: readonly TimedSrtWord[] | undefined,
  currentTimeSec: number | undefined,
  cueStartSec: number | undefined,
  cueEndSec: number | undefined,
  fallbackText: string,
): TimedVisemeSample | null {
  if (currentTimeSec === undefined || !Number.isFinite(currentTimeSec)) return null;

  if (words && words.length > 0) {
    let activeWord: TimedSrtWord | null = null;
    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      if (!w) continue;
      if (currentTimeSec >= w.startSec && currentTimeSec <= w.endSec + 0.04) {
        activeWord = w;
        break;
      }
    }
    if (!activeWord) {
      return { isActive: false, viseme: 'CLOSED', energy: 0 };
    }
    const cleanChars = activeWord.text.replace(/[^a-zA-Z0-9]/g, '');
    if (cleanChars.length === 0) {
      return { isActive: false, viseme: 'CLOSED', energy: 0 };
    }
    const wordDuration = Math.max(0.08, activeWord.endSec - activeWord.startSec);
    const localProgress = Math.min(0.999, Math.max(0, (currentTimeSec - activeWord.startSec) / wordDuration));
    const ch = cleanChars[Math.floor(localProgress * cleanChars.length)] ?? 'A';
    const syllablePulse = Math.sin(localProgress * Math.PI);
    return {
      isActive: true,
      viseme: charToMouthViseme(ch),
      energy: 0.48 + syllablePulse * 0.48,
    };
  }

  if (cueStartSec === undefined || cueEndSec === undefined || cueEndSec <= cueStartSec) {
    return null;
  }
  if (currentTimeSec < cueStartSec || currentTimeSec > cueEndSec) {
    return { isActive: false, viseme: 'CLOSED', energy: 0 };
  }
  const cleanChars = fallbackText.replace(/[^a-zA-Z0-9]/g, '');
  if (cleanChars.length === 0) {
    return { isActive: false, viseme: 'CLOSED', energy: 0 };
  }
  const cueProgress = Math.min(0.999, Math.max(0, (currentTimeSec - cueStartSec) / (cueEndSec - cueStartSec)));
  const ch = cleanChars[Math.floor(cueProgress * cleanChars.length)] ?? 'A';
  return {
    isActive: true,
    viseme: charToMouthViseme(ch),
    energy: 0.55 + 0.35 * Math.abs(Math.sin(cueProgress * Math.PI * 3)),
  };
}

export function resolveGhostMouthViseme(params: {
  emotion: GhostEmotion;
  manualVowel?: MascotVowel | null;
  liveSpeechViseme?: MouthVisemeKey | null;
  timedSample?: TimedVisemeSample | null;
  typingAgeSec: number;
  lastTypedChar?: string;
  voiceLevel: number;
  talkEnergy: number;
  elapsed: number;
  isSpoofClose: boolean;
}): { viseme: MouthVisemeKey; mouthOpenEnergy: number } {
  const {
    emotion,
    manualVowel,
    liveSpeechViseme,
    timedSample,
    typingAgeSec,
    lastTypedChar,
    voiceLevel,
    talkEnergy,
    elapsed,
    isSpoofClose,
  } = params;

  if (manualVowel) {
    return { viseme: manualVowel, mouthOpenEnergy: 0.92 };
  }
  if (liveSpeechViseme && liveSpeechViseme !== 'CLOSED') {
    return { viseme: liveSpeechViseme, mouthOpenEnergy: Math.max(0.35, voiceLevel) };
  }
  if (timedSample?.isActive) {
    return { viseme: timedSample.viseme, mouthOpenEnergy: timedSample.energy };
  }
  if (isSpoofClose) {
    return { viseme: 'A', mouthOpenEnergy: 1 };
  }
  if (typingAgeSec < 0.24 && lastTypedChar) {
    const chViseme = charToMouthViseme(lastTypedChar);
    return {
      viseme: emotion === 'dark' && chViseme === 'CLOSED' ? 'HALF_OPEN' : chViseme,
      mouthOpenEnergy: 0.8,
    };
  }
  if (talkEnergy > 0.14 || voiceLevel > 0.08) {
    const cycle: readonly MouthVisemeKey[] = ['A', 'O', 'E', 'HALF_OPEN'];
    const idx = Math.floor(elapsed * 9) % cycle.length;
    return {
      viseme: cycle[idx] ?? 'HALF_OPEN',
      mouthOpenEnergy: Math.min(1, Math.max(voiceLevel, talkEnergy)),
    };
  }
  if (emotion === 'angry') return { viseme: 'ANGRY_CLOSED', mouthOpenEnergy: 0 };
  if (emotion === 'sleepy') return { viseme: 'SLEEPY_CLOSED', mouthOpenEnergy: 0 };
  if (emotion === 'dark') return { viseme: 'DARK_IDLE', mouthOpenEnergy: 0.2 };
  if (emotion === 'happy' || emotion === 'wink') return { viseme: 'SMILE_CLOSED', mouthOpenEnergy: 0 };
  return { viseme: 'CLOSED', mouthOpenEnergy: 0 };
}
