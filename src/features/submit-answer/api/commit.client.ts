import { z } from 'zod';
import type { ActiveAnswerRecord } from '@/entities/answer';
import { fetchJson, storageProviderSchema } from '@/shared/api';
import { API_ROUTES, INPUT_METHOD_VALUES } from '@/shared/config';
import {
  commitAnswerResponseSchema,
  transcriptStatusEnumSchema,
  type CommitAnswerRequest,
  type CommitAnswerResponse,
} from './contracts';

const reviewResponseSchema = z.object({
  items: z.array(
    z.object({
      answerId: z.string(),
      questionId: z.string(),
      prompt: z.string(),
      type: z.enum(['open', 'binary']),
      inputMethod: z.enum(INPUT_METHOD_VALUES),
      polarity: z.enum(['positive', 'negative']).nullable(),
      polarityLabel: z.string().nullable(),
      transcript: z.string().nullable(),
      transcriptStatus: transcriptStatusEnumSchema,
      transcriptError: z.string().nullable(),
      audioUrl: z.string().nullable(),
    }),
  ),
});

export async function commitAnswerClient(
  sessionId: string,
  payload: CommitAnswerRequest,
): Promise<CommitAnswerResponse> {
  return fetchJson(API_ROUTES.SESSION_ANSWERS(sessionId), commitAnswerResponseSchema, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function fetchSessionReviewClient(sessionId: string) {
  return fetchJson(API_ROUTES.SESSION_REVIEW(sessionId), reviewResponseSchema, {
    method: 'GET',
  });
}

const sessionSnapshotAnswersSchema = z.object({
  answers: z.array(
    z.object({
      id: z.string(),
      questionId: z.string(),
      inputMethod: z.enum(INPUT_METHOD_VALUES),
      polarity: z.enum(['positive', 'negative']).nullable(),
      transcript: z.string().nullable(),
      transcriptSource: z.enum(['web_speech', 'server_stt', 'none']),
      transcriptStatus: transcriptStatusEnumSchema,
      transcriptError: z.string().nullable(),
      transcriptConfidence: z.number().nullable(),
      audioPath: z.string().nullable(),
      audioStorageProvider: storageProviderSchema.nullable(),
      audioMime: z.string().nullable(),
      audioDurationMs: z.number().nullable(),
      audioSizeBytes: z.number().nullable(),
      audioArchivedAt: z.string().nullable(),
      createdAt: z.string(),
    }),
  ),
});

export async function fetchSessionSnapshotAnswersClient(
  sessionId: string,
): Promise<ActiveAnswerRecord[]> {
  const res = await fetchJson(
    API_ROUTES.SESSION_DETAIL(sessionId),
    sessionSnapshotAnswersSchema,
    { method: 'GET' },
  );
  return res.answers;
}

export function sendSessionEventsBeacon(
  sessionId: string,
  events: Array<{ type: string; payload: Record<string, unknown> }>,
): void {
  if (typeof window === 'undefined' || events.length === 0) return;
  const body = JSON.stringify({
    events: events.map((e) => ({ ...e, at: new Date().toISOString() })),
  });
  const url = API_ROUTES.SESSION_EVENTS(sessionId);

  if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
    const ok = navigator.sendBeacon(url, new Blob([body], { type: 'application/json' }));
    if (ok) return;
  }

  void fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
    keepalive: true,
  }).catch(() => {});
}
