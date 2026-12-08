import 'server-only';
import { QUESTION_SRT_CONFIG } from '@/shared/config';
import type { AppError } from '@/shared/lib/errors';
import type { Result } from '@/shared/lib/result';
import { getSrtProvider } from './index.server';
import type { SrtGenerationOutput } from './srt-provider';

export interface GenerateSrtServiceInput {
  audio: ArrayBuffer;
  mime: string;
  locale: string;
  filename?: string;
  promptHint?: string;
  timeoutMs?: number;
}

/**
 * Feature-agnostic backend pipeline to generate timestamped SRT captions from any audio buffer.
 */
export async function generateSrtFromAudioService(
  input: GenerateSrtServiceInput,
): Promise<Result<SrtGenerationOutput, AppError>> {
  const controller = new AbortController();
  const timer = setTimeout(
    () => controller.abort(),
    input.timeoutMs ?? QUESTION_SRT_CONFIG.TIMEOUT_MS,
  );

  try {
    const provider = getSrtProvider();
    return await provider.generateSrt({
      audio: input.audio,
      mime: input.mime,
      filename: input.filename,
      locale: input.locale,
      promptHint: input.promptHint,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}
