import 'server-only';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { GROQ_PIPELINE_CONFIG, QUESTION_SRT_CONFIG } from '@/shared/config';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';
import { extensionForMime } from '@/shared/lib/voice';
import {
  checkGroqAdmission,
  getCachedGroqTranscription,
  loadGroqLimitsFromEnv,
  recordGroqAttempt,
  saveCachedGroqTranscription,
} from '../groq-budget.server';
import { classifyGroqHttpError } from '../groq-error';
import { estimateChunkBilledSeconds, planAudioChunks } from '../groq-planner';
import { executeWithTenantGroqPool } from '../groq-pool.server';
import { reconcileChunksToIr, validateChunkPayloadShape } from '../groq-reconcile';
import type { ChunkPlan, Manifest, Ms, RawGroqChunkRecord } from '../groq-types';
import { buildCuesFromIr, formatSrtFromMsCues } from '../srt';
import {
  extractFlacChunkBuffer,
  normalizeToMasterFlac,
  withTempAudioWorkDir,
} from '../media/ffmpeg-audio.server';
import type { SrtGenerationInput, SrtGenerationProvider } from '../srt-provider';

const groqVerboseSchema = z.object({
  text: z.string().optional(),
  duration: z.number().optional(),
  segments: z
    .array(
      z.object({
        id: z.number().optional(),
        seek: z.number().optional(),
        start: z.number(),
        end: z.number(),
        text: z.string(),
        avg_logprob: z.number().optional(),
        compression_ratio: z.number().optional(),
        no_speech_prob: z.number().optional(),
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

function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error('Aborted during retry backoff'));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new Error('Aborted during retry backoff'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function parseRetryAfterHeader(res: Response): number | null {
  const raw = res.headers.get('retry-after')?.trim();
  if (!raw) return null;
  const num = Number(raw);
  if (Number.isFinite(num) && num >= 0) return Math.ceil(num);
  const parsedDate = Date.parse(raw);
  if (!Number.isNaN(parsedDate)) {
    return Math.max(1, Math.ceil((parsedDate - Date.now()) / 1000));
  }
  return null;
}

async function sendChunkWithBudgetAndRetry(params: {
  tenantId?: string;
  connectorId?: string;
  apiKey: string;
  chunk: ChunkPlan;
  chunkFlac: Buffer;
  model: string;
  language: string;
  promptHint?: string;
  signal?: AbortSignal;
}): Promise<Result<RawGroqChunkRecord, AppError>> {
  const chunkDurationMs: Ms = Math.max(0, params.chunk.extEndMs - params.chunk.extStartMs);
  const billedEst = estimateChunkBilledSeconds(params.chunk.extStartMs, params.chunk.extEndMs);
  const scope = params.connectorId
    ? { connectorId: params.connectorId, tenantId: params.tenantId }
    : undefined;

  for (let attempt = 1; attempt <= GROQ_PIPELINE_CONFIG.RETRY_MAX_ATTEMPTS; attempt++) {
    const admission = await checkGroqAdmission(billedEst, new Date(), scope);
    if (!admission.ok) return admission;

    const form = new FormData();
    form.append(
      'file',
      new Blob([new Uint8Array(params.chunkFlac)], { type: 'audio/flac' }),
      `chunk-${params.chunk.index}.flac`,
    );
    form.append('model', params.model);
    form.append('language', params.language);
    form.append('temperature', '0');
    form.append('response_format', 'verbose_json');
    form.append('timestamp_granularities[]', 'segment');
    form.append('timestamp_granularities[]', 'word');
    if (params.promptHint?.trim()) {
      form.append('prompt', params.promptHint.trim().slice(0, GROQ_PIPELINE_CONFIG.PROMPT_MAX_CHARS));
    }

    const t0 = Date.now();
    let response: Response;
    try {
      response = await fetch(QUESTION_SRT_CONFIG.GROQ_API_URL, {
        method: 'POST',
        headers: { Authorization: `Bearer ${params.apiKey}` },
        body: form,
        signal: params.signal,
      });
    } catch (error) {
      await recordGroqAttempt({
        tenantId: params.tenantId,
        connectorId: params.connectorId,
        chunkIndex: params.chunk.index,
        model: params.model,
        statusCode: params.signal?.aborted ? 499 : 0,
        audioDurationMs: chunkDurationMs,
        latencyMs: Date.now() - t0,
        errorCode: params.signal?.aborted ? ERROR_CODES.STT_TIMEOUT : 'NETWORK_ERROR',
      }).catch(() => {});

      if (params.signal?.aborted) {
        return err(appError(ERROR_CODES.STT_TIMEOUT, 'Proses pembuatan SRT melewati batas waktu.', 504));
      }
      if (attempt < GROQ_PIPELINE_CONFIG.RETRY_MAX_ATTEMPTS) {
        const cap = Math.min(
          GROQ_PIPELINE_CONFIG.RETRY_MAX_DELAY_MS,
          GROQ_PIPELINE_CONFIG.RETRY_BASE_DELAY_MS * 2 ** (attempt - 1),
        );
        await sleepWithAbort(Math.floor(Math.random() * cap), params.signal).catch(() => {});
        continue;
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

    if (response.status === 429) {
      const errorBody = await response.json().catch(() => null);
      const classified = classifyGroqHttpError(429, errorBody, retryAfterSec);
      await recordGroqAttempt({
        tenantId: params.tenantId,
        connectorId: params.connectorId,
        chunkIndex: params.chunk.index,
        model: params.model,
        statusCode: 429,
        audioDurationMs: chunkDurationMs,
        latencyMs,
        retryAfterSec: classified.waitSec ?? retryAfterSec,
        errorCode: classified.recordedCode,
        failureKind: classified.kind,
        errorMessage: classified.appError.message,
      }).catch(() => {});

      return err(classified.appError);
    }

    if (response.status >= 500) {
      await recordGroqAttempt({
        tenantId: params.tenantId,
        connectorId: params.connectorId,
        chunkIndex: params.chunk.index,
        model: params.model,
        statusCode: response.status,
        audioDurationMs: chunkDurationMs,
        latencyMs,
        errorCode: `HTTP_${response.status}`,
      }).catch(() => {});

      if (attempt < GROQ_PIPELINE_CONFIG.RETRY_MAX_ATTEMPTS) {
        const cap = Math.min(
          GROQ_PIPELINE_CONFIG.RETRY_MAX_DELAY_MS,
          GROQ_PIPELINE_CONFIG.RETRY_BASE_DELAY_MS * 2 ** (attempt - 1),
        );
        await sleepWithAbort(Math.floor(Math.random() * cap), params.signal).catch(() => {});
        continue;
      }
      return err(appError(ERROR_CODES.STT_FAILED, `Groq Whisper API HTTP ${response.status}`, 502));
    }

    if (!response.ok) {
      const errorBody = await response.json().catch(() => null);
      const classified = classifyGroqHttpError(response.status, errorBody, retryAfterSec);
      await recordGroqAttempt({
        tenantId: params.tenantId,
        connectorId: params.connectorId,
        chunkIndex: params.chunk.index,
        model: params.model,
        statusCode: response.status,
        audioDurationMs: chunkDurationMs,
        latencyMs,
        errorCode: classified.recordedCode,
        failureKind: classified.kind,
        errorMessage: classified.appError.message,
      }).catch(() => {});
      return err(classified.appError);
    }

    const parsed = groqVerboseSchema.safeParse(await response.json().catch(() => null));
    if (!parsed.success) {
      await recordGroqAttempt({
        tenantId: params.tenantId,
        connectorId: params.connectorId,
        chunkIndex: params.chunk.index,
        model: params.model,
        statusCode: 422,
        audioDurationMs: chunkDurationMs,
        latencyMs,
        errorCode: 'INVALID_SHAPE',
      }).catch(() => {});
      return err(
        appError(ERROR_CODES.STT_FAILED, 'Format respons Groq Whisper API tidak valid.', 502),
      );
    }

    const record: RawGroqChunkRecord = {
      chunkIndex: params.chunk.index,
      extStartMs: params.chunk.extStartMs,
      extEndMs: params.chunk.extEndMs,
      payload: parsed.data,
    };

    if (!validateChunkPayloadShape(record)) {
      await recordGroqAttempt({
        tenantId: params.tenantId,
        connectorId: params.connectorId,
        chunkIndex: params.chunk.index,
        model: params.model,
        statusCode: 422,
        audioDurationMs: chunkDurationMs,
        latencyMs,
        errorCode: 'INVALID_TIMESTAMPS',
      }).catch(() => {});
      if (attempt < GROQ_PIPELINE_CONFIG.RETRY_MAX_ATTEMPTS) continue;
      return err(
        appError(
          ERROR_CODES.STT_FAILED,
          'Audio tidak mengandung segmen atau timestamp ucapan yang valid.',
          422,
        ),
      );
    }

    await recordGroqAttempt({
      tenantId: params.tenantId,
      connectorId: params.connectorId,
      chunkIndex: params.chunk.index,
      model: params.model,
      statusCode: 200,
      audioDurationMs: chunkDurationMs,
      latencyMs,
    }).catch(() => {});

    return ok(record);
  }

  return err(appError(ERROR_CODES.STT_FAILED, 'Gagal memproses audio di Groq Whisper API.', 502));
}

async function resolveSizeSafeChunks(params: {
  workDir: string;
  masterPath: string;
  manifest: Manifest;
  signal?: AbortSignal;
}): Promise<Result<Array<{ plan: ChunkPlan; flac: Buffer }>, AppError>> {
  const queue = [...params.manifest.chunks];
  const resolved: Array<{ plan: ChunkPlan; flac: Buffer }> = [];

  while (queue.length > 0) {
    const ch = queue.shift()!;
    const flac = await extractFlacChunkBuffer(params.workDir, params.masterPath, ch, params.signal);
    if (flac.byteLength <= GROQ_PIPELINE_CONFIG.CHUNK_UPLOAD_GUARD_BYTES) {
      resolved.push({ plan: { ...ch, index: resolved.length }, flac });
      continue;
    }

    const span = ch.coreEndMs - ch.coreStartMs;
    if (span < 10_000) {
      return err(
        appError(ERROR_CODES.TOO_LARGE, 'Potongan audio masih melebihi batas unggah Groq.', 413),
      );
    }

    const mid = ch.coreStartMs + Math.round(span / 2);
    const pad = GROQ_PIPELINE_CONFIG.CHUNK_PAD_MS;
    queue.unshift(
      {
        index: ch.index,
        coreStartMs: ch.coreStartMs,
        coreEndMs: mid,
        extStartMs: ch.extStartMs,
        extEndMs: Math.min(params.manifest.durationMs, mid + pad),
      },
      {
        index: ch.index + 1,
        coreStartMs: mid,
        coreEndMs: ch.coreEndMs,
        extStartMs: Math.max(0, mid - pad),
        extEndMs: ch.extEndMs,
      },
    );
  }

  return ok(resolved);
}

export interface GroqSrtProviderConfig {
  tenantId?: string;
  connectorId?: string;
  apiKey?: string;
}

export class GroqSrtProvider implements SrtGenerationProvider {
  readonly id = 'groq_whisper';

  constructor(private readonly config: GroqSrtProviderConfig = {}) {}

  async generateSrt(input: SrtGenerationInput) {
    if (!this.config.apiKey && !this.config.tenantId) {
      return err(
        appError(
          ERROR_CODES.STT_UNCONFIGURED,
          'Belum ada API key Groq aktif untuk organisasi ini. Tambahkan API key Groq di menu Konektor.',
          503,
          { sttFailureKind: 'auth_invalid', reason: 'api_key_missing' },
        ),
      );
    }

    const limits = loadGroqLimitsFromEnv();
    const model = limits.model;
    const lang = input.locale.split('-')[0] || 'id';
    const preset = input.preset ?? 'mascot_bubble';
    const staticPrompt = input.promptHint?.trim().slice(0, GROQ_PIPELINE_CONFIG.PROMPT_MAX_CHARS) ?? '';
    const paramsHash = createHash('sha256')
      .update(JSON.stringify({ model, lang, temp: 0, prompt: staticPrompt }))
      .digest('hex');

    return withTempAudioWorkDir(async (workDir) => {
      let master;
      try {
        master = await normalizeToMasterFlac(
          workDir,
          input.audio,
          extensionForMime(input.mime),
          input.signal,
        );
      } catch (error) {
        return err(
          appError(
            ERROR_CODES.STT_FAILED,
            error instanceof Error ? error.message : 'Gagal menormalkan audio via ffmpeg.',
            422,
          ),
        );
      }

      const cacheKey = createHash('sha256')
        .update(`${master.masterSha256}:${model}:${paramsHash}`)
        .digest('hex');

      const cached = await getCachedGroqTranscription(cacheKey);
      if (cached) {
        const cues = buildCuesFromIr(cached.ir, preset);
        return ok({
          srt: formatSrtFromMsCues(cues),
          cueCount: cues.length,
          durationSec: Number((cached.ir.durationMs / 1000).toFixed(3)),
          cacheKey,
          cacheHit: true,
          model: cached.model,
          seamWarnings: cached.ir.flags,
        });
      }

      const initialManifest = planAudioChunks({
        sourceSha256: master.masterSha256,
        durationMs: master.durationMs,
        silences: master.silences,
        model,
        language: lang,
        paramsHash,
      });

      const preparedRes = await resolveSizeSafeChunks({
        workDir,
        masterPath: master.masterPath,
        manifest: initialManifest,
        signal: input.signal,
      });
      if (!preparedRes.ok) return preparedRes;

      const frozenManifest: Manifest = {
        ...initialManifest,
        chunks: preparedRes.value.map((x) => x.plan),
      };

      const rawChunks: RawGroqChunkRecord[] = [];
      for (const item of preparedRes.value) {
        const res = this.config.apiKey
          ? await sendChunkWithBudgetAndRetry({
              tenantId: this.config.tenantId,
              connectorId: this.config.connectorId,
              apiKey: this.config.apiKey,
              chunk: item.plan,
              chunkFlac: item.flac,
              model,
              language: lang,
              promptHint: staticPrompt,
              signal: input.signal,
            })
          : await executeWithTenantGroqPool(this.config.tenantId!, (candidate) =>
              sendChunkWithBudgetAndRetry({
                tenantId: this.config.tenantId,
                connectorId: candidate.connectorId,
                apiKey: candidate.apiKey,
                chunk: item.plan,
                chunkFlac: item.flac,
                model,
                language: lang,
                promptHint: staticPrompt,
                signal: input.signal,
              }),
            );
        if (!res.ok) return res;
        rawChunks.push(res.value);
      }

      const ir = reconcileChunksToIr(frozenManifest, rawChunks);
      if (ir.words.length === 0) {
        return err(
          appError(
            ERROR_CODES.STT_FAILED,
            'Audio tidak mengandung ucapan yang dapat dijadikan subtitle SRT.',
            422,
          ),
        );
      }

      await saveCachedGroqTranscription({
        cacheKey,
        audioSha256: master.masterSha256,
        model,
        language: lang,
        paramsHash,
        durationMs: master.durationMs,
        manifest: frozenManifest,
        rawChunks,
        ir,
        promptHint: staticPrompt,
      }).catch(() => {});

      const cues = buildCuesFromIr(ir, preset);
      return ok({
        srt: formatSrtFromMsCues(cues),
        cueCount: cues.length,
        durationSec: Number((ir.durationMs / 1000).toFixed(3)),
        cacheKey,
        cacheHit: false,
        model,
        seamWarnings: ir.flags,
      });
    });
  }
}
