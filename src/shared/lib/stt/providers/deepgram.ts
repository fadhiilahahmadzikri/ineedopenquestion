import 'server-only';
import { z } from 'zod';
import { appError, ERROR_CODES } from '@/shared/lib/errors';
import { err, ok } from '@/shared/lib/result';
import type { SttInput, SttProvider } from '../provider';

const deepgramResponseSchema = z.object({
  results: z
    .object({
      channels: z.array(
        z.object({
          alternatives: z.array(
            z.object({
              transcript: z.string(),
              confidence: z.number().min(0).max(1).optional(),
            }),
          ),
        }),
      ),
    })
    .optional(),
});

export class DeepgramSttProvider implements SttProvider {
  readonly id = 'deepgram';

  constructor(private readonly apiKey?: string) {}

  async transcribe(input: SttInput) {
    if (!this.apiKey) {
      return err(appError(ERROR_CODES.STT_UNCONFIGURED, 'STT_API_KEY is missing.', 503));
    }

    const lang = input.locale === 'id-ID' ? 'id' : input.locale;
    const url = new URL('https://api.deepgram.com/v1/listen');
    url.searchParams.set('model', 'nova-3');
    url.searchParams.set('language', lang);
    url.searchParams.set('smart_format', 'true');

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Token ${this.apiKey}`,
        'Content-Type': input.mime,
      },
      body: input.audio,
      signal: input.signal,
    });

    if (!res.ok) {
      return err(appError(ERROR_CODES.STT_FAILED, `Deepgram HTTP ${res.status}`, 502));
    }

    const parsed = deepgramResponseSchema.safeParse(await res.json());
    if (!parsed.success) {
      return err(appError(ERROR_CODES.STT_FAILED, 'Unexpected Deepgram response format.', 502));
    }

    const alt = parsed.data.results?.channels[0]?.alternatives[0];
    return ok({
      text: alt?.transcript.trim() ?? '',
      confidence: alt?.confidence ?? null,
    });
  }
}
