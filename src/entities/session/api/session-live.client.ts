import { z } from 'zod';
import { fetchJson } from '@/shared/api';
import {
  ADMIN_SESSIONS_MAX_PAGE_SIZE,
  API_ROUTES,
  LIVE_PRESENCE_CONFIG,
  SESSION_QUESTION_STAGES,
  type SessionQuestionStage,
} from '@/shared/config';

export interface LiveInterviewSessionItem {
  id: string;
  presenceKey: string;
  respondentName: string | null;
  currentQuestionStage: SessionQuestionStage;
  currentQuestionNumber: number | null;
  currentQuestionPrompt: string | null;
}

const liveInterviewSessionItemSchema: z.ZodType<LiveInterviewSessionItem> = z.object({
  id: z.string(),
  presenceKey: z.string(),
  respondentName: z.string().nullable(),
  currentQuestionStage: z.enum(SESSION_QUESTION_STAGES),
  currentQuestionNumber: z.number().int().positive().nullable(),
  currentQuestionPrompt: z.string().nullable(),
});

const liveInterviewSessionsResponseSchema = z.object({
  items: z.array(liveInterviewSessionItemSchema),
});

export async function fetchLiveInterviewSessionsClient(input: {
  interviewId: string;
  presenceKeys: string[];
  signal?: AbortSignal;
}): Promise<LiveInterviewSessionItem[]> {
  const validKeys = input.presenceKeys
    .filter((key) => LIVE_PRESENCE_CONFIG.PRESENCE_KEY_RE.test(key))
    .slice(0, LIVE_PRESENCE_CONFIG.MAX_LOOKUP_KEYS);

  if (validKeys.length === 0) return [];

  const qs = new URLSearchParams({
    interviewId: input.interviewId,
    status: 'in_progress',
    presenceKeys: validKeys.join(','),
    page: '1',
    pageSize: String(Math.min(validKeys.length, ADMIN_SESSIONS_MAX_PAGE_SIZE)),
  });

  const data = await fetchJson(
    `${API_ROUTES.ADMIN_SESSIONS}?${qs.toString()}`,
    liveInterviewSessionsResponseSchema,
    { signal: input.signal },
  );
  return data.items;
}
