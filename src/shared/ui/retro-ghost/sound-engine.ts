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
}

export interface RetroSoundEngine {
  unlock: () => void;
  playTypeBlip: (enabled: boolean, charIndex?: number) => void;
  playBubblePop: (enabled: boolean) => void;
  playBounce: (enabled: boolean) => void;
  playZip: (enabled: boolean) => void;
  playSpoofLunge: (enabled: boolean) => void;
  dispose: () => void;
}

const TYPE_NOTES = [520, 580, 640, 560, 620] as const;

/**
 * Self-contained Web Audio synthesizer for subtle retro chiptune effects.
 */
export function createRetroSoundEngine(): RetroSoundEngine {
  let audioCtx: AudioContext | null = null;

  const ensureContext = (): AudioContext | null => {
    try {
      if (typeof window === 'undefined') return null;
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
    { type = 'square', startFreq, endFreq, duration, volume = 0.05 }: ToneOptions,
  ): void => {
    if (!enabled) return;
    const ctx = ensureContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(startFreq, now);
      if (endFreq && endFreq !== startFreq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
      }

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Ignore autoplay errors until user gesture unlocks audio.
    }
  };

  return {
    unlock() {
      ensureContext();
    },
    playTypeBlip(enabled, charIndex = 0) {
      const f = TYPE_NOTES[charIndex % TYPE_NOTES.length] ?? 520;
      playTone(enabled, {
        type: 'square',
        startFreq: f,
        endFreq: f * 0.92,
        duration: 0.045,
        volume: 0.022,
      });
    },
    playBubblePop(enabled) {
      playTone(enabled, {
        type: 'triangle',
        startFreq: 340,
        endFreq: 690,
        duration: 0.095,
        volume: 0.045,
      });
    },
    playBounce(enabled) {
      playTone(enabled, {
        type: 'sine',
        startFreq: 310,
        endFreq: 540,
        duration: 0.13,
        volume: 0.04,
      });
    },
    playZip(enabled) {
      playTone(enabled, {
        type: 'sawtooth',
        startFreq: 260,
        endFreq: 860,
        duration: 0.12,
        volume: 0.032,
      });
    },
    playSpoofLunge(enabled) {
      if (!enabled) return;
      playTone(true, {
        type: 'triangle',
        startFreq: 210,
        endFreq: 760,
        duration: 0.17,
        volume: 0.06,
      });
      if (typeof window !== 'undefined') {
        window.setTimeout(() => {
          playTone(true, {
            type: 'square',
            startFreq: 760,
            endFreq: 490,
            duration: 0.15,
            volume: 0.045,
          });
        }, 135);
      }
    },
    dispose() {
      if (audioCtx && audioCtx.state !== 'closed') {
        void audioCtx.close().catch(() => {});
      }
      audioCtx = null;
    },
  };
}
