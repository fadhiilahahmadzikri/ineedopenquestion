import type { AppError } from '@/shared/lib/errors';
import type { Result } from '@/shared/lib/result';
import type { SrtRenderPreset } from './groq-types';

export interface SrtGenerationInput {
  audio: ArrayBuffer;
  mime: string;
  filename?: string;
  locale: string;
  promptHint?: string;
  preset?: SrtRenderPreset;
  signal?: AbortSignal;
}

export interface SrtGenerationOutput {
  srt: string;
  cueCount: number;
  durationSec: number | null;
  cacheKey?: string;
  cacheHit?: boolean;
  model?: string;
  seamWarnings?: string[];
}

export interface SrtGenerationProvider {
  readonly id: string;
  generateSrt(input: SrtGenerationInput): Promise<Result<SrtGenerationOutput, AppError>>;
}
