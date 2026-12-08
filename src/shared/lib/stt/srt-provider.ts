import type { AppError } from '@/shared/lib/errors';
import type { Result } from '@/shared/lib/result';

export interface SrtGenerationInput {
  audio: ArrayBuffer;
  mime: string;
  filename?: string;
  locale: string;
  promptHint?: string;
  signal?: AbortSignal;
}

export interface SrtGenerationOutput {
  srt: string;
  cueCount: number;
  durationSec: number | null;
}

export interface SrtGenerationProvider {
  readonly id: string;
  generateSrt(input: SrtGenerationInput): Promise<Result<SrtGenerationOutput, AppError>>;
}
