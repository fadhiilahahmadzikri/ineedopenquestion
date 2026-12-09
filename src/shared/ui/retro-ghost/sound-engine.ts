import { clamp } from './palette';
import { charToVisemeKey, type GhostEmotion } from './viseme';

interface WebkitAudioWindow extends Window {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
}

interface ToneOptions {
  type?: OscillatorType;
  startFreq: number;
  endFreq?: number;
  duration: number;
  volume?: number;
  filterFreq?: number;
  detune?: number;
}

export interface RetroSoundEngine {
  unlock: () => void;
  playTypeBlip: (
    enabled: boolean,
    charOrIndex?: string | number,
    charIndex?: number,
    emotion?: GhostEmotion,
  ) => void;
  playBubblePop: (enabled: boolean) => void;
  playBounce: (enabled: boolean, intensity?: number) => void;
  playZip: (enabled: boolean) => void;
  playSpoofLunge: (enabled: boolean) => void;
  dispose: () => void;
}

const VOWEL_PITCH: Record<string, number> = {
  A: 530,
  I: 690,
  U: 430,
  E: 615,
  O: 475,
  CONS: 560,
  REST: 510,
};

const VOWEL_FORMANT: Record<string, number> = {
  A: 1150,
  I: 2200,
  U: 780,
  E: 1750,
  O: 920,
  CONS: 1450,
  REST: 1200,
};

/**
 * Self-contained Web Audio formant & cartoon SFX synthesizer.
 * Respects browser autoplay activation so idle page loads produce zero console warnings.
 */
export function createRetroSoundEngine(): RetroSoundEngine {
  let audioCtx: AudioContext | null = null;
  let userActivated = false;
  let lastTypeBlipAtMs = 0;

  const isActivated = (): boolean => {
    if (userActivated) return true;
    if (typeof navigator !== 'undefined' && navigator.userActivation?.hasBeenActive) {
      userActivated = true;
      return true;
    }
    return false;
  };

  const ensureContext = (allowCreate: boolean): AudioContext | null => {
    try {
      if (typeof window === 'undefined') return null;
      if (!allowCreate && !isActivated()) return null;
      const win = window as WebkitAudioWindow;
      const AudioCtx = win.AudioContext ?? win.webkitAudioContext;
      if (!AudioCtx) return null;
      const ctx = audioCtx ?? new AudioCtx();
      audioCtx = ctx;
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      return ctx;
    } catch {
      return null;
    }
  };

  const playTone = (
    enabled: boolean,
    {
      type = 'triangle',
      startFreq,
      endFreq,
      duration,
      volume = 0.04,
      filterFreq,
      detune = 0,
    }: ToneOptions,
  ): void => {
    if (!enabled) return;
    const ctx = ensureContext(false);
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type;
      osc.detune?.setValueAtTime?.(detune, now);
      osc.frequency.setValueAtTime(Math.max(40, startFreq), now);
      if (endFreq && endFreq !== startFreq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
      }

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.014, duration * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      if (filterFreq && typeof ctx.createBiquadFilter === 'function') {
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(filterFreq, now);
        filter.Q.setValueAtTime(2.6, now);
        osc.connect(filter);
        filter.connect(gain);
      } else {
        osc.connect(gain);
      }

      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.024);
    } catch {
      // Ignore autoplay errors until first user interaction unlocks AudioContext.
    }
  };

  return {
    unlock() {
      userActivated = true;
      ensureContext(true);
    },
    playTypeBlip(enabled, charOrIndex = '', charIndex = 0, emotion = 'happy') {
      if (!enabled) return;
      const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (nowMs - lastTypeBlipAtMs < 26) return;
      lastTypeBlipAtMs = nowMs;

      const ch = typeof charOrIndex === 'string' ? charOrIndex : '';
      const idx = typeof charOrIndex === 'number' ? charOrIndex : charIndex;
      if (ch === ' ') return;

      const viseme = charToVisemeKey(ch || 'a');
      let baseF = VOWEL_PITCH[viseme] ?? 540;
      let oscType: OscillatorType = 'triangle';
      let dur = 0.052;
      let vol = 0.032;

      if (emotion === 'sad') {
        baseF *= 0.84;
        oscType = 'sine';
        dur = 0.068;
        vol = 0.03;
      } else if (emotion === 'sleepy') {
        baseF *= 0.68;
        oscType = 'sine';
        dur = 0.08;
        vol = 0.025;
      } else if (emotion === 'surprised') {
        baseF *= 1.16;
        vol = 0.028;
      }

      const contour = Math.sin(idx * 0.9) * 26;
      const startFreq = baseF + contour;
      let endFreq = startFreq * 1.04;
      if (ch === '?') endFreq = startFreq * 1.38;
      else if (ch === '!') endFreq = startFreq * 1.26;
      else if (ch === '.') endFreq = startFreq * 0.86;

      playTone(enabled, {
        type: oscType,
        startFreq,
        endFreq,
        duration: dur,
        volume: vol,
        filterFreq: VOWEL_FORMANT[viseme] ?? 1300,
      });

      playTone(enabled, {
        type: 'square',
        startFreq: 1380 + (idx % 4) * 140,
        endFreq: 820,
        duration: 0.016,
        volume: 0.009,
      });
    },
    playBubblePop(enabled) {
      playTone(enabled, {
        type: 'triangle',
        startFreq: 320,
        endFreq: 740,
        duration: 0.095,
        volume: 0.045,
      });
    },
    playBounce(enabled, intensity = 1) {
      const s = clamp(intensity, 0.5, 1.5);
      playTone(enabled, {
        type: 'sine',
        startFreq: 240 * s,
        endFreq: 520 * s,
        duration: 0.145,
        volume: 0.04,
      });
    },
    playZip(enabled) {
      playTone(enabled, {
        type: 'triangle',
        startFreq: 210,
        endFreq: 690,
        duration: 0.135,
        volume: 0.034,
      });
    },
    playSpoofLunge(enabled) {
      if (!enabled) return;
      playTone(true, {
        type: 'triangle',
        startFreq: 200,
        endFreq: 810,
        duration: 0.175,
        volume: 0.055,
      });
      if (typeof window !== 'undefined') {
        window.setTimeout(() => {
          playTone(true, {
            type: 'square',
            startFreq: 760,
            endFreq: 480,
            duration: 0.145,
            volume: 0.036,
          });
        }, 130);
      }
    },
    dispose() {
      if (audioCtx && audioCtx.state !== 'closed') {
        void audioCtx.close().catch(() => {});
      }
      audioCtx = null;
      userActivated = false;
    },
  };
}
