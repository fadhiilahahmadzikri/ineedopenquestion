import { z } from 'zod';
import { fetchJson } from '@/shared/api';
import { API_ROUTES } from '@/shared/config';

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
