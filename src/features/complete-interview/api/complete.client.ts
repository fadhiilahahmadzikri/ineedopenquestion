import { z } from 'zod';
import { fetchJson } from '@/shared/api';
import { API_ROUTES } from '@/shared/config';

const completeResponseSchema = z.object({ ok: z.literal(true) });

export async function completeSessionClient(sessionId: string) {
  return fetchJson(API_ROUTES.SESSION_COMPLETE(sessionId), completeResponseSchema, {
    method: 'POST',
    body: JSON.stringify({}),
  });
}
