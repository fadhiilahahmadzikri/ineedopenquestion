import {
  INTENT_TRANSITION_CONFIG,
  type IntentTransitionPalette,
  type IntentTransitionPaletteId,
} from '@/shared/config';

export type IntentTransitionPhase = 0 | 1 | 2 | 3;

export interface IntentTransitionCallbacks {
  onMidpoint?: () => void;
  onPhaseChange?: (phase: IntentTransitionPhase) => void;
  onComplete?: () => void;
}

export type CometSfxCueKey = keyof typeof INTENT_TRANSITION_CONFIG.AUDIO_CUE_THRESHOLDS;

export interface IntentTransitionCurtainProps extends IntentTransitionCallbacks {
  triggerKey: number;
  mode?: 'fixed' | 'contained';
  durationMs?: number;
  interactiveFollow?: boolean;
  soundEnabled?: boolean;
  paletteId?: IntentTransitionPaletteId;
  className?: string;
}

export interface CometRibbonNode {
  x: number;
  y: number;
}

export interface CometParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  kind: 0 | 1 | 2;
  ambient: boolean;
  color: readonly [number, number, number];
}

export interface CometViewportBounds {
  width: number;
  height: number;
  unit: number;
  halfW: number;
  halfH: number;
}

export interface CometFrameRenderParams {
  time: number;
  progress: number;
  splashEnvelope: number;
  tailFade: number;
  cloudPart: number;
  cloudScroll: number;
  boost: number;
  shockProgress: number;
  whiteMerge: number;
  whiteFog: number;
  cloudCover: number;
  cloudOpen: number;
  cloudFade: number;
  bottomSparkleEnv: number;
  mascotAlpha: number;
  blinkCurve: number;
  posX: number;
  posY: number;
  angle: number;
  stretchX: number;
  stretchY: number;
  lookX: number;
  lookY: number;
  activeParticleCount: number;
  palette: IntentTransitionPalette;
}
