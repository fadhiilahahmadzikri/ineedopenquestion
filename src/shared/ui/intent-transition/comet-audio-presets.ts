import type { CometSfxCueKey } from './types';

export type PopWoodStep =
  | {
      kind: 'wood';
      offset: number;
      freq: number;
      duration: number;
      gain: number;
      air: number;
    }
  | {
      kind: 'pop';
      offset: number;
      f0: number;
      f1: number;
      duration: number;
      gain: number;
      air: number;
      type?: OscillatorType;
    }
  | {
      kind: 'bell';
      offset: number;
      freq: number;
      duration: number;
      gain: number;
      air: number;
      ratio?: number;
      overtoneGain?: number;
      attack?: number;
    }
  | {
      kind: 'air';
      offset: number;
      duration: number;
      f0: number;
      f1: number;
      q: number;
      gain: number;
      filterType?: BiquadFilterType;
    };

export const POP_WOOD_BUTTON_POP_STEPS: readonly PopWoodStep[] = [
  { kind: 'wood', offset: 0, freq: 523.25, duration: 0.11, gain: 0.2, air: 0.12 },
  { kind: 'pop', offset: 0.035, f0: 640, f1: 960, duration: 0.075, gain: 0.13, air: 0.1 },
];

export const POP_WOOD_CUE_STEPS: Record<CometSfxCueKey, readonly PopWoodStep[]> = {
  launch: [
    { kind: 'air', offset: 0, duration: 0.26, f0: 260, f1: 1450, q: 1.3, gain: 0.17 },
    { kind: 'pop', offset: 0.02, f0: 260, f1: 580, duration: 0.12, gain: 0.19, air: 0.1 },
    { kind: 'wood', offset: 0.12, freq: 523.25, duration: 0.15, gain: 0.22, air: 0.16 },
  ],
  hover: [
    { kind: 'wood', offset: 0, freq: 783.99, duration: 0.13, gain: 0.17, air: 0.15 },
    { kind: 'wood', offset: 0.085, freq: 880.0, duration: 0.14, gain: 0.16, air: 0.15 },
  ],
  blink: [
    { kind: 'pop', offset: 0, f0: 980, f1: 1460, duration: 0.055, gain: 0.11, air: 0.08 },
  ],
  dip: [
    { kind: 'pop', offset: 0, f0: 440, f1: 210, duration: 0.125, gain: 0.21, air: 0.05 },
  ],
  boost: [
    { kind: 'pop', offset: 0, f0: 190, f1: 62, duration: 0.18, gain: 0.27, air: 0 },
    { kind: 'air', offset: 0, duration: 0.36, f0: 340, f1: 2900, q: 1.6, gain: 0.22 },
    { kind: 'wood', offset: 0.05, freq: 523.25, duration: 0.13, gain: 0.19, air: 0.12 },
    { kind: 'wood', offset: 0.12, freq: 659.25, duration: 0.13, gain: 0.19, air: 0.12 },
    { kind: 'wood', offset: 0.19, freq: 783.99, duration: 0.15, gain: 0.2, air: 0.16 },
  ],
  reveal: [
    {
      kind: 'air',
      offset: 0,
      duration: 0.42,
      f0: 1450,
      f1: 340,
      q: 0.85,
      gain: 0.15,
      filterType: 'lowpass',
    },
    { kind: 'wood', offset: 0.06, freq: 783.99, duration: 0.16, gain: 0.21, air: 0.18 },
    { kind: 'wood', offset: 0.15, freq: 1046.5, duration: 0.28, gain: 0.25, air: 0.24 },
    { kind: 'bell', offset: 0.15, freq: 1567.98, duration: 0.26, gain: 0.085, air: 0.25 },
  ],
};
