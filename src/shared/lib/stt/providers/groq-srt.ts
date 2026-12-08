import 'server-only';
import { z } from 'zod';
import { QUESTION_SRT_CONFIG } from '@/shared/config';
import { appError, ERROR_CODES } from '@/shared/lib/errors';
import { err, ok } from '@/shared/lib/result';
import { extensionForMime } from '@/shared/lib/voice';
import { buildSrtFromWhisperVerbose, formatSrtCues } from '../srt';
import type { SrtGenerationInput, SrtGenerationProvider } from '../srt-provider';

const groqVerboseSchema = z.object({
  text: z.string().optional(),
  duration: z.number().optional(),
  segments: z
    .array(
      z.object({
        start: z.number(),
        end: z.number(),
        text: z.string(),
      }),
    )
    .optional(),
  words: z
    .array(
      z.object({
        word: z.string(),
        start: z.number(),
        end: z.number(),
      }),
    )
    .optional(),
});

export class GroqSrtProvider implements SrtGenerationProvider {
  readonly id = 'groq_whisper';

  constructor(private readonly apiKey?: string) {}

  async generateSrt(input: SrtGenerationInput) {
    if (!this.apiKey) {
      return err(
        appError(
          ERROR_CODES.STT_UNCONFIGURED,
          'GROQ_API_KEY belum dikonfigurasi pada environment server.',
          503,
        ),
      );
    }

    const ext = extensionForMime(input.mime);
    const filename = input.filename || `audio.${ext}`;
    const lang = input.locale.split('-')[0] || 'id';

    const form = new FormData();
    form.append('file', new Blob([input.audio], { type: input.mime }), filename);
    form.append('model', QUESTION_SRT_CONFIG.MODEL);
    form.append('language', lang);
    form.append('response_format', 'verbose_json');
    form.append('timestamp_granularities[]', 'segment');
    form.append('timestamp_granularities[]', 'word');
    if (input.promptHint?.trim()) {
      form.append('prompt', input.promptHint.trim().slice(0, 300));
    }

    let response: Response;
    try {
      response = await fetch(QUESTION_SRT_CONFIG.GROQ_API_URL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: form,
        signal: input.signal,
      });
    } catch (error) {
      if (input.signal?.aborted) {
        return err(appError(ERROR_CODES.STT_TIMEOUT, 'Proses pembuatan SRT melewati batas waktu.', 504));
      }
      return err(
        appError(
          ERROR_CODES.STT_FAILED,
          error instanceof Error ? error.message : 'Gagal menghubungi Groq Whisper API.',
          502,
        ),
      );
    }

    if (!response.ok) {
      return err(
        appError(ERROR_CODES.STT_FAILED, `Groq Whisper API HTTP ${response.status}`, 502),
      );
    }

    const parsed = groqVerboseSchema.safeParse(await response.json().catch(() => null));
    if (!parsed.success) {
      return err(
        appError(ERROR_CODES.STT_FAILED, 'Format respons Groq Whisper API tidak valid.', 502),
      );
    }

    const cues = buildSrtFromWhisperVerbose(parsed.data);
    if (cues.length === 0) {
      return err(
        appError(
          ERROR_CODES.STT_FAILED,
          'Audio tidak mengandung ucapan yang dapat dijadikan subtitle SRT.',
          422,
        ),
      );
    }

    return ok({
      srt: formatSrtCues(cues),
      cueCount: cues.length,
      durationSec: parsed.data.duration ?? cues[cues.length - 1]?.endSec ?? null,
    });
  }
}
