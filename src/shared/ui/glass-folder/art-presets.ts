import type { ArtPreset, ArtRecipe } from './types';

export const ART_PRESETS: Record<ArtPreset, ArtRecipe> = {
  aurora: {
    style: 'streak',
    colorSpace: 'oklch',
    colors: [
      'oklch(0.955 0.012 75)',
      'oklch(0.838 0.056 32)',
      'oklch(0.558 0.175 26)',
      'oklch(0.252 0.035 328)',
      'oklch(0.352 0.088 256)',
      'oklch(0.672 0.086 246)',
      'oklch(0.944 0.016 242)',
    ],
    scale: 0.7,
    warp: 1.4,
    angle: -0.62,
    gloss: 0.18,
    veins: 0,
  },
  ember: {
    style: 'marble',
    colorSpace: 'lch',
    colors: [
      'lch(2.8% 2.8 262)',
      'lch(14.8% 12 226)',
      'lch(38.5% 19 214)',
      'lch(9.2% 4.5 356)',
      'lch(37.5% 68 37)',
      'lch(54.5% 84 40)',
      'lch(71.5% 60 46)',
    ],
    scale: 0.62,
    warp: 3.2,
    angle: -0.5,
    gloss: 0.55,
    veins: 0.6,
  },
  dusk: {
    style: 'marble',
    colorSpace: 'oklch',
    colors: [
      'oklch(0.165 0.034 308)',
      'oklch(0.328 0.086 308)',
      'oklch(0.588 0.088 316)',
      'oklch(0.242 0.04 345)',
      'oklch(0.548 0.152 38)',
      'oklch(0.798 0.086 54)',
      'oklch(0.938 0.038 68)',
    ],
    scale: 0.75,
    warp: 3.6,
    angle: 0.8,
    gloss: 0.5,
    veins: 0.5,
  },
  glacier: {
    style: 'streak',
    colorSpace: 'lch',
    colors: [
      'lch(97.5% 1.2 264)',
      'lch(89.5% 6.8 245)',
      'lch(72.5% 15.2 245)',
      'lch(93.5% 3.6 248)',
      'lch(81.2% 10.2 245)',
      'lch(100% 0 0)',
    ],
    scale: 0.7,
    warp: 1.6,
    angle: 0.35,
    gloss: 0.25,
    veins: 0,
  },
  verdant: {
    style: 'marble',
    colorSpace: 'oklch',
    colors: [
      'oklch(0.142 0.015 148)',
      'oklch(0.292 0.052 158)',
      'oklch(0.542 0.078 148)',
      'oklch(0.205 0.018 132)',
      'oklch(0.628 0.118 86)',
      'oklch(0.86 0.098 92)',
      'oklch(0.962 0.04 96)',
    ],
    scale: 0.7,
    warp: 3.4,
    angle: 2.1,
    gloss: 0.5,
    veins: 0.5,
  },
};

export function resolveArtRecipe(art: ArtPreset | ArtRecipe): ArtRecipe {
  return typeof art === 'string' ? ART_PRESETS[art] : art;
}

/** Fast deterministic PRNG (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Deterministic FNV-1a integer hash for consistent per-item seed variation. */
export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  }
  return h >>> 0;
}

/** Normalized fan slot offset across the visible stack (-1 to 1, or 0 for a single item). */
export function fanSlot(index: number, count: number): number {
  return count <= 1 ? 0 : (index / (count - 1)) * 2 - 1;
}
