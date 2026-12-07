import { z } from 'zod';
import { fetchJson } from '@/shared/api';
import { API_ROUTES } from '@/shared/config';
import {
  commitAnswerResponseSchema,
  type CommitAnswerRequest,
  type CommitAnswerResponse,
} from './contracts';

const reviewResponseSchema = z.object({
  items: z.array(
    z.object({
      questionId: z.string(),
      prompt: z.string(),
      type: z.enum(['open', 'binary']),
      inputMethod: z.enum(['voice', 'tap', 'skip']),
      polarity: z.enum(['positive', 'negative']).nullable(),
      polarityLabel: z.string().nullable(),
      transcript: z.string().nullable(),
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
