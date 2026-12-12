import type { MascotVowel } from '@/shared/config';
import type { GhostEmotion } from './viseme';

interface ToneOptions {
  type?: OscillatorType;
  startFreq: number;
  endFreq?: number;
  duration: number;
  volume?: number;
  filterFreq?: number;
}

export interface RetroSoundEngine {
  unlock: () => void;
  markUserGesture: () => void;
  playTypographicKey: (enabled: boolean, ch?: string, charIndex?: number, emotion?: GhostEmotion) => void;
  playVowelSample: (enabled: boolean, vowel: MascotVowel, emotion?: GhostEmotion) => void;
  playGhostPhase: (enabled: boolean, isReappear?: boolean) => void;
  playBubblePop: (enabled: boolean) => void;
  playJellyBounce: (enabled: boolean, intensity?: number) => void;
  playSpoofLunge: (enabled: boolean) => void;
  playZipDash: (enabled: boolean) => void;
}

const VOWEL_PITCH: Readonly<Record<string, number>> = { A: 520, I: 690, U: 410, E: 600, O: 455 };
const VOWEL_FORMANT: Readonly<Record<string, number>> = {
  A: 1200,
  I: 2200,
  U: 780,
  E: 1800,
  O: 920,
};
const PENTATONIC = [470, 525, 590, 650, 560] as const;

export function createRetroSoundEngine(): RetroSoundEngine {
  let audioCtx: AudioContext | null = null;
  let userActivated = false;

  const ensureContext = (allowCreate: boolean): AudioContext | null => {
    try {
      if (typeof window === 'undefined') return null;
      if (!userActivated) return null;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      if (!audioCtx && allowCreate) audioCtx = new AudioCtx();
      if (!audioCtx) return null;
      if (audioCtx.state === 'suspended') {
        void audioCtx.resume().catch(() => {});
      }
      return audioCtx.state === 'running' ? audioCtx : null;
    } catch {
      return null;
    }
  };

  const playTone = (
    enabled: boolean,
    { type = 'square', startFreq, endFreq, duration, volume = 0.05, filterFreq = 0 }: ToneOptions,
  ): void => {
    if (!enabled) return;
    const ctx = ensureContext(false);
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(40, startFreq), now);
      if (endFreq && endFreq !== startFreq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.009);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      if (filterFreq > 0) {
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(filterFreq, now);
        filter.Q.setValueAtTime(2.0, now);
        osc.connect(filter);
        filter.connect(gain);
      } else {
        osc.connect(gain);
      }

      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.025);
    } catch {
      // Ignore blocked browser audio graph transitions
    }
  };

  return {
    markUserGesture() {
      userActivated = true;
      ensureContext(true);
    },
    unlock() {
      userActivated = true;
      ensureContext(true);
    },
    playTypographicKey(enabled, ch = 'a', charIndex = 0, emotion = 'happy') {
      if (!enabled || !ch || ch === ' ') return;
      const upper = ch.toUpperCase();
      const isPunct = ch === '!' || ch === '?' || ch === '.';
      const vPitch = VOWEL_PITCH[upper];
      let baseF = vPitch ?? PENTATONIC[charIndex % PENTATONIC.length] ?? 525;
      let oscType: OscillatorType = vPitch ? 'triangle' : 'square';
      let dur = vPitch ? 0.056 : 0.036;
      let vol = vPitch ? 0.032 : 0.02;

      if (ch === '!') {
        baseF = 780;
        oscType = 'square';
        dur = 0.07;
        vol = 0.032;
      } else if (ch === '?') {
        baseF = 540;
        oscType = 'triangle';
        dur = 0.085;
        vol = 0.03;
      } else if (ch === '.') {
        baseF = 340;
        oscType = 'sine';
        dur = 0.038;
        vol = 0.018;
      }

      if (emotion === 'angry') {
        baseF *= 0.74;
        oscType = 'sawtooth';
        dur = 0.062;
        vol = 0.03;
      } else if (emotion === 'dark') {
        baseF *= 0.56;
        oscType = 'triangle';
        dur = 0.088;
        vol = 0.035;
      } else if (emotion === 'sleepy') {
        baseF *= 0.68;
        oscType = 'sine';
        dur = 0.085;
        vol = 0.028;
      }

      const endF = ch === '?' ? baseF * 1.32 : isPunct ? baseF * 0.82 : baseF * 0.94;
      playTone(enabled, {
        type: oscType,
        startFreq: baseF,
        endFreq: endF,
        duration: dur,
        volume: vol,
        filterFreq: VOWEL_FORMANT[upper] ?? 0,
      });
    },
    playVowelSample(enabled, vowel, emotion = 'happy') {
      const pitchMap: Record<MascotVowel, number> = { A: 480, I: 650, U: 390, E: 575, O: 435 };
      const formantMap: Record<MascotVowel, number> = { A: 1120, I: 2300, U: 740, E: 1850, O: 880 };
      const mult =
        emotion === 'angry' ? 0.78 : emotion === 'dark' ? 0.58 : emotion === 'sleepy' ? 0.72 : 1.0;
      playTone(enabled, {
        type: emotion === 'angry' ? 'sawtooth' : 'triangle',
        startFreq: pitchMap[vowel] * mult,
        endFreq: pitchMap[vowel] * mult * 1.08,
        duration: 0.19,
        volume: 0.055,
        filterFreq: formantMap[vowel],
      });
    },
    playGhostPhase(enabled, isReappear = false) {
      if (!enabled) return;
      const ctx = ensureContext(false);
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        const duration = isReappear ? 0.26 : 0.22;
        const bufferSize = Math.floor(ctx.sampleRate * duration);
        const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const output = noiseBuffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          const env = isReappear
            ? Math.sin((i / bufferSize) * Math.PI)
            : Math.pow(1 - i / bufferSize, 1.5);
          output[i] = (Math.random() * 2 - 1) * env;
        }
        const noise = ctx.createBufferSource();
        noise.buffer = noiseBuffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.Q.setValueAtTime(1.6, now);
        filter.frequency.setValueAtTime(isReappear ? 520 : 1100, now);
        filter.frequency.exponentialRampToValueAtTime(isReappear ? 1180 : 340, now + duration);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(isReappear ? 0.055 : 0.048, now + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        noise.start(now);
        noise.stop(now + duration + 0.02);

        playTone(true, {
          type: 'sine',
          startFreq: isReappear ? 360 : 540,
          endFreq: isReappear ? 640 : 280,
          duration: 0.16,
          volume: 0.026,
        });
      } catch {
        // Ignore audio context errors
      }
    },
    playBubblePop(enabled) {
      playTone(enabled, {
        type: 'triangle',
        startFreq: 320,
        endFreq: 740,
        duration: 0.095,
        volume: 0.048,
      });
    },
    playJellyBounce(enabled, intensity = 1) {
      playTone(enabled, {
        type: 'sine',
        startFreq: 270 * intensity,
        endFreq: 520 * intensity,
        duration: 0.125,
        volume: 0.042,
      });
    },
    playSpoofLunge(enabled) {
      if (!enabled) return;
      playTone(true, {
        type: 'square',
        startFreq: 190,
        endFreq: 860,
        duration: 0.15,
        volume: 0.065,
      });
      setTimeout(() => {
        playTone(true, {
          type: 'triangle',
          startFreq: 760,
          endFreq: 520,
          duration: 0.14,
          volume: 0.05,
        });
      }, 65);
    },
    playZipDash(enabled) {
      playTone(enabled, {
        type: 'sawtooth',
        startFreq: 340,
        endFreq: 1020,
        duration: 0.09,
        volume: 0.028,
      });
    },
  };
}
