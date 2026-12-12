import type React from 'react';
import {
  DEFAULT_MASCOT_CONFIG,
  MASCOT_PHRASES,
  type MascotHandPose,
  type MascotStudioConfig,
  type MascotVowel,
} from '@/shared/config';
import type { TimedSrtWord } from '@/shared/lib/stt';
import type { GhostEmotion, GhostEyeStyle, MouthVisemeKey } from './viseme';

export const GRID_SIZE = 128;
export const HISTORY_FRAMES = 7;
export const FX_PIXEL_RATIO = 2;
export const BLUR_PIXEL_RATIO = 2;

export const GHOST_HEAD_CENTER_Y = 40;
export const GHOST_HEAD_R = 18.0;
export const GHOST_HEM_BASE_Y = 89;
export const GHOST_SHADOW_CY = 109;

export const DEFAULT_GHOST_COLOR = DEFAULT_MASCOT_CONFIG.color;
export const DEFAULT_FOG_COLOR = '#060911';
export const DEFAULT_DECOY_IDLE_TIMEOUT_MS = 1500;

export const DEFAULT_GHOST_SIZE = {
  mobile: 216,
  desktop: 244,
} as const;

export const BAYER_2X2: readonly [readonly [number, number], readonly [number, number]] = [
  [0.0, 0.5],
  [0.75, 0.25],
];

export interface GhostColorPreset {
  id: string;
  label: string;
  hex: string;
}

export const GHOST_COLOR_PRESETS: readonly GhostColorPreset[] = DEFAULT_MASCOT_CONFIG.palette.map(
  (hex, idx) => ({
    id: `preset-${idx + 1}`,
    label: `Warna ${idx + 1}`,
    hex,
  }),
);

export const DEFAULT_IDLE_MESSAGES = MASCOT_PHRASES.idleByEmotion.happy;
export const SPOOF_MESSAGES = MASCOT_PHRASES.spoofMessages;
export const EMOTION_IDLE_MESSAGES = MASCOT_PHRASES.idleByEmotion;

export interface GazeStep {
  yaw: number;
  pitch: number;
  hold: number;
}

export const GAZE_SEQUENCE: readonly GazeStep[] = [
  { yaw: 0.0, pitch: 0.0, hold: 1.8 },
  { yaw: -0.82, pitch: -0.05, hold: 1.9 },
  { yaw: 0.0, pitch: 0.04, hold: 1.3 },
  { yaw: 0.9, pitch: 0.06, hold: 2.0 },
  { yaw: 0.0, pitch: 0.0, hold: 1.4 },
  { yaw: -0.65, pitch: 0.08, hold: 1.7 },
];

export type BubbleVariant = 'idle' | 'spoof' | 'subtitle' | 'custom';
export type BubbleTailSide = 'center' | 'left' | 'right';
export type RetroGhostConfinement = 'viewport' | 'strip';
export type RetroGhostPositioning = 'viewport' | 'container';

export const BUBBLE_DIMENSIONS = {
  mobile: { width: 256, height: 116 },
  desktop: { width: 288, height: 128 },
} as const;

export interface ExternalGhostBubble {
  id: string | number;
  text: string;
  cueStartSec?: number;
  cueEndSec?: number;
  words?: readonly TimedSrtWord[];
  currentTimeSec?: number;
}

export interface RetroBubbleMeta {
  id: string | number;
  text: string;
  variant: BubbleVariant;
  emotion?: GhostEmotion;
  auraColor?: string;
  angryBubbleColor?: string;
  angryBubbleTextColor?: string;
  darkVoidColor?: string;
  tailSide: BubbleTailSide;
  cueStartSec?: number;
  cueEndSec?: number;
  words?: readonly TimedSrtWord[];
  currentTimeSec?: number;
}

export interface RetroGhostSize {
  mobile?: number;
  desktop?: number;
}

export type RetroGhostCommand =
  | { type: 'say'; text: string }
  | { type: 'pose'; pose?: MascotHandPose }
  | { type: 'warp' }
  | { type: 'spoof' };

export interface RetroGhostMascotProps {
  /** Base tint color override for standalone tests or specific surfaces. */
  color?: string;
  /** Ambient background color blended into distant depth fog. */
  fogColorHex?: string;
  /** Enables desktop mouse and mobile touch decoy chasing. */
  decoyEnabled?: boolean;
  /** Enables autonomous wandering while idle. */
  wanderEnabled?: boolean;
  /** Enables Web Audio retro sound effects (after user gesture unlock). */
  soundEnabled?: boolean;
  /** Enables retro speech bubbles when resting or roving. */
  enableBubble?: boolean;
  /** Configurable pixel canvas dimensions (CSS px) on mobile and desktop viewports. */
  size?: RetroGhostSize;
  /** Idle duration in ms before decoy chasing smoothly returns to home center. */
  decoyIdleTimeoutMs?: number;
  /** Spatial boundary behavior. */
  confinement?: RetroGhostConfinement;
  /** Positioning mode: fixed viewport layer or local relative container. */
  positioning?: RetroGhostPositioning;
  /** Optional element reference defining anchor / stage strip center. */
  anchorRef?: React.RefObject<HTMLElement | null>;
  /** Voice amplitude (0..1) while narrator audio or speech recognition is active. */
  voiceLevel?: number;
  /** Marks active voice state so mouth opens and eyes focus on listener. */
  voiceReactive?: boolean;
  /** When true, switches mascot into sleepy resting mood while waiting for audio unlock. */
  waitingSleep?: boolean;
  /** Controlled external speech bubble (e.g. synced narrator SRT transcript). */
  externalBubble?: ExternalGhostBubble | null;
  /** Overrides z-index elevation above active drawers and modals. */
  elevatedOverlay?: boolean;
  /** Accessible label on interactive ghost container. */
  ariaLabel?: string;
  /** Explicit eye style override. */
  eyeStyle?: GhostEyeStyle;
  /** Optional custom idle phrases overriding default studio phrases on this surface. */
  idleMessages?: readonly string[];
  /** Enables click/double-click face emotion reactions. */
  interactiveMood?: boolean;
  /** Optional Studio/live config override object (used in Maskot Studio preview). */
  configOverride?: Partial<MascotStudioConfig>;
  /** Optional Web Audio AnalyserNode for real-time vocal formant mouth animation. */
  audioAnalyserRef?: React.RefObject<AnalyserNode | null>;
  /** Ref populated with imperative trigger bridge for Studio actions (`say`/`pose`/`warp`/`spoof`). */
  externalCommandRef?: React.MutableRefObject<((command: RetroGhostCommand) => void) | null>;
  /** Held vowel mouth shape preview in Studio. */
  manualVowel?: MascotVowel | null;
  /** Callback reporting the active mouth viseme at 60fps for Studio badges. */
  onLiveViseme?: (viseme: MouthVisemeKey) => void;
  /** Callback invoked when internal ghost state cycles hand pose in Studio mode. */
  onConfigPatch?: (patch: Partial<MascotStudioConfig>) => void;
}
