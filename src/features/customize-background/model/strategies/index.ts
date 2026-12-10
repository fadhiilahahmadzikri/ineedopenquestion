import type { DitherTextureCategory, DitherTextureStrategy } from '../types';
import { GENERATIVE_DITHER_STRATEGIES } from './generative-strategies';
import { GRADIENT_DITHER_STRATEGIES } from './gradient-strategies';
import { OPTICAL_DITHER_STRATEGIES } from './optical-strategies';
import { ORDERED_DITHER_STRATEGIES } from './ordered-strategies';

function parseOrderPrefix(name: string): number {
  const match = /^(\d+)/.exec(name);
  return match ? Number.parseInt(match[1]!, 10) : 999;
}

export const DITHER_TEXTURE_CATEGORIES: readonly DitherTextureCategory[] = [
  'Gradient & Fade',
  'Ordered & Halftone',
  'Optical & Glass',
  'Error Diffusion',
  'Generative & Glitch',
];

export const DITHER_TEXTURE_STRATEGIES: readonly DitherTextureStrategy[] = [
  ...GRADIENT_DITHER_STRATEGIES,
  ...ORDERED_DITHER_STRATEGIES,
  ...OPTICAL_DITHER_STRATEGIES,
  ...GENERATIVE_DITHER_STRATEGIES,
].sort((a, b) => parseOrderPrefix(a.name) - parseOrderPrefix(b.name));

const STRATEGY_BY_ID = new Map<string, DitherTextureStrategy>(
  DITHER_TEXTURE_STRATEGIES.map((strategy) => [strategy.id, strategy]),
);

export function getDitherTextureById(id: string): DitherTextureStrategy {
  return STRATEGY_BY_ID.get(id) ?? DITHER_TEXTURE_STRATEGIES[0]!;
}
