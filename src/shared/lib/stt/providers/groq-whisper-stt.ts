import 'server-only';
import { z } from 'zod';
import { QUESTION_SRT_CONFIG } from '@/shared/config';
import { appError, ERROR_CODES } from '@/shared/lib/errors';
import { err, ok } from '@/shared/lib/result';
import { extensionForMime } from '@/shared/lib/voice';
import {
  checkGroqAdmission,
  loadGroqLimitsFromEnv,
  recordGroqAttempt,
} from '../groq-budget.server';
import { classifyGroqHttpError } from '../groq-error';
import { executeWithTenantGroqPool } from '../groq-pool.server';
import type { SttInput, SttOutput, SttProvider } from '../provider';

const groqWhisperTextSchema = z.object({
  text: z.string(),
  duration: z.number().optional(),
});

function parseRetryAfterHeader(res: Response): number | null {
  const raw = res.headers.get('retry-after')?.trim();
  if (!raw) return null;
  const num = Number(raw);
  if (Number.isFinite(num) && num >= 0) return Math.ceil(num);
  return null;
}

export class GroqWhisperSttProvider implements SttProvider {
  readonly id = 'groq_whisper';

  constructor(private readonly tenantId?: string) {}

  async transcribe(input: SttInput) {
    if (!this.tenantId) {
      return err(
        appError(
          ERROR_CODES.STT_UNCONFIGURED,
          'Tenant ID diperlukan untuk membaca konektor Groq.',
          503,
          { sttFailureKind: 'auth_invalid', reason: 'tenant_missing' },
        ),
      );
    }

    const limits = loadGroqLimitsFromEnv();
    const model = limits.model;
    const lang = input.locale.split('-')[0] || 'id';
    const ext = extensionForMime(input.mime);

    return executeWithTenantGroqPool<SttOutput>(this.tenantId, async (candidate) => {
      const admission = await checkGroqAdmission(10, new Date(), {
        tenantId: this.tenantId,
        connectorId: candidate.connectorId,
      });
      if (!admission.ok) return admission;

      const form = new FormData();
      form.append(
        'file',
        new Blob([new Uint8Array(input.audio)], { type: input.mime || 'audio/webm' }),
        `answer.${ext}`,
      );
      form.append('model', model);
      form.append('language', lang);
      form.append('temperature', '0');
      form.append('response_format', 'verbose_json');

      const t0 = Date.now();
      let response: Response;
      try {
        response = await fetch(QUESTION_SRT_CONFIG.GROQ_API_URL, {
          method: 'POST',
          headers: { Authorization: `Bearer ${candidate.apiKey}` },
          body: form,
          signal: input.signal,
        });
      } catch (error) {
        await recordGroqAttempt({
          tenantId: this.tenantId,
          connectorId: candidate.connectorId,
          chunkIndex: 0,
          model,
          statusCode: input.signal?.aborted ? 499 : 0,
          audioDurationMs: 0,
          latencyMs: Date.now() - t0,
          errorCode: input.signal?.aborted ? ERROR_CODES.STT_TIMEOUT : 'NETWORK_ERROR',
        }).catch(() => {});

        if (input.signal?.aborted) {
          return err(appError(ERROR_CODES.STT_TIMEOUT, 'Transkripsi Groq melewati batas waktu.', 504));
        }
        return err(
          appError(
            ERROR_CODES.STT_FAILED,
            error instanceof Error ? error.message : 'Gagal menghubungi Groq Whisper API.',
            502,
          ),
        );
      }

      const latencyMs = Date.now() - t0;
      const retryAfterSec = parseRetryAfterHeader(response);

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        const classified = classifyGroqHttpError(response.status, body, retryAfterSec);
        await recordGroqAttempt({
          tenantId: this.tenantId,
          connectorId: candidate.connectorId,
          chunkIndex: 0,
          model,
          statusCode: response.status,
          audioDurationMs: 0,
          latencyMs,
          retryAfterSec: classified.waitSec ?? retryAfterSec,
          errorCode: classified.recordedCode,
          failureKind: classified.kind,
          errorMessage: classified.appError.message,
        }).catch(() => {});
        return err(classified.appError);
      }

      const parsed = groqWhisperTextSchema.safeParse(await response.json().catch(() => null));
      if (!parsed.success) {
        await recordGroqAttempt({
          tenantId: this.tenantId,
          connectorId: candidate.connectorId,
          chunkIndex: 0,
          model,
          statusCode: 422,
          audioDurationMs: 0,
          latencyMs,
          errorCode: 'INVALID_SHAPE',
        }).catch(() => {});
        return err(appError(ERROR_CODES.STT_FAILED, 'Format respons Groq STT tidak valid.', 502));
      }

      const durationMs = Math.max(0, Math.round((parsed.data.duration ?? 0) * 1000));
      await recordGroqAttempt({
        tenantId: this.tenantId,
        connectorId: candidate.connectorId,
        chunkIndex: 0,
        model,
        statusCode: 200,
        audioDurationMs: durationMs,
        latencyMs,
      }).catch(() => {});

      return ok({
        text: parsed.data.text.trim(),
        confidence: null,
      });
    });
  }
}
