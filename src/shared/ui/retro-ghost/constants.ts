import type { RefObject } from 'react';
import type { TimedSrtWord } from '@/shared/lib/stt';
import type { GhostEmotionMode } from './viseme';

export const GRID_SIZE = 128;
export const HISTORY_FRAMES = 7;
export const GHOST_HEAD_CENTER_Y = 40;
export const GHOST_HEAD_R = 18.0;
export const GHOST_HEM_BASE_Y = 89;
export const GHOST_SHADOW_CY = 109;

export const DEFAULT_GHOST_COLOR = '#F6F9FF';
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

export const GHOST_COLOR_PRESETS: readonly GhostColorPreset[] = [
  { id: 'classic-white', label: 'Classic White', hex: '#F6F9FF' },
  { id: 'mist-blue', label: 'Mist Blue', hex: '#CDE7FF' },
  { id: 'soft-lavender', label: 'Soft Lavender', hex: '#E5D4FF' },
  { id: 'peach-blush', label: 'Peach Blush', hex: '#FFD6E0' },
  { id: 'seafoam-mint', label: 'Seafoam Mint', hex: '#C8F5E4' },
  { id: 'buttercream', label: 'Buttercream', hex: '#FFF0BD' },
];

export const DEFAULT_IDLE_MESSAGES: readonly string[] = [
  'psst... lagi ngapain?',
  'boo! kaget gak? hehe',
  'melayang santai dulu~',
  'kok diem aja sih?',
  'zzz... eh masih melek!',
  'halo manusia di sana!',
  'aku liat kamu lho...',
];

export const DEFAULT_SPOOF_MESSAGES: readonly string[] = [
  'HIIIHUUU...!',
  'SANTAI AJA BANG!',
  'AKU TAU KAMU LAGI LIAT AKU!',
  'WOOO!! HALOOO!!',
];

export interface GazeStep {
  yaw: number;
  pitch: number;
  hold: number;
}

export const GAZE_SEQUENCE: readonly GazeStep[] = [
  { yaw: 0.0, pitch: 0.0, hold: 1.7 },
  { yaw: -0.85, pitch: -0.05, hold: 1.9 },
  { yaw: 0.0, pitch: 0.05, hold: 1.3 },
  { yaw: 0.92, pitch: 0.08, hold: 2.1 },
  { yaw: 0.0, pitch: 0.0, hold: 1.4 },
  { yaw: -0.7, pitch: 0.1, hold: 1.8 },
  { yaw: 0.85, pitch: -0.04, hold: 2.0 },
];

export type BubbleVariant = 'idle' | 'spoof' | 'subtitle';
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

export interface RetroGhostMascotProps {
  /** Base tint color of the pixel ghost sprite. */
  color?: string;
  /** Ambient background color blended into distant depth fog. */
  fogColorHex?: string;
  /** Enables desktop mouse and mobile touch decoy chasing. */
  decoyEnabled?: boolean;
  /** Enables occasional autonomous full-viewport roaming while idle. */
  wanderEnabled?: boolean;
  /** Enables Web Audio retro chiptune sound effects. */
  soundEnabled?: boolean;
  /** Enables retro speech bubbles when resting or roving. */
  enableBubble?: boolean;
  /** Configurable pixel canvas dimensions (CSS px) on mobile and desktop viewports. */
  size?: RetroGhostSize;
  /** Idle duration in ms before decoy chasing smoothly returns to home center. */
  decoyIdleTimeoutMs?: number;
  /** Custom phrases displayed during autonomous pauses. */
  idleMessages?: readonly string[];
  /** Custom phrases displayed during spoof lunges. */
  spoofMessages?: readonly string[];
  /** Optional external element whose center defines the mascot resting origin. */
  anchorRef?: RefObject<HTMLElement | null>;
  /** Extra classes applied to the inline anchor container when anchorRef is omitted. */
  className?: string;
  /** Confinement boundary mode: full viewport roaming vs horizontal strip above content. */
  confinement?: RetroGhostConfinement;
  /** Enables automatic voice energy sampling from active prompt audio (AmbientAudioSource). */
  voiceReactive?: boolean;
  /** External normalized voice/mic level (0..1) used when recording user speech. */
  voiceLevel?: number;
  /** Positioning space: viewport fixed overlay or local relative container box. */
  positioning?: RetroGhostPositioning;
  /** Elevates non-interactive sprite layer above drawer backdrop during active recording. */
  elevatedOverlay?: boolean;
  /** Controlled real-time speech bubble text (e.g., synchronized SRT subtitle cues). */
  externalBubble?: ExternalGhostBubble | null;
  /** Preferred facial mood mode ('auto' cycles non-angry emotions safely for interviews). */
  emotion?: GhostEmotionMode;
  /** Gently switches mascot to sleepy/yawning waiting animation while audio or upload sync is pending. */
  waitingSleep?: boolean;
  /** Allows calm silent idle moments to alternate between legacy no-mouth look, no-blink gaze, and mouth expressions. */
  allowLegacyAndMouthlessVariations?: boolean;
  /** Accessible label for the ghost sprite container. */
  ariaLabel?: string;
}
