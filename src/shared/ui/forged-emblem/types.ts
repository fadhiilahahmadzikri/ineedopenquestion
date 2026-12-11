export type ForgedEmblemObject = 'orb' | 'aperture';

export type ForgedEmblemMode = 'loop' | 'showcase' | 'static';

export type ForgedEmblemReducedMotionPolicy = 'ignore' | 'slow' | 'stop';

export type ForgedEmblemSizeToken = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

export type ForgedEmblemSize = ForgedEmblemSizeToken | number;

export const FORGED_EMBLEM_SIZES: Record<ForgedEmblemSizeToken, number> = {
  xs: 48,
  sm: 60,
  md: 76,
  lg: 96,
  xl: 120,
};

export interface ForgedEmblemProps {
  /** Center object rendered atop the canonical Object 1 Forged Obsidian Squircle shelter. */
  object?: ForgedEmblemObject;
  /** Semantic token or explicit pixel size for the 1:1 emblem container. */
  size?: ForgedEmblemSize;
  /** Playback profile: continuous loop, timed showcase cycle, or static key frame. */
  mode?: ForgedEmblemMode;
  /** Controls active RAF playback when mode is animated and reduced-motion is off. */
  playing?: boolean;
  /** Playback speed multiplier (e.g. 0.5, 1, 2). */
  speed?: number;
  /** Enables subtle 3D pointer tilt on hover/touch. */
  interactive?: boolean;
  /** Casts the crystal orb's bottom caustic glow across the forged steel housing. */
  causticSpill?: boolean;
  /** Optional deterministic timeline override in seconds. */
  time?: number | null;
  /** Optional listener invoked with updated animation clock seconds. */
  onTimeUpdate?: (timeSec: number) => void;
  /** Accessible label describing the emblem (`role="img"`). */
  label?: string;
  /** How OS prefers-reduced-motion affects animation playback (defaults to `ignore` per product ambient showcase direction). */
  reducedMotionPolicy?: ForgedEmblemReducedMotionPolicy;
  className?: string;
}

export function resolveEmblemPixelSize(size: ForgedEmblemSize = 'lg'): number {
  if (typeof size === 'number') {
    return Math.max(32, Math.round(size));
  }
  return FORGED_EMBLEM_SIZES[size];
}
