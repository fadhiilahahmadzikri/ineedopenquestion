import 'server-only';
import { QUESTION_SRT_CONFIG } from '@/shared/config';
import { getServerEnv } from '@/shared/lib/env-server';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { ok, err, type Result } from '@/shared/lib/result';
import { getCachedGroqTranscription } from './groq-budget.server';
import type { SrtRenderPreset, TranscriptExportFormat } from './groq-types';
import { GroqSrtProvider } from './providers/groq-srt';
import {
  buildCuesFromIr,
  formatPlainTextFromIr,
  formatSrtFromMsCues,
  formatVttFromMsCues,
} from './srt';
import type { SrtGenerationOutput } from './srt-provider';

export interface GenerateSrtServiceInput {
  audio: ArrayBuffer;
  mime: string;
  locale: string;
  filename?: string;
  promptHint?: string;
  preset?: SrtRenderPreset;
  timeoutMs?: number;
}

export interface ExportedTranscriptArtifact {
  content: string;
  contentType: string;
  filename: string;
  cacheKey: string;
  cueCount: number;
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
    const provider = new GroqSrtProvider(getServerEnv().GROQ_API_KEY);
    return await provider.generateSrt({
      audio: input.audio,
      mime: input.mime,
      filename: input.filename,
      locale: input.locale,
      promptHint: input.promptHint,
      preset: input.preset,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Re-renders stored Canonical IR into .srt, .vtt, .txt, or ir.json at zero Groq API quota cost.
 */
export async function exportCachedTranscriptService(
  cacheKey: string,
  format: TranscriptExportFormat,
  preset: SrtRenderPreset = 'standard_subtitle',
): Promise<Result<ExportedTranscriptArtifact, AppError>> {
  const cached = await getCachedGroqTranscription(cacheKey);
  if (!cached) {
    return err(
      appError(
        ERROR_CODES.AUDIO_NOT_FOUND,
        'Cache transkrip IR tidak ditemukan. Silakan buat ulang SRT terlebih dahulu.',
        404,
      ),
    );
  }

  const cues = buildCuesFromIr(cached.ir, preset);

  switch (format) {
    case 'srt':
      return ok({
        content: formatSrtFromMsCues(cues),
        contentType: 'application/x-subrip; charset=utf-8',
        filename: `transcript-${cacheKey.slice(0, 8)}.srt`,
        cacheKey,
        cueCount: cues.length,
      });
    case 'vtt':
      return ok({
        content: formatVttFromMsCues(cues),
        contentType: 'text/vtt; charset=utf-8',
        filename: `transcript-${cacheKey.slice(0, 8)}.vtt`,
        cacheKey,
        cueCount: cues.length,
      });
    case 'txt':
      return ok({
        content: formatPlainTextFromIr(cached.ir),
        contentType: 'text/plain; charset=utf-8',
        filename: `transcript-${cacheKey.slice(0, 8)}.txt`,
        cacheKey,
        cueCount: cues.length,
      });
    case 'json':
      return ok({
        content: JSON.stringify({ manifest: cached.manifest, ir: cached.ir }, null, 2),
        contentType: 'application/json; charset=utf-8',
        filename: `transcript-${cacheKey.slice(0, 8)}.ir.json`,
        cacheKey,
        cueCount: cues.length,
      });
  }
}
