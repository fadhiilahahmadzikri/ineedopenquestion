export type MatrixShape = 'round' | 'square';

export type GranularShelterMode = 'pill' | 'none';

export type GranularReducedMotionPolicy = 'ignore' | 'slow' | 'stop';

export type ShaderCorner =
  | 'none'
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right'
  | 'left'
  | 'right';

export type GranularSize = 'xs' | 'sm' | 'md' | 'lg' | 'macro';

export type GranularSurfaceTone = 'dark' | 'adaptive';

export type GranularPaletteKey =
  | 'skyBlue'
  | 'mintPhosphor'
  | 'silverPearl'
  | 'amber'
  | 'cyanElectric'
  | 'emerald'
  | 'iceArctic'
  | 'cobaltElectric'
  | 'coral'
  | 'violet'
  | 'abyssalAqua'
  | 'sandstoneResonance';

export type GranularVariantId =
  | 'orbital-breath'
  | 'equalizer-pulse'
  | 'sonar-ripple'
  | 'quantum-radar'
  | 'emerald-aurora'
  | 'lunar-eclipse'
  | 'crystal-lattice'
  | 'infinity-ribbon'
  | 'ember-life'
  | 'harmonic-arcs'
  | 'raindrop-caustics'
  | 'cymatics-chladni';

export type RgbTriplet = readonly [number, number, number];

export interface GranularPalette {
  offRgb: RgbTriplet;
  midRgb: RgbTriplet;
  brightRgb: RgbTriplet;
  coreRgb: RgbTriplet;
  textAccent: RgbTriplet;
  hex: string;
}

export interface GranularVariantPreset {
  id: GranularVariantId;
  name: string;
  paletteKey: GranularPaletteKey;
  shimmerPeriod: number;
  shimmerPhaseOffset: number;
  defaultMessages: readonly string[];
  messageCycle: number;
  messagePhaseOffset: number;
}
