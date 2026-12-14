import 'server-only';
import { type NextRequest } from 'next/server';
import { z } from 'zod';
import { TENANT_PERMISSIONS } from '@/entities/workspace';
import { preprocessQuestionAudioUseCase } from '@/features/play-question-audio/server';
import {
  HTTP_HEADERS,
  QUESTION_AUDIO_CAPTURE_CONFIG,
  QUESTION_NODE_ID_MAX,
  type QuestionAudioExportFormat,
} from '@/shared/config';
import { appError, ERROR_CODES } from '@/shared/lib/errors';
import { formatFirstZodErrorId } from '@/shared/model';
import {
  getRequestId,
  problemResponse,
  requireTenantPermissionRoute,
} from '../_lib/handler';

const preprocessMetaSchema = z.object({
  questionId: z
    .string()
    .trim()
    .min(1, 'ID pertanyaan wajib diisi.')
    .max(QUESTION_NODE_ID_MAX)
    .regex(/^[a-zA-Z0-9_-]+$/, 'Format ID pertanyaan tidak valid.'),
  interviewId: z.uuid('Format ID wawancara tidak valid.').optional(),
  format: z.enum(['mp3', 'wav', 'webm', 'm4a', 'ogg', 'flac']).default('mp3'),
  disposition: z.enum(['attachment', 'inline']).default('inline'),
  normalizeLoudness: z.boolean().default(true),
  bitrateKbps: z.number().int().min(64).max(320).optional(),
  channelCount: z.union([z.literal(1), z.literal(2)]).optional(),
  gainLinear: z.number().min(0.25).max(1.5).optional(),
  trimStartMs: z.number().min(0).max(600_000).optional(),
  trimEndMs: z.number().min(0).max(600_000).optional(),
});

function readOptionalText(entry: FormDataEntryValue | null): string | undefined {
  if (typeof entry !== 'string') return undefined;
  const trimmed = entry.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function readOptionalNumber(entry: FormDataEntryValue | null): number | undefined {
  const raw = readOptionalText(entry);
  if (!raw) return undefined;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

export async function postAdminQuestionAudioPreprocessHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireTenantPermissionRoute(
    request,
    TENANT_PERMISSIONS.INTERVIEWS_MANAGE,
    { checkOrigin: true },
  );
  if (!admin.ok) return problemResponse(admin.error, requestId);

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return problemResponse(
      appError(ERROR_CODES.VALIDATION_ERROR, 'Permintaan pre-processing tidak valid.', 400),
      requestId,
    );
  }

  const fileEntry = formData.get('file');
  if (
    !fileEntry ||
    typeof fileEntry === 'string' ||
    typeof (fileEntry as Blob).arrayBuffer !== 'function'
  ) {
    return problemResponse(
      appError(ERROR_CODES.VALIDATION_ERROR, 'File audio wajib disertakan.', 400),
      requestId,
    );
  }

  const blob = fileEntry as File;
  if (blob.size > QUESTION_AUDIO_CAPTURE_CONFIG.MAX_RAW_UPLOAD_BYTES) {
    return problemResponse(
      appError(ERROR_CODES.TOO_LARGE, 'Ukuran file audio melebihi batas maksimal 10 MB.', 413),
      requestId,
    );
  }

  const normalizeEntry = readOptionalText(formData.get('normalizeLoudness'));
  const parsedMeta = preprocessMetaSchema.safeParse({
    questionId: readOptionalText(formData.get('questionId')) ?? '',
    interviewId: readOptionalText(formData.get('interviewId')),
    format: readOptionalText(formData.get('format')) ?? 'mp3',
    disposition: readOptionalText(formData.get('disposition')) ?? 'inline',
    normalizeLoudness: normalizeEntry !== 'false',
    bitrateKbps: readOptionalNumber(formData.get('bitrateKbps')),
    channelCount: readOptionalNumber(formData.get('channelCount')),
    gainLinear: readOptionalNumber(formData.get('gainLinear')),
    trimStartMs: readOptionalNumber(formData.get('trimStartMs')),
    trimEndMs: readOptionalNumber(formData.get('trimEndMs')),
  });

  if (!parsedMeta.success) {
    return problemResponse(
      appError(
        ERROR_CODES.VALIDATION_ERROR,
        formatFirstZodErrorId(parsedMeta.error, 'Parameter pre-processing audio tidak valid.'),
        400,
      ),
      requestId,
    );
  }

  const bytes = new Uint8Array(await blob.arrayBuffer());
  const res = await preprocessQuestionAudioUseCase({
    tenantId: admin.value.tenantId,
    isMasterAdmin: admin.value.isMasterAdmin,
    interviewId: parsedMeta.data.interviewId,
    questionId: parsedMeta.data.questionId,
    bytes,
    format: parsedMeta.data.format as QuestionAudioExportFormat,
    trimStartMs: parsedMeta.data.trimStartMs,
    trimEndMs: parsedMeta.data.trimEndMs,
    normalizeLoudness: parsedMeta.data.normalizeLoudness,
    bitrateKbps: parsedMeta.data.bitrateKbps,
    channelCount: parsedMeta.data.channelCount,
    gainLinear: parsedMeta.data.gainLinear,
    signal: request.signal,
  });

  if (!res.ok) {
    return problemResponse(res.error, requestId);
  }

  const headers = new Headers({
    [HTTP_HEADERS.CONTENT_TYPE]: res.value.mimeType,
    [HTTP_HEADERS.CACHE_CONTROL]: 'no-store',
    [HTTP_HEADERS.X_REQUEST_ID]: requestId,
    'Content-Length': String(res.value.bytes.byteLength),
    'X-Audio-Duration-Ms': String(res.value.durationMs),
    'X-Audio-Format': res.value.format,
    'X-Audio-Filename': res.value.filename,
  });

  if (parsedMeta.data.disposition === 'attachment') {
    headers.set('Content-Disposition', `attachment; filename="${res.value.filename}"`);
  }

  return new Response(Buffer.from(res.value.bytes), {
    status: 200,
    headers,
  });
}
