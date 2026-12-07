import 'server-only';
import { z } from 'zod';
import { appError, ERROR_CODES } from '@/shared/lib/errors';
import { err, ok } from '@/shared/lib/result';
import type { SttInput, SttProvider } from '../provider';

const openAiSttSchema = z.object({
  text: z.string(),
});

export class OpenAiSttProvider implements SttProvider {
  readonly id = 'openai';

  constructor(private readonly apiKey?: string) {}

  async transcribe(input: SttInput) {
    if (!this.apiKey) {
      return err(appError(ERROR_CODES.STT_UNCONFIGURED, 'STT_API_KEY is missing.', 503));
    }

    const ext = input.mime.includes('mp4') ? 'm4a' : input.mime.includes('wav') ? 'wav' : 'webm';
    const form = new FormData();
    form.append('file', new Blob([input.audio], { type: input.mime }), `audio.${ext}`);
    form.append('model', 'whisper-1');
    form.append('language', input.locale.split('-')[0] ?? 'id');

    const res = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: form,
      signal: input.signal,
    });

    if (!res.ok) {
      return err(appError(ERROR_CODES.STT_FAILED, `OpenAI STT HTTP ${res.status}`, 502));
    }

    const parsed = openAiSttSchema.safeParse(await res.json());
    if (!parsed.success) {
      return err(appError(ERROR_CODES.STT_FAILED, 'Unexpected OpenAI response format.', 502));
    }

    return ok({ text: parsed.data.text.trim(), confidence: null });
  }
}
