import { z } from 'zod';
import { ApiHttpError, fetchJson, isProblemBody } from '@/shared/api';
import { API_ROUTES } from '@/shared/config';
import { ERROR_CODES } from '@/shared/lib/errors';

const publishResponseSchema = z.object({
  interviewId: z.string(),
  slug: z.string(),
});

const interviewDefinitionResponseSchema = z.object({
  interviewId: z.string(),
  slug: z.string(),
  title: z.string(),
  definition: z.record(z.string(), z.unknown()),
});

const statusResponseSchema = z.object({
  id: z.string(),
  status: z.enum(['published', 'archived']),
});

const questionAudioSrtResponseSchema = z.object({
  srt: z.string(),
  cueCount: z.number(),
  durationSec: z.number().nullable(),
  savedToDb: z.boolean(),
  cacheKey: z.string().optional(),
  cacheHit: z.boolean().optional(),
  model: z.string().optional(),
  seamWarnings: z.array(z.string()).optional(),
});

export type GoogleDriveUploadStage =
  | 'authenticating'
  | 'ensuring_folder'
  | 'uploading_file'
  | 'creating_public_link';

const questionAudioUploadGdriveResultSchema = z.object({
  fileId: z.string(),
  shareUrl: z.string(),
  fileName: z.string(),
  folderName: z.string(),
  destinationId: z.string(),
  destinationName: z.string(),
  accountEmail: z.string().optional(),
});

export type QuestionAudioUploadGdriveResult = z.infer<
  typeof questionAudioUploadGdriveResultSchema
>;

const ndjsonUploadEventSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('progress'),
    stage: z.enum([
      'authenticating',
      'ensuring_folder',
      'uploading_file',
      'creating_public_link',
    ]),
    message: z.string(),
  }),
  z.object({
    type: z.literal('done'),
    data: questionAudioUploadGdriveResultSchema,
  }),
  z.object({
    type: z.literal('error'),
    error: z.object({
      code: z.enum(ERROR_CODES),
      message: z.string(),
      status: z.number().optional(),
      details: z.unknown().optional(),
    }),
  }),
]);

type NdjsonUploadEvent = z.infer<typeof ndjsonUploadEventSchema>;

function applyNdjsonUploadEvent(
  event: NdjsonUploadEvent,
  onProgress?: (stage: GoogleDriveUploadStage, message: string) => void,
): QuestionAudioUploadGdriveResult | null {
  if (event.type === 'progress') {
    onProgress?.(event.stage, event.message);
    return null;
  }
  if (event.type === 'error') {
    throw new ApiHttpError(
      event.error.code,
      event.error.message,
      event.error.status ?? 502,
      event.error.details,
    );
  }
  return event.data;
}

export async function uploadQuestionAudioToGoogleDriveClient(
  input: {
    file: File;
    questionId: string;
    destinationId?: string;
    interviewId?: string;
  },
  options?: {
    signal?: AbortSignal;
    onProgress?: (stage: GoogleDriveUploadStage, message: string) => void;
  },
): Promise<QuestionAudioUploadGdriveResult> {
  const formData = new FormData();
  formData.append('file', input.file);
  formData.append('questionId', input.questionId);
  if (input.destinationId) formData.append('destinationId', input.destinationId);
  if (input.interviewId) formData.append('interviewId', input.interviewId);

  const response = await fetch(API_ROUTES.ADMIN_QUESTION_AUDIO_UPLOAD_GDRIVE, {
    method: 'POST',
    body: formData,
    signal: options?.signal,
  });

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    if (isProblemBody(body)) {
      throw new ApiHttpError(
        body.error.code,
        body.error.message,
        response.status,
        body.error.details,
      );
    }
    throw new ApiHttpError(
      ERROR_CODES.ARCHIVE_DELIVERY_FAILED,
      `Gagal mengunggah audio (${response.status}).`,
      response.status,
    );
  }

  if (!response.body || typeof response.body.getReader !== 'function') {
    const rawText = await response.text().catch(() => '');
    let singleResult: QuestionAudioUploadGdriveResult | null = null;
    for (const line of rawText.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      const rawJson = JSON.parse(trimmed) as Record<string, unknown>;
      if (typeof rawJson.type === 'string') {
        const maybeDone = applyNdjsonUploadEvent(
          ndjsonUploadEventSchema.parse(rawJson),
          options?.onProgress,
        );
        if (maybeDone) singleResult = maybeDone;
      } else {
        singleResult = questionAudioUploadGdriveResultSchema.parse(rawJson);
      }
    }
    if (!singleResult) {
      throw new ApiHttpError(
        ERROR_CODES.ARCHIVE_DELIVERY_FAILED,
        'Respons unggah Google Drive kosong.',
        502,
      );
    }
    return singleResult;
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let finalResult: QuestionAudioUploadGdriveResult | null = null;

  const consumeLine = (line: string) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    const maybeDone = applyNdjsonUploadEvent(
      ndjsonUploadEventSchema.parse(JSON.parse(trimmed)),
      options?.onProgress,
    );
    if (maybeDone) finalResult = maybeDone;
  };

  while (true) {
    const { done, value } = await reader.read();
    if (value) {
      buffer += decoder.decode(value, { stream: !done });
      let newlineIdx = buffer.indexOf('\n');
      while (newlineIdx !== -1) {
        consumeLine(buffer.slice(0, newlineIdx));
        buffer = buffer.slice(newlineIdx + 1);
        newlineIdx = buffer.indexOf('\n');
      }
    }
    if (done) break;
  }

  if (buffer.trim()) {
    consumeLine(buffer);
  }

  if (!finalResult) {
    throw new ApiHttpError(
      ERROR_CODES.ARCHIVE_DELIVERY_FAILED,
      'Stream unggah Google Drive berakhir tanpa hasil.',
      502,
    );
  }

  return finalResult;
}

export async function generateQuestionAudioSrtClient(input: {
  promptAudioUrl: string;
  locale: 'id-ID' | 'en-US';
  promptHint?: string;
  interviewId?: string;
  questionId?: string;
}): Promise<z.infer<typeof questionAudioSrtResponseSchema>> {
  return fetchJson(API_ROUTES.ADMIN_QUESTION_AUDIO_SRT, questionAudioSrtResponseSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function publishInterviewClient(input: {
  interviewId?: string;
  definition: unknown;
  destinationIds?: string[];
}): Promise<z.infer<typeof publishResponseSchema>> {
  return fetchJson(API_ROUTES.ADMIN_INTERVIEWS_PUBLISH, publishResponseSchema, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function updateInterviewStatusClient(
  interviewId: string,
  status: 'published' | 'archived',
): Promise<z.infer<typeof statusResponseSchema>> {
  return fetchJson(API_ROUTES.ADMIN_INTERVIEW_STATUS(interviewId), statusResponseSchema, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}

export async function fetchInterviewDefinitionClient(
  interviewId: string,
): Promise<z.infer<typeof interviewDefinitionResponseSchema>> {
  return fetchJson(
    API_ROUTES.ADMIN_INTERVIEW_DETAIL(interviewId),
    interviewDefinitionResponseSchema,
  );
}

export async function deleteInterviewClient(interviewId: string): Promise<void> {
  await fetchJson(API_ROUTES.ADMIN_INTERVIEW_DELETE(interviewId), z.undefined(), {
    method: 'DELETE',
  });
}

const archivedInterviewsCountResponseSchema = z.object({
  count: z.number().int().min(0),
  displayCount: z.string().nullable(),
  maxCount: z.number().int().min(1),
  isCapped: z.boolean(),
});

export type ArchivedInterviewsCountResponse = z.infer<
  typeof archivedInterviewsCountResponseSchema
>;

export async function fetchArchivedInterviewsCountClient(
  tenantId?: string,
  signal?: AbortSignal,
): Promise<ArchivedInterviewsCountResponse> {
  return fetchJson(
    API_ROUTES.ADMIN_INTERVIEWS_ARCHIVED_COUNT(tenantId),
    archivedInterviewsCountResponseSchema,
    { signal },
  );
}
