export type RgbNormalizedTuple = readonly [number, number, number];

export interface IntentTransitionPalette {
  id: 'comet-blue';
  label: string;
  skyDeep: RgbNormalizedTuple;
  skyMid: RgbNormalizedTuple;
  accent1: RgbNormalizedTuple;
  accent2: RgbNormalizedTuple;
  accent3: RgbNormalizedTuple;
  fallbackDeepHex: string;
  fallbackMidHex: string;
  fallbackGlowHex: string;
  fallbackAccentHex: string;
}

export const INTENT_TRANSITION_PALETTES = {
  'comet-blue': {
    id: 'comet-blue',
    label: 'Comet Blue',
    skyDeep: [0.04, 0.075, 0.23],
    skyMid: [0.075, 0.2, 0.46],
    accent1: [0.22, 0.96, 0.98],
    accent2: [0.09, 0.64, 0.98],
    accent3: [0.46, 0.26, 0.94],
    fallbackDeepHex: '#0A133B',
    fallbackMidHex: '#133375',
    fallbackGlowHex: '#38F5FA',
    fallbackAccentHex: '#17A3FA',
  },
} as const satisfies Record<string, IntentTransitionPalette>;

export type IntentTransitionPaletteId = keyof typeof INTENT_TRANSITION_PALETTES;

export const ACTIVE_INTENT_TRANSITION_PALETTE_ID: IntentTransitionPaletteId = 'comet-blue';

export const INTENT_TRANSITION_CONFIG = {
  DURATION_MS: 1600,
  REDUCED_MOTION_DURATION_MS: 280,
  SAFETY_TIMEOUT_SLACK_MS: 450,
  MIDPOINT_PROGRESS: 0.68,
  PHASE_2_PROGRESS: 0.36,
  PHASE_3_PROGRESS: 0.72,
  AUDIO_SFX_ENABLED: true,
  AUDIO_SFX_STYLE: 'pop-wood',
  AUDIO_MASTER_GAIN: 0.78,
  AUDIO_CUE_THRESHOLDS: {
    launch: 0.005,
    hover: 0.24,
    blink: 0.35,
    dip: 0.48,
    boost: 0.54,
    reveal: 0.7,
  },
  RIBBON_TRAIL_POINTS: 48,
  AMBIENT_PARTICLE_COUNT: 72,
  MAX_DYNAMIC_PARTICLES: 260,
  MAX_DPR: 1.5,
  COARSE_POINTER_MAX_DPR: 1.25,
  MIN_FRAME_INTERVAL_MS: 16,
  COARSE_FRAME_INTERVAL_MS: 22,
} as const;
