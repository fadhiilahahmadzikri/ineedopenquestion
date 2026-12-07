import type { AppError } from '@/shared/lib/errors';
import type { Result } from '@/shared/lib/result';

export interface SttInput {
  audio: ArrayBuffer;
  mime: string;
  locale: string;
  signal?: AbortSignal;
}

export interface SttOutput {
  text: string;
  confidence: number | null;
}

export interface SttProvider {
  readonly id: string;
  transcribe(input: SttInput): Promise<Result<SttOutput, AppError>>;
}
